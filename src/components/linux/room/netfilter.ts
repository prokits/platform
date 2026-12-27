import { machine } from "@/lib/machine/machine";

/** The rules of a machine in nft's own words, and the way of one packet through them as the kernel tells it. */

/** The rules, a line, then who listens where. */
export const rulesQuery = "nft list ruleset 2> /dev/null | head -n 200; echo ---; ss -tlnpH";

/** What the page shows until the machine is on. */
export const recordedRules = `table inet filter {
	set trusted {
		type ipv4_addr
		elements = { 10.20.0.3 }
	}
	chain input {
		type filter hook input priority filter; policy drop;
		ct state vmap { invalid : drop, established : accept, related : accept }
		iif "lo" accept
		ip saddr @trusted tcp dport 22 accept
		tcp dport { 80, 443 } accept
		limit rate 5/minute burst 5 packets log prefix "dropped: "
	}
}
---
LISTEN 0 128 0.0.0.0:22 0.0.0.0:* users:(("sshd",pid=495,fd=6))
LISTEN 0 511 0.0.0.0:80 0.0.0.0:* users:(("nginx",pid=812,fd=5))
LISTEN 0 16 127.0.0.1:8080 0.0.0.0:* users:(("station-api",pid=446,fd=3))`;

export type Hook = "prerouting" | "input" | "forward" | "output" | "postrouting" | "ingress" | "egress";
export type Chain = {
  id: string;
  table: string;
  name: string;
  /** Chains without a hook are only reached from another chain. */
  hook?: Hook;
  priority: number;
  policy: "accept" | "drop";
  rules: string[];
  /** The named sets of its table, as `trusted = { … }`. */
  sets: { name: string; elements: string }[];
};
export type Listener = { address: string; port: number; program: string };
export type Rules = { chains: Chain[]; listeners: Listener[] };

/** Our own table for the trace, never the learner's. */
const OWN = "inet course_trace";
const PRIORITIES: Record<string, number> = { raw: -300, mangle: -150, dstnat: -100, filter: 0, security: 50, srcnat: 100 };

function priority(text: string): number {
  const [, name, number = "", sign, more] = /^(?:([a-z]+)|(-?\d+))(?:\s*([+-])\s*(\d+))?$/.exec(text.trim()) ?? [];
  const base = name ? (PRIORITIES[name] ?? 0) : Number(number);
  return base + (more ? Number(`${sign}${more}`) : 0);
}

/** nft prints a rule in a list and in a trace in the same words, except for what it has counted so far. */
const plain = (rule: string) => rule.replace(/ packets \d+ bytes \d+/g, "").trim();

