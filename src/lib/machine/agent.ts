/**
 * The page's side of course-agent (lab/agent/course-agent.c): send a script to run inside the machine as root, and get
 * its output and exit status. One request at a time, in the order they were asked.
 */

export type AgentAnswer = { code: number; bytes: Uint8Array; text: string };
export type AgentRequest = { script: string; input?: Uint8Array | string; seconds?: number };

const WINDOW = 8192;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

type Job = AgentRequest & { resolve: (answer: AgentAnswer) => void; reject: (error: Error) => void };

export class AgentLink {
  private readonly send: (bytes: Uint8Array) => void;
  private readonly prefix: string;
  private readonly queue: Job[] = [];
  private current: { job: Job; id: string; timer: ReturnType<typeof setTimeout> } | null = null;
  private count = 0;
  private closed: Error | null = null;
  /** The machine is being started again: requests wait until the agent says that it is back, which may be never. */
  away = false;

  private header = "";
  private inHeader = false;
  private code = 0;
  private body: Uint8Array | null = null;
  /** The answer being read belongs to a request nobody waits for any more. */
  private stale = false;
  private filled = 0;
  private acks = 0;
  private onAck: (() => void) | null = null;

  /** `prefix` keeps the answers of one page visit apart from any left over from another. */
  constructor(send: (bytes: Uint8Array) => void, prefix = "a") {
    this.send = send;
    this.prefix = prefix;
  }

  run(request: AgentRequest | string): Promise<AgentAnswer> {
    const job = typeof request === "string" ? { script: request } : request;
    return new Promise((resolve, reject) => {
      if (this.closed) return reject(this.closed);
      this.queue.push({ ...job, resolve, reject });
      this.next();
    });
  }

  /** Give up on everything waiting: the machine has been switched off or reset. */
  close(reason = "The machine was switched off."): void {
    this.closed = new Error(reason);
    if (this.current) {
      clearTimeout(this.current.timer);
      this.current.job.reject(this.closed);
      this.current = null;
    }
    for (const job of this.queue.splice(0)) job.reject(this.closed);
    this.onAck?.();
  }

  /** The machine has been restarted. What it was asked is lost, and what is asked from now on waits for the new agent. */
  restarted(): void {
    this.away = true;
    const lost = this.queue.splice(0);
    if (this.current) {
      clearTimeout(this.current.timer);
      lost.unshift(this.current.job);
    }
    this.current = null;
    this.inHeader = false;
    this.body = null;
    this.onAck?.();
    for (const job of lost) job.reject(new Error("The machine was restarted."));
  }

  private next(): void {
    if (this.away || this.current || this.queue.length === 0) return;
    const job = this.queue.shift()!;
    const id = `${this.prefix}${++this.count}`;
    const seconds = job.seconds ?? 15;
    const timer = setTimeout(
      () => {
        if (this.current?.id !== id) return;
        this.current = null;
        this.stale = true;
        this.onAck?.();
        job.reject(new Error("The machine did not answer."));
        this.next();
      },
      (seconds + 20) * 1000,
    );
    this.current = { job, id, timer };
    void this.transmit(id, seconds, job);
  }

  private async transmit(id: string, seconds: number, job: Job): Promise<void> {
    const script = encoder.encode(job.script);
    const input = typeof job.input === "string" ? encoder.encode(job.input) : (job.input ?? new Uint8Array());
    const payload = new Uint8Array(script.length + input.length);
    payload.set(script);
    payload.set(input, script.length);
    this.acks = 0;
    this.send(encoder.encode(`>${id} ${seconds} ${script.length} ${input.length}\n`));
    for (let sent = 0, n = 0; sent < payload.length; sent += WINDOW, n++) {
      // Never more than two windows ahead of what the agent has taken in.
      while (this.current?.id === id && n - this.acks >= 2) await new Promise<void>((ok) => (this.onAck = ok));
      if (this.current?.id !== id) return;
      this.send(payload.subarray(sent, sent + WINDOW));
    }
  }

  /** Feed one byte that came out of the machine's serial port. */
  receive(byte: number): void {
    if (this.body) {
      this.body[this.filled++] = byte;
      if (this.filled === this.body.length) this.finish();
      return;
    }
    if (this.inHeader) {
      if (byte !== 10) {
        this.header += String.fromCharCode(byte);
        return;
      }
      this.inHeader = false;
      const [id, code, length] = this.header.split(" ");
      if (id === "ready") {
        this.away = false;
        this.next();
        return;
      }
      this.stale = !this.current || id !== this.current.id;
      this.code = Number(code);
      this.body = new Uint8Array(Number(length) || 0);
      this.filled = 0;
      if (this.body.length === 0) this.finish();
      return;
    }
    if (byte === 43) {
      this.acks++;
      const wake = this.onAck;
      this.onAck = null;
      wake?.();
    } else if (byte === 60) {
      this.inHeader = true;
      this.header = "";
    }
  }

  private finish(): void {
    const bytes = this.body!;
    this.body = null;
    if (this.stale || !this.current) return;
    const { job, timer } = this.current;
    clearTimeout(timer);
    this.current = null;
    job.resolve({ code: this.code, bytes, text: decoder.decode(bytes) });
    this.next();
  }
}
