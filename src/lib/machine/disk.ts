/**
 * The machine's disk, read in pieces as the machine asks for them.
 *
 * It is one of v86's "asynchronous buffers", so the emulator calls these methods. Clean pieces come from `fetchChunk`
 * (files over HTTP in the page, the disk image itself in the build). What the machine writes stays in memory in
 * 4 KiB pages, and only those pages go into a saved state.
 */

const PAGE = 4096;

/** Where the chunks of a disk are: those in `own` in its own folder, the others in that of the disk below. */
export type Layer = Pick<DiskManifest, "path" | "base" | "own">;

export type DiskManifest = {
  /** The folder its chunks are in. */
  path: string;
  /** A disk that is mostly the same as another keeps only the chunks that differ, marked in `own` as in `used`. */
  base?: string | Layer;
  own?: string;
  size: number;
  chunk: number;
  /** One bit for each chunk, base64: 1 where the chunk holds something. The rest are all zeros and never fetched. */
  used: string;
  /** Chunks the machine reads for the first commands of the course, fetched ahead of time. */
  warm?: number[];
};

type Done = (data: Uint8Array) => void;

export class CourseDisk {
  readonly byteLength: number;
  onload?: (event: object) => void;
  onprogress?: (event: object) => void;

  private readonly chunk: number;
  private readonly fetchChunk: (index: number) => Promise<Uint8Array>;
  private readonly hasData: (index: number) => boolean;
  private readonly clean = new Map<number, Promise<Uint8Array>>();
  /** Chunks that have arrived, so that a read of one answers at once. */
  private readonly ready = new Map<number, Uint8Array>();
  private dirty = new Map<number, Uint8Array>();
  /** Every chunk asked for by the machine, in order: the build uses it to choose what to fetch ahead. */
  readonly touched = new Set<number>();
  onerror?: (error: unknown) => void;

  constructor(options: { size: number; chunk: number; hasData?: (index: number) => boolean; fetchChunk: (index: number) => Promise<Uint8Array> }) {
    this.byteLength = options.size;
    this.chunk = options.chunk;
    this.fetchChunk = options.fetchChunk;
    this.hasData = options.hasData ?? (() => true);
  }

  load(): void {
    this.onload?.({});
  }

  /** Fetch a chunk before the machine asks for it. */
  async warm(index: number): Promise<void> {
    await this.chunkAt(index);
  }

  private chunkAt(index: number): Promise<Uint8Array> {
    let waiting = this.clean.get(index);
    if (!waiting) {
      waiting = this.hasData(index) ? this.retry(index) : Promise.resolve(new Uint8Array(this.chunk));
      this.clean.set(index, waiting);
      waiting.then(
        (data) => this.ready.set(index, data),
        (error) => {
          this.clean.delete(index);
          this.onerror?.(error);
        },
      );
    }
    return waiting;
  }

