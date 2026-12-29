// The USE method on gull: how busy, how much waiting and how many errors, for each resource, over one second.
const files = "/proc/uptime /proc/stat /proc/pressure/cpu /proc/pressure/memory /proc/pressure/io /proc/vmstat /proc/meminfo /proc/diskstats /proc/net/dev /proc/net/snmp";
export const useQuery = String.raw`
tail -v -n +1 ${files}
echo '=== '
sleep 1
tail -v -n +1 ${files}
echo '=== '
dmesg | awk '/I\/O error/ {disk++} /[Hh]ardware [Ee]rror/ {cpu++} END {print cpu + 0, disk + 0}'
`;

export type Resource = "cpu" | "memory" | "disk" | "network";
export type Question = "utilisation" | "saturation" | "errors";
export type Answer = {
  /** What stands in the cell. */
  value: string;
  words: string;
  /** Something to look at: full, waiting, or an error. */
  out: boolean;
  /** Where the number comes from, for the panel below. */
  detail: string;
};
export type Use = Record<Resource, Record<Question, Answer>>;

type Sample = Record<string, string[]>;

const numbers = (line: string) => line.trim().split(/\s+/).map(Number);
const percent = (share: number) => Math.round(100 * Math.min(1, Math.max(0, share)));
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function sample(text: string): Sample {
  const parts: Sample = {};
  let name = "";
  for (const line of text.split("\n")) {
    const heading = /^==> (.*) <==$/.exec(line);
    if (heading) parts[(name = heading[1])] = [];
    else if (name && line.trim()) parts[name].push(line);
  }
  return parts;
}

const uptime = (s: Sample) => numbers(s["/proc/uptime"][0])[0];
const named = (s: Sample, file: string, key: string) =>
  Number(s[file].find((line) => line.split(/[\s:]+/)[0] === key)?.split(/[\s:]+/)[1] ?? 0);
const stalled = (s: Sample, what: string, kind = "some") =>
  Number(/total=(\d+)/.exec(s[`/proc/pressure/${what}`].find((line) => line.startsWith(kind)) ?? "")?.[1] ?? 0) / 1e6;

function disks(s: Sample) {
  const found = new Map<string, number[]>();
  for (const line of s["/proc/diskstats"]) {
    const [, , name, ...fields] = line.trim().split(/\s+/);
    if (/^(sd[a-z]|vd[a-z]|nbd\d+|nvme\d+n\d+)$/.test(name)) found.set(name, fields.map(Number));
  }
  return found;
}

/** Bytes, errors and lost frames of the cards; the loopback has none of its own. */
function cards(s: Sample) {
  let bytes = 0, errors = 0;
  for (const line of s["/proc/net/dev"]) {
    const [name, rest] = line.split(":");
    if (!rest || name.trim() === "lo") continue;
    const n = numbers(rest);
    bytes += n[0] + n[8];
    errors += n[2] + n[3] + n[10] + n[11];
  }
  return { bytes, errors };
}

const retransmitted = (s: Sample) => {
  const [names, values] = s["/proc/net/snmp"].filter((line) => line.startsWith("Tcp:")).map((line) => line.split(/\s+/));
  return Number(values?.[names.indexOf("RetransSegs")] ?? 0);
};

