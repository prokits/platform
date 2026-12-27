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
    words: share ? "of the time waiting" : "nobody waited",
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
        detail: `Programs ${percent((ticks[0] + ticks[1]) / all)}%, the kernel ${percent((ticks[2] + ticks[5] + ticks[6]) / all)}%, idle ${percent(ticks[3] / all)}%, idle and waiting for a disk ${percent(ticks[4] / all)}%.`,
      },
      saturation: {
        ...waiting(waited("cpu")),
        detail: `At the end of the second ${running === 0 ? "nobody was" : `${count(running, "process was", "processes were")}`} running or ready to run. There is one processor.`,
      },
      errors: { value: `${cpuErrors}`, words: "in the kernel's log", out: cpuErrors > 0, detail: "Hardware errors that the kernel has reported since the start." },
    },
    memory: {
      utilisation: {
        value: `${percent(1 - free / (total || 1))}%`, words: "in use", out: free / (total || 1) < 0.1,
        detail: `Of ${Math.round(total / 1024)} MB, ${Math.round(free / 1024)} MB are available. The page cache counts as available.`,
      },
      saturation: {
        ...waiting(waited("memory")),
        detail: swapped ? `${count(swapped, "page")} went to swap or came back in this second.` : "No page went to swap or came back in this second.",
      },
      errors: {
        value: `${killed}`, words: killed === 1 ? "process killed" : "processes killed", out: killed > 0,
        detail: "Processes that the kernel has killed since the start, because there was no memory left.",
      },
    },
    disk: {
      utilisation: {
        value: early ? "?" : `${percent(disk?.busy ?? 0)}%`, words: early ? "not known yet" : "busy", out: !early && (disk?.busy ?? 0) >= 0.9,
        detail: early
          ? `The kernel of gull counts this only from five minutes after its start on. ${disk.name}: ${Math.round(disk.reads)} reads and ${Math.round(disk.writes)} writes.`
          : disk ? `${disk.name}, the disk with the most to do: ${count(Math.round(disk.reads), "read")} and ${count(Math.round(disk.writes), "write")} in the second.` : "No disk.",
      },
      saturation: {
        ...waiting(waited("io")),
        detail: disk?.requests
          ? `${disk.name} had ${disk.queue.toFixed(1)} requests on their way on average, and each took ${disk.each.toFixed(1)} ms with the queue.`
          : "No request in this second.",
      },
      errors: { value: `${diskErrors}`, words: "in the kernel's log", out: diskErrors > 0, detail: "Lines with I/O error that the kernel has written since the start." },
    },
    network: {
      utilisation: {
        value: rate < 10 ? `${rate.toFixed(1)}` : `${Math.round(rate)}`, words: "kB a second", out: false,
        detail: "Both directions together, without the loopback. How much that is depends on the card: this one does not say how fast it is.",
      },
      saturation: {
        value: `${again}`, words: again === 1 ? "segment sent again" : "segments sent again", out: again > 0,
        detail: "TCP sends a segment again when no answer comes: a queue on the way was full, or somebody throws packets away.",
      },
      errors: { value: `${sent.errors}`, words: "since the start", out: sent.errors > 0, detail: "Frames that arrived broken, or that the card or the kernel had to drop." },
    },
  };
}