  private async retry(index: number): Promise<Uint8Array> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.fetchChunk(index);
      } catch (error) {
        if (attempt === 4) throw error;
        await new Promise((ok) => setTimeout(ok, 300 * 2 ** attempt));
      }
    }
  }

  /** The bytes, if every piece they are in has already arrived. */
  get_from_cache(offset: number, length: number): Uint8Array | undefined {
    const first = Math.floor(offset / this.chunk);
    const last = Math.floor((offset + length - 1) / this.chunk);
    for (let i = first; i <= last; i++) if (!this.ready.has(i)) return undefined;
    const out = new Uint8Array(length);
    for (let i = first; i <= last; i++) {
      const from = Math.max(offset, i * this.chunk);
      const to = Math.min(offset + length, (i + 1) * this.chunk);
      out.set(this.ready.get(i)!.subarray(from - i * this.chunk, to - i * this.chunk), from - offset);
    }
    if (this.dirty.size) {
      for (let page = Math.floor(offset / PAGE); page * PAGE < offset + length; page++) {
        const written = this.dirty.get(page);
        if (!written) continue;
        const from = Math.max(offset, page * PAGE);
        const to = Math.min(offset + length, (page + 1) * PAGE);
        out.set(written.subarray(from - page * PAGE, to - page * PAGE), from - offset);
      }
    }
    return out;
  }

  get(offset: number, length: number, done: Done, options?: { signal?: AbortSignal }): void {
    const missing: Promise<Uint8Array>[] = [];
    for (let i = Math.floor(offset / this.chunk); i * this.chunk < offset + length; i++) {
      this.touched.add(i);
      if (!this.ready.has(i)) missing.push(this.chunkAt(i));
    }
    if (missing.length === 0) return done(this.get_from_cache(offset, length)!);
    Promise.all(missing).then(
      () => {
        if (!options?.signal?.aborted) done(this.get_from_cache(offset, length)!);
      },
      () => {},
    );
  }

  /** The same as a promise, for the page itself. */
  readonly read = (offset: number, length: number): Promise<Uint8Array> => new Promise((done) => this.get(offset, length, done));

  /** v86 calls this for its own caching; the pieces are cached here already. */
  get_and_cache(offset: number, length: number, done: Done, options?: { signal?: AbortSignal }): void {
    this.get(offset, length, done, options);
  }

  set(offset: number, data: Uint8Array, done: () => void): void {
    const partial: number[] = [];
    for (let page = Math.floor(offset / PAGE); page * PAGE < offset + data.length; page++) {
      const whole = page * PAGE >= offset && (page + 1) * PAGE <= offset + data.length;
      if (whole) this.dirty.set(page, data.slice(page * PAGE - offset, (page + 1) * PAGE - offset));
      else partial.push(page);
    }
    if (partial.length === 0) return done();

    // Part of a page: start from what is there. The data may be the emulator's own buffer, so keep a copy.
    const copy = data.slice();
    let left = partial.length;
    for (const page of partial) {
      this.get(page * PAGE, PAGE, (base) => {
        const from = Math.max(offset, page * PAGE);
        const to = Math.min(offset + copy.length, (page + 1) * PAGE);
        base.set(copy.subarray(from - offset, to - offset), from - page * PAGE);
        this.dirty.set(page, base);
        if (--left === 0) done();
      });
    }
  }

  get_buffer(done: (buffer?: ArrayBuffer) => void): void {
    done();
  }

  get_state(): unknown[] {
    const pages = [...this.dirty.keys()].sort((a, b) => a - b);
    const data = new Uint8Array(pages.length * PAGE);
    pages.forEach((page, i) => data.set(this.dirty.get(page)!, i * PAGE));
    return [new Int32Array(pages), data];
  }

  set_state(state: unknown[]): void {
    const pages = state[0] as Int32Array;
    const data = state[1] as Uint8Array;
    this.dirty = new Map();
    for (let i = 0; i < pages.length; i++) this.dirty.set(pages[i], data.slice(i * PAGE, (i + 1) * PAGE));
  }
}

/** Read a bitmap of the manifest. */
function chunks(bitmap: string): (index: number) => boolean {
  const bits = Uint8Array.from(atob(bitmap), (c) => c.charCodeAt(0));
  return (index) => ((bits[index >> 3] >> (index & 7)) & 1) === 1;
}

function folderOf({ path, base, own }: Layer): (index: number) => string {
  if (!base || !own) return () => path;
  const mine = chunks(own);
  const below = typeof base === "string" ? () => base : folderOf(base);
  return (index) => (mine(index) ? path : below(index));
}

/** A disk as lab/publish.mjs writes it: `load` fetches one file of it and unpacks it. */
export function servedDisk(manifest: DiskManifest, load: (path: string) => Promise<Uint8Array>): CourseDisk {
  const folder = folderOf(manifest);
  return new CourseDisk({
    size: manifest.size,
    chunk: manifest.chunk,
    hasData: chunks(manifest.used),
    fetchChunk: (i) => load(`${folder(i)}/${i}.gz`),
  });
}

/** A disk with nothing on it. */
export const emptyDisk = (size: number, chunk = 256 * 1024): CourseDisk =>
  new CourseDisk({ size, chunk, hasData: () => false, fetchChunk: async () => new Uint8Array(chunk) });