/** Null when gull was interrupted half-way. */
export function readUse(text: string): Use | null {
  const [first, second, last] = text.split("=== \n");
  if (!last?.trim()) return null;
  const [a, b] = [sample(first), sample(second)];
  if (!a["/proc/net/snmp"] || !b["/proc/net/snmp"]) return null;
  const seconds = uptime(b) - uptime(a) || 1;
  const [cpuErrors, diskErrors] = numbers(last);
  const waited = (what: string) => percent((stalled(b, what) - stalled(a, what)) / seconds);
  const waiting = (share: number): Pick<Answer, "value" | "words" | "out"> => ({
    value: `${share}%`,
    words: share ? "of the time, work waited" : "no work waited",
    out: share >= 25,
  });

  // user, nice, system, idle, iowait, irq, softirq, steal
  const ticks = numbers(b["/proc/stat"][0].slice(4)).map((n, i) => n - numbers(a["/proc/stat"][0].slice(4))[i]);
  const all = ticks.slice(0, 8).reduce((sum, n) => sum + n, 0) || 1;
  const busy = percent((all - ticks[3] - ticks[4]) / all);
  const running = Math.max(0, named(b, "/proc/stat", "procs_running") - 1);

  const [free, total] = [named(b, "/proc/meminfo", "MemAvailable"), named(b, "/proc/meminfo", "MemTotal")];
  const swapped = named(b, "/proc/vmstat", "pswpin") + named(b, "/proc/vmstat", "pswpout") - named(a, "/proc/vmstat", "pswpin") - named(a, "/proc/vmstat", "pswpout");
  const killed = named(b, "/proc/vmstat", "oom_kill");

  // The disk with the most requests on their way.
  const before = disks(a);
  const disk = [...disks(b)].map(([name, now]) => {
    const n = now.map((value, i) => value - (before.get(name)?.[i] ?? value));
    const requests = n[0] + n[4];
    return { name, reads: n[0] / seconds, writes: n[4] / seconds, each: requests ? (n[3] + n[7]) / requests : 0, busy: n[9] / seconds / 1000, queue: n[10] / seconds / 1000, requests };
  }).sort((x, y) => y.queue - x.queue || y.requests - x.requests)[0];
  // On a 32-bit machine this counter stands still for the first five minutes: F-L107.
  const early = disk && uptime(b) < 300 && disk.requests > 0 && disk.busy === 0;

  const [sent, was] = [cards(b), cards(a)];
  const again = retransmitted(b) - retransmitted(a);
  const rate = (sent.bytes - was.bytes) / seconds / 1000;

  return {
    cpu: {
      utilisation: {
        value: `${busy}%`, words: "busy", out: busy >= 90,
        detail: `In this second, the processor worked for programs for ${percent((ticks[0] + ticks[1]) / all)}% of the time and for the kernel for ${percent((ticks[2] + ticks[5] + ticks[6]) / all)}%. It had nothing to do for ${percent((ticks[3] + ticks[4]) / all)}%.${percent(ticks[4] / all) ? ` For ${percent(ticks[4] / all)}%, a process was waiting for a disk at the same time.` : ""}`,
      },
      saturation: {
        ...waiting(waited("cpu")),
        detail: `At the end of this second, ${running === 0 ? "no process" : count(running, "process", "processes")} wanted the processor. gull has only one.`,
      },
      errors: { value: `${cpuErrors}`, words: "in the kernel log", out: cpuErrors > 0, detail: "This is the number of hardware errors that the kernel has reported since the start." },
    },
    memory: {
      utilisation: {
        value: `${percent(1 - free / (total || 1))}%`, words: "in use", out: free / (total || 1) < 0.1,
        detail: `gull has ${Math.round(total / 1024)} MB of memory, and programs can still get ${Math.round(free / 1024)} MB of it. The page cache is counted as free here.`,
      },
      saturation: {
        ...waiting(waited("memory")),
        detail: swapped ? `In this second, ${count(swapped, "page was", "pages were")} written to swap or read from it.` : "In this second, no page was written to swap or read from it.",
      },
      errors: {
        value: `${killed}`, words: killed === 1 ? "process killed" : "processes killed", out: killed > 0,
        detail: "This is the number of processes that the kernel has killed since the start because there was no memory left.",
      },
    },
    disk: {
      utilisation: {
        value: early ? "?" : `${percent(disk?.busy ?? 0)}%`, words: early ? "not known yet" : "busy", out: !early && (disk?.busy ?? 0) >= 0.9,
        detail: early
          ? `The kernel of gull shows this value only five minutes after the start. In this second, ${disk.name} did ${count(Math.round(disk.reads), "read")} and ${count(Math.round(disk.writes), "write")}.`
          : disk ? `This is the disk with the most work, ${disk.name}. In this second, it did ${count(Math.round(disk.reads), "read")} and ${count(Math.round(disk.writes), "write")}.` : "No disk.",
      },
      saturation: {
        ...waiting(waited("io")),
        detail: disk?.requests
          ? `On average, ${disk.queue.toFixed(1)} requests were waiting for ${disk.name}. Each of them took ${disk.each.toFixed(1)} ms, including the time in the queue.`
          : "In this second, no process wanted to read or write.",
      },
      errors: { value: `${diskErrors}`, words: "in the kernel log", out: diskErrors > 0, detail: "This is the number of lines with the words I/O error that the kernel has written since the start." },
    },
    network: {
      utilisation: {
        value: rate < 10 ? `${rate.toFixed(1)}` : `${Math.round(rate)}`, words: "kB per second", out: false,
        detail: "Received and sent data together. Whether this is a lot depends on the network card. The card of gull does not say how fast it can be.",
      },
      saturation: {
        value: `${again}`, words: again === 1 ? "segment sent again" : "segments sent again", out: again > 0,
        detail: "TCP sends a segment again when no answer comes. This happens when a queue on the way is full and packets are lost.",
      },
      errors: { value: `${sent.errors}`, words: "since the start", out: sent.errors > 0, detail: "This is the number of packets that arrived damaged, or that the card or the kernel had to throw away." },
    },
  };
}
