/**
 * Reading a file from an ext4 filesystem on a disk that no Linux has mounted: what a boot loader does. Only what gull's
 * disk needs: extents, directories read from front to back, links. Like GRUB, it does not look into the journal.
 */
export type ReadAt = (offset: number, length: number) => Promise<Uint8Array>;

type Inode = { mode: number; size: number; extents: boolean; block: DataView };

const EXTENTS = 0x80000;
const ROOT = 2;
const view = (data: Uint8Array) => new DataView(data.buffer, data.byteOffset, data.byteLength);

export class Ext4 {
  private readonly read: ReadAt;
  private readonly shape: { block: number; first: number; perGroup: number; inode: number; descriptor: number };

  /** What `root=UUID=` in the kernel's command line and `UUID=` in fstab name it by. */
  readonly uuid: string;

  private constructor(read: ReadAt, shape: Ext4["shape"], uuid: string) {
    this.read = read;
    this.shape = shape;
    this.uuid = uuid;
  }

  static async open(read: ReadAt): Promise<Ext4> {
    const superblock = await read(1024, 1024);
    const s = view(superblock);
    if (s.getUint16(0x38, true) !== 0xef53) throw new Error("unknown filesystem");
    const wide = (s.getUint32(0x60, true) & 0x80) !== 0;
    const id = Array.from(superblock.subarray(0x68, 0x78), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const shape = {
      block: 1024 << s.getUint32(0x18, true),
      first: s.getUint32(0x14, true),
      perGroup: s.getUint32(0x28, true),
      inode: s.getUint16(0x58, true),
      descriptor: wide ? s.getUint16(0xfe, true) : 32,
    };
    return new Ext4(read, shape, id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5"));
  }

  private async inode(number: number): Promise<Inode> {
    const { block, first, perGroup, inode, descriptor } = this.shape;
    const group = view(await this.read((first + 1) * block + Math.floor((number - 1) / perGroup) * descriptor, descriptor));
    const table = group.getUint32(8, true) + (descriptor >= 64 ? group.getUint32(0x28, true) * 2 ** 32 : 0);
    const i = view(await this.read(table * block + ((number - 1) % perGroup) * inode, 128));
    return {
      mode: i.getUint16(0, true),
      size: i.getUint32(4, true) + i.getUint32(0x6c, true) * 2 ** 32,
      extents: (i.getUint32(0x20, true) & EXTENTS) !== 0,
      block: new DataView(i.buffer, i.byteOffset + 0x28, 60),
    };
  }

  /** The content of a file or a directory. */
  private async content(inode: Inode): Promise<Uint8Array> {
    const data = new Uint8Array(inode.size);
    if (!inode.extents) {
      if ((inode.mode & 0xf000) === 0xa000 && inode.size < 60) return new Uint8Array(inode.block.buffer, inode.block.byteOffset, inode.size).slice();
      throw new Error("a file without extents");
    }
    const { block } = this.shape;
    const walk = async (node: DataView): Promise<void> => {
      if (node.getUint16(0, true) !== 0xf30a) throw new Error("a damaged file");
      const entries = node.getUint16(2, true);
      const leaf = node.getUint16(6, true) === 0;
      for (let i = 0; i < entries; i++) {
        const at = 12 + 12 * i;
        if (!leaf) {
          await walk(view(await this.read((node.getUint32(at + 4, true) + node.getUint16(at + 8, true) * 2 ** 32) * block, block)));
          continue;
        }
        // More than 32768 means: set aside and never written, so it reads as zeros.
        const length = node.getUint16(at + 4, true);
        const from = node.getUint32(at, true) * block;
        if (length > 32768 || from >= inode.size) continue;
        const bytes = Math.min(length * block, inode.size - from);
        data.set(await this.read((node.getUint32(at + 8, true) + node.getUint16(at + 6, true) * 2 ** 32) * block, bytes), from);
      }
    };
    await walk(inode.block);
    return data;
  }

  private async lookup(directory: number, name: string): Promise<number> {
    const data = await this.content(await this.inode(directory));
    const entries = view(data);
    const decoder = new TextDecoder();
    for (let at = 0; at + 8 <= data.length; ) {
      const inode = entries.getUint32(at, true);
      const step = entries.getUint16(at + 4, true);
      if (step < 8) break;
      if (inode && decoder.decode(data.subarray(at + 8, at + 8 + data[at + 6])) === name) return inode;
      at += step;
    }
    return 0;
  }

  /** The bytes of a file, or null if there is none with that name. */
  async file(path: string): Promise<Uint8Array | null> {
    let parts = path.split("/").filter(Boolean);
    let trail = [ROOT];
    for (let links = 0; parts.length; ) {
      const part = parts.shift()!;
      if (part === ".") continue;
      if (part === "..") {
        if (trail.length > 1) trail.pop();
        continue;
      }
      const number = await this.lookup(trail.at(-1)!, part);
      if (!number) return null;
      const inode = await this.inode(number);
      const kind = inode.mode & 0xf000;
      if (kind === 0xa000) {
        if (++links > 8) return null;
        const target = new TextDecoder().decode(await this.content(inode));
        if (target.startsWith("/")) trail = [ROOT];
        parts = [...target.split("/").filter(Boolean), ...parts];
      } else if (parts.length) {
        if (kind !== 0x4000) return null;
        trail.push(number);
      } else {
        return kind === 0x8000 ? this.content(inode) : null;
      }
    }
    return null;
  }
}