export function readRules(text: string): Rules {
  const [list, sockets = ""] = text.split(/^---$/m);
  const chains: Chain[] = [];
  const sets = new Map<string, Chain["sets"]>();
  let table = "";
  let chain: Chain | undefined;
  let set: { name: string; elements: string } | undefined;
  let open = false;
  for (const raw of list.split("\n")) {
    const line = raw.trim();
    const begins = /^(table|chain|set|map) (.+?) \{$/.exec(line);
    if (begins?.[1] === "table") sets.set((table = begins[2]), []);
    else if (begins?.[1] === "chain") chains.push((chain = { id: `${table} ${begins[2]}`, table, name: begins[2], priority: 0, policy: "accept", rules: [], sets: sets.get(table) ?? [] }));
    else if (begins) sets.get(table)?.push((set = { name: begins[2], elements: "" }));
    else if (set && (open || line.startsWith("elements = {"))) {
      set.elements = `${set.elements} ${line.replace(/^elements = \{|\}$/g, "").trim()}`.trim();
      open = !line.endsWith("}");
    } else if (line === "}") chain = set = undefined;
    else if (chain && line.startsWith("type ")) {
      chain.hook = /hook (\w+)/.exec(line)?.[1] as Hook | undefined;
      chain.priority = priority(/priority ([^;]+);/.exec(line)?.[1] ?? "0");
      if (/policy drop/.test(line)) chain.policy = "drop";
    } else if (chain && line) chain.rules.push(plain(line));
  }
  const listeners = sockets.split("\n").flatMap((line) => {
    const [, , , local] = line.trim().split(/\s+/);
    const at = local?.lastIndexOf(":") ?? -1;
    return at < 0 ? [] : [{ address: local.slice(0, at), port: Number(local.slice(at + 1)), program: /\(\("([^"]+)"/.exec(line)?.[1] ?? "a program" }];
  });
  return { chains: chains.filter((c) => c.table !== OWN).sort((a, b) => a.priority - b.priority), listeners };
}

export type Sender = "desk" | "stranger" | "gull";
export type Packet = { from: Sender; port: number | "ping" };
export const ADDRESSES: Record<Sender, string> = { desk: "10.20.0.3", stranger: "10.20.0.66", gull: "127.0.0.1" };
export const target = (from: Sender) => (from === "gull" ? "127.0.0.1" : "10.20.0.2");

/** The program that the packet would reach, if nothing were in its way. */
export const listener = ({ listeners }: Rules, { from, port }: Packet): string | undefined =>
  listeners.find((l) => l.port === port && ["0.0.0.0", "*", "[::]", target(from)].includes(l.address.replace(/%.*/, "")))?.program;

export type Mark = { chain: string; /** Its place in the chain, or the chain's policy. */ rule: number | "policy"; verdict: "no" | "on" | "accept" | "drop" };
export type Traced = {
  packet: Packet;
  heard: "answered" | "refused" | "silent";
  /** What became of the first packet, rule by rule. */
  marks: Mark[];
  end: "accept" | "drop";
  /** The rule that let the next packet of the same connection in. */
  next?: { rule: string; first: boolean };
};

type Said = { chain: string; rule?: string; verdict?: string; policy?: string };

/**
 * What was said about the first packet, and about those after it. The kernel mixes the lines of packets that arrive together
 * and uses the number of a trace again within a connection, so the first packet ends where our own chain marks that number anew.
 */
function readTrace(text: string): [first: Said[], later: Said[]] {
  const first: Said[] = [];
  const later: Said[] = [];
  let id = "";
  let begun = 0;
  for (const line of text.split("\n")) {
    const parts = /^trace id (\w+) (\w+ \S+) (\S+) (.*)$/.exec(line.trim());
    if (!parts) continue;
    const [, of, table, name, rest] = parts;
    const rule = /^rule (.*) \(verdict (\w+)[^)]*\)$/.exec(rest);
    const policy = /^policy (\w+)$/.exec(rest);
    id ||= of;
    if (table === OWN) {
      if (rule && of === id) begun++;
      continue;
    }
    const said = { chain: `${table} ${name}`, rule: rule ? plain(rule[1]) : undefined, verdict: rule?.[2], policy: policy?.[1] };
    if (rule || policy) (of === id && begun === 1 ? first : later).push(said);
  }
  if (!begun) throw new Error("The packet did not arrive.");
  return [first, later];
}

/** Every rule that was asked, in order: the trace names only those that matched. */
export function follow(rules: Rules, said: Said[]): { marks: Mark[]; end: "accept" | "drop" } {
  const marks: Mark[] = [];
  const at = new Map<string, number>();
  let end: "accept" | "drop" = "accept";
  for (const { chain: id, rule, verdict, policy } of said) {
    const chain = rules.chains.find((c) => c.id === id);
    if (!chain) continue;
    const from = at.get(id) ?? 0;
    const found = rule === undefined ? chain.rules.length : chain.rules.indexOf(rule, from);
    const to = found < 0 ? from : found;
    for (let i = from; i < to; i++) marks.push({ chain: id, rule: i, verdict: "no" });
    at.set(id, to + 1);
    const word = policy ?? verdict;
    const decided = word === "accept" || word === "drop" ? word : undefined;
    marks.push({ chain: id, rule: policy ? "policy" : to, verdict: decided ?? "on" });
    if (decided) end = decided;
  }
  return { marks, end };
}

/**
 * A chain of our own before all others marks the packet, and nft prints what becomes of it. The monitor must not hold the
 * agent's own output open. If the page is closed in the middle, chain and monitor are gone after twelve seconds.
 */
const clear = "[ ! -e /run/course-trace.pids ] || kill $(cat /run/course-trace.pids) 2> /dev/null; rm -f /run/course-trace.pids";
const begin = String.raw`read -r match; ${clear}; nft delete table inet course_trace 2> /dev/null
nft -f - <<N || exit 1
table inet course_trace {
  chain first { type filter hook prerouting priority -350; $match meta nftrace set 1; }
}
N
setsid -f sh -c 'echo $$ >> /run/course-trace.pids; exec timeout 12 nft monitor trace' > /run/course-trace 2> /dev/null < /dev/null
setsid -f sh -c 'echo $$ >> /run/course-trace.pids; sleep 12; nft delete table inet course_trace' > /dev/null 2>&1 < /dev/null
sleep 0.3`;
const finish = `sleep 0.2; ${clear}; nft delete table inet course_trace; head -c 40000 /run/course-trace; rm -f /run/course-trace`;
const knock = `read -r to port
if [ "$port" = ping ]; then ping -c 1 -W 1 "$to" > /dev/null && echo answered || echo silent; exit; fi
said=$(nc -zv -w 2 "$to" "$port" 2>&1)
case $said in *succeeded*) echo answered ;; *refused*) echo refused ;; *) echo silent ;; esac`;

export async function send(rules: Rules, packet: Packet): Promise<Traced> {
  const { from, port } = packet;
  const to = target(from);
  const what = port === "ping" ? "icmp type echo-request" : `tcp dport ${port}`;
  const started = await machine.ask(begin, { input: `ip saddr ${ADDRESSES[from]} ip daddr ${to} ${what}\n` });
  if (started.code !== 0) throw new Error("The trace did not start.");
  let heard: Traced["heard"];
  try {
    if (from === "stranger") heard = await machine.probe(port === "ping" ? { from: "10.20.0.66", to, protocol: "icmp" } : { from: "10.20.0.66", to, protocol: "tcp", port });
    else heard = (await machine.ask(knock, { input: `${to} ${port}\n`, on: from, seconds: 10 })).text.trim() as Traced["heard"];
  } catch {
    heard = "silent";
  }
  const [first, later] = readTrace((await machine.ask(finish)).text);
  const next = later.find((said) => said.rule && said.verdict === "accept");
  return {
    packet,
    heard,
    ...follow(rules, first),
    next: next?.rule ? { rule: next.rule, first: rules.chains.find((c) => c.id === next.chain)?.rules[0] === next.rule } : undefined,
  };
}
