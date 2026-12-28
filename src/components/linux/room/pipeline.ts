export const defaultCommand = "grep gale 2026-12-08.csv | cut -d, -f1 | head -n 3";
export const defaultDirectory = "/var/lib/station/readings";

type Event = {
  stage: number;
  kind: "read" | "write" | "close" | "waiting" | "signal" | "exit" | "output";
  bytes?: number;
  lines?: number;
  status?: string;
};
export type Recording = {
  stages: { command: string; pid: number }[];
  events: Event[];
  output: string;
  truncated: boolean;
  error: string;
};

// The view shows a single foreground pipeline. Honour quoted pipes, regular
// expressions and escaped metacharacters. Bash diagnoses incomplete commands.
export function splitPipeline(command: string) {
  let quote = "";
  let start = 0;
  const parts: string[] = [];
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (c === "\\" && quote !== "'") {
      i++;
      continue;
    }
    if (quote === c) {
      quote = "";
      continue;
    }
    if (quote) continue;
    if (c === "'" || c === '"') quote = c;
    else if (c === "|") {
      parts.push(command.slice(start, i).trim());
      start = i + 1;
    } else if (";&()\n".includes(c)) throw new Error("Type one pipeline on a single line, without the signs ; & and brackets.");
  }
  parts.push(command.slice(start).trim());
  if (parts.length > 6) throw new Error("Use at most six commands.");
  return parts;
}

// Count line feeds in successful writes only, including partial writes.
// strace quotes backslashes and emits octal escapes for non-printable bytes.
function countLines(call: string, bytes: number) {
  const start = call.indexOf('"') + 1;
  const end = call.lastIndexOf('"');
  let lines = 0;
  let i = start;
  for (let n = 0; n < bytes; n++) {
    if (i >= end) return undefined;
    if (call[i++] !== "\\") continue;
    if (call[i] === "n") lines++;
    if (/[0-7]/.test(call[i])) i += call.slice(i, i + 3).match(/^[0-7]{1,3}/)![0].length;
    else i++;
  }
  return lines;
}

export async function decodeTrace(bytes: Uint8Array, parts: string[]): Promise<Recording> {
  const decode = (data: Uint8Array) => new TextDecoder().decode(data);
  const end = bytes.indexOf(10);
  const [code, outSize, errSize] = decode(bytes.subarray(0, end)).split(" ").map(Number);
  if (code === 124 || code === 137) throw new Error("The pipeline was still running after 10 seconds, so it was stopped.");
  if (!Number.isFinite(errSize)) throw new Error("The machine could not record this pipeline. Try it again.");
  const err = end + 1 + Math.min(outSize, 65536);
  const zip = err + Math.min(errSize, 65536);
  const output = decode(bytes.subarray(end + 1, err));
  const error = decode(bytes.subarray(err, zip));
  const stream = new Blob([bytes.slice(zip)]).stream().pipeThrough(new DecompressionStream("gzip"));
  const trace = await new Response(stream).text();
  const rows = trace
    .split("\n")
    .map((line) => line.match(/^(\d+)\s+\d+\.\d+ (.*)$/))
    .filter((m) => m !== null);
  const root = rows[0]?.[1];
  const pending = new Map<string, string>();
  const children: string[] = [];
  const events: Event[] = [];
  const leaving = new Set<number>();
  // clone can itself be interrupted. Find the shell's immediate children
  // in creation order before resolving events that precede clone's return.
  for (const [, pid, call] of rows) {
    if (pid !== root) continue;
    const child = /^(?:<\.\.\. )?(?:clone3?|v?fork)\b.* = (\d+)$/.exec(call);
    if (child) children.push(child[1]);
  }
  if (parts.length === 1 && root) children.splice(0, children.length, root);
  if (children.length !== parts.length) throw new Error(error || "There has to be a command on both sides of each pipe.");
  const stages = parts.map((command, i) => ({ command, pid: Number(children[i]) }));
  for (const [, pid, raw] of rows) {
    const stage = children.indexOf(pid);
    if (stage < 0) continue;
    let call = raw;
    // A process lets go of its pipes as soon as it asks to leave. strace reports its end only when the kernel has
    // finished with it, often after the writer upstream has already been stopped by SIGPIPE.
    const leave = /^exit_group\((\d+)/.exec(call);
    if (leave && !leaving.has(stage)) {
      leaving.add(stage);
      events.push({ stage, kind: "exit", status: String(Number(leave[1]) & 255) });
    }
    if (call.endsWith("<unfinished ...>")) {
      pending.set(pid, call.slice(0, -"<unfinished ...>".length));
      if (/^read\(0<pipe:/.test(call)) events.push({ stage, kind: "waiting", status: "Waiting for input" });
      if (/^write\(1<pipe:/.test(call)) events.push({ stage, kind: "waiting", status: "Waiting to write" });
      continue;
    }
    if (call.startsWith("<... ")) {
      call = (pending.get(pid) ?? "") + call.replace(/^<\.\.\. \w+ resumed>/, "");
      pending.delete(pid);
    }
    const exit = /^\+\+\+ (?:exited with (\d+)|killed by (\w+))/.exec(call);
    if (exit && !leaving.has(stage)) events.push({ stage, kind: "exit", status: exit[1] ?? (exit[2] === "SIGPIPE" ? "141" : exit[2]) });
    if (call.startsWith("--- SIGPIPE ")) events.push({ stage, kind: "signal" });
    const result = / = (\d+)$/.exec(call);
    if (!result) continue;
    const bytes = Number(result[1]);
    if (/^read\(0<pipe:/.test(call)) events.push({ stage, kind: "read", bytes });
    if (/^write\(1<pipe:/.test(call) && stage < stages.length - 1) events.push({ stage, kind: "write", bytes, lines: countLines(call, bytes) });
    if (/^write\(1</.test(call) && stage === stages.length - 1) events.push({ stage, kind: "output", bytes });
    // head, for one, closes its input when it has enough, and exits a little later.
    if (/^close\(0<pipe:/.test(call) && stage > 0) events.push({ stage, kind: "close" });
    if (call.startsWith("splice(")) {
      if (call.includes("1<pipe:") && stage < stages.length - 1) events.push({ stage, kind: "write", bytes });
      if (call.includes("0<pipe:")) events.push({ stage, kind: "read", bytes });
    }
  }
  if (events.filter((e) => e.kind === "exit").length !== stages.length) throw new Error(error || "This pipeline does too many things to record. Try it with a smaller file.");
  return { stages, events, output, truncated: outSize > 65536 || errSize > 65536, error };
}

export function replay(run: Recording, cursor: number) {
  const blocks = run.stages.map((stage) => ({ ...stage, status: "Running", signal: false, bytes: 0, lines: 0, known: true, queued: 0 }));
  /** The last thing that happened to a process or to an end of a pipe. */
  let news: { command: string; kind: "close" | "signal" | "exit"; status?: string } | null = null;
  let output = 0;
  for (const e of run.events.slice(0, cursor)) {
    const b = blocks[e.stage];
    const bytes = e.bytes ?? 0;
    if (e.kind === "waiting") b.status = e.status!;
    if (e.kind === "signal") b.signal = true;
    if (e.kind === "close" || e.kind === "signal" || e.kind === "exit") news = { command: b.command, kind: e.kind, status: e.status };
    if (e.kind === "close") b.status = "Stopped reading";
    if (e.kind === "exit") {
      b.status = "Ended with status " + e.status;
    }
    if (e.kind === "output") output += bytes;
    if (e.kind === "read") {
      b.status = bytes ? "Reading" : "No more input";
      if (e.stage) blocks[e.stage - 1].queued -= bytes;
    }
    if (e.kind === "write") {
      b.status = "Writing";
      b.bytes += bytes;
      b.queued += bytes;
      b.lines += e.lines ?? 0;
      if (e.lines === undefined) b.known = false;
    }
  }
  // A read may return before strace reports the matching write. Once a
  // reader exits its pipe no longer holds the unread bytes for that process.
  for (let i = 0; i < blocks.length - 1; i++) {
    blocks[i].queued = /^(Ended|Stopped) /.test(blocks[i + 1].status) ? 0 : Math.max(0, blocks[i].queued);
  }
  return { blocks, news, output };
}
