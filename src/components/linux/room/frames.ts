/** What passes on the lab's network, frame by frame, in words. No React here, so that lab/record-wire.mjs can use it. */

export type Station = "stranger" | "desk" | "gull" | "router" | "outside";
export type Kind = "arp" | "icmp" | "dns" | "ntp" | "udp" | "tcp";
/** What a step can wait for. After "handshake", "refused" and "silent" the port can follow: "handshake:80". */
export type Sight =
  | "arp" | "ping" | "expired" | "unreachable" | "dns" | "no such name" | "http" | "ssh" | "tls"
  | `${"handshake" | "refused" | "silent"}${"" | `:${number}`}`;

export type Row = {
  id: number;
  /** Milliseconds, on whatever clock the frames were added with. */
  at: number;
  from: Station;
  to: Station | "all";
  kind: Kind;
  label: string;
  /** It says no. */
  bad: boolean;
  /** It carries data for a program. */
  loaded: boolean;
  frame: Uint8Array;
  /** Which conversation it belongs to, and how far each side of it had come. */
  flow?: string;
  seq?: number;
  ack?: number;
  /** One of the many alike in a long transfer. */
  dull: boolean;
  /** Sent before, and not answered. */
  again: boolean;
  /** This row stands for so many frames, with so many bytes of data. */
  count: number;
  bytes: number;
};

export type Layer = { level: "link" | "network" | "transport" | "data"; name: string; start: number; end: number; fields: [string, string][]; text?: string };

const FIN = 1, SYN = 2, RST = 4, ACK = 16;
const ascii = new TextDecoder("latin1");
const read16 = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const read32 = (b: Uint8Array, i: number) => read16(b, i) * 65536 + read16(b, i + 2);
const address = (b: Uint8Array, i: number) => b.subarray(i, i + 4).join(".");
const card = (b: Uint8Array, i: number) => Array.from(b.subarray(i, i + 6), (n) => n.toString(16).padStart(2, "0")).join(":");
export const amount = (n: number, what: string) => `${n.toLocaleString("en-GB")} ${what}${n === 1 ? "" : "s"}`;

const cards: Record<string, Station | "all"> = {
  "00:22:15:6e:7a:d4": "gull",
  "00:22:15:39:3a:1d": "desk",
  "02:00:0a:14:00:01": "router",
  "02:00:0a:14:00:42": "stranger",
  "ff:ff:ff:ff:ff:ff": "all",
};
const FAR = "192.0.2.10";

const unreachable: Record<number, string> = {
  0: "network unreachable", 1: "host unreachable", 3: "port unreachable", 4: "too big for the next link",
  9: "network forbidden", 10: "host forbidden", 13: "forbidden by a filter",
};
const types: Record<number, string> = { 1: "A", 2: "NS", 5: "CNAME", 6: "SOA", 12: "PTR", 15: "MX", 16: "TXT", 28: "AAAA", 33: "SRV", 41: "OPT", 43: "DS", 48: "DNSKEY", 65: "HTTPS", 255: "ANY" };
const typeName = (n: number) => types[n] ?? `type ${n}`;
const statuses: Record<number, string> = { 0: "NOERROR", 1: "FORMERR", 2: "SERVFAIL", 3: "NXDOMAIN", 4: "NOTIMP", 5: "REFUSED" };

/** A name, and where it ends. A length with its two top bits set points back to an earlier name. */
function dnsName(b: Uint8Array, i: number): [string, number] {
  const parts: string[] = [];
  let end = 0;
  for (let hops = 0; b[i] && hops < 64; hops++) {
    if (b[i] >= 0xc0) {
      end ||= i + 2;
      i = read16(b, i) & 0x3fff;
    } else {
      parts.push(ascii.decode(b.subarray(i + 1, i + 1 + b[i])));
      i += b[i] + 1;
    }
  }
  return [parts.join(".") || ".", end || i + 1];
}

type Dns = { id: number; reply: boolean; status: string; name: string; type: string; answers: { name: string; type: string; ttl: number; data: string }[] };

function readDns(b: Uint8Array): Dns | null {
  if (b.length < 17 || read16(b, 4) !== 1) return null;
  const [name, end] = dnsName(b, 12);
  const answers: Dns["answers"] = [];
  let i = end + 4;
  for (let n = read16(b, 6); n > 0 && i + 10 < b.length; n--) {
    const [owner, at] = dnsName(b, i);
    const type = read16(b, at);
    const length = read16(b, at + 8);
    const d = at + 10;
    const data = type === 1 ? address(b, d) : type === 28 ? card6(b, d) : [2, 5, 12].includes(type) ? dnsName(b, d)[0]
      : type === 6 ? `${dnsName(b, d)[0]} …` : type === 16 ? ascii.decode(b.subarray(d + 1, d + length)) : amount(length, "byte");
    answers.push({ name: owner, type: typeName(type), ttl: read32(b, at + 4), data });
    i = d + length;
  }
  return { id: read16(b, 0), reply: b[2] >= 128, status: statuses[b[3] & 15] ?? String(b[3] & 15), name, type: typeName(read16(b, end)), answers };
}
const card6 = (b: Uint8Array, i: number) => Array.from({ length: 8 }, (_, n) => read16(b, i + 2 * n).toString(16)).join(":").replace(/\b0(:0)+\b/, ":").replace(/:{3,}/, "::");

function dnsLabel(d: Dns): string {
  if (!d.reply) return `DNS: ${d.name} ${d.type}?`;
  if (d.status !== "NOERROR") return `DNS: ${d.status}`;
  const wanted = d.answers.filter((a) => a.type === d.type);
  return `DNS: ${wanted.length ? wanted.map((a) => a.data).join(", ") : `no ${d.type} record`}`;
}

const handshakes: Record<number, string> = { 1: "Client Hello", 2: "Server Hello", 4: "Session Ticket", 11: "Certificate", 12: "Server Key Exchange", 13: "Certificate Request", 14: "Server Hello Done", 16: "Client Key Exchange" };

/** The records that begin in this segment, and how much of the last one is still to come. */
function readTls(b: Uint8Array): { names: string[]; server?: string; missing: number } | null {
  const names: string[] = [];
  let server: string | undefined;
  let i = 0;
  while (i + 5 <= b.length) {
    if (b[i] < 20 || b[i] > 23 || b[i + 1] !== 3 || b[i + 2] > 4) return names.length ? { names, server, missing: 0 } : null;
    // The first handshake records can be read. After the change of keys they are sealed.
    const name = b[i] === 20 ? "Change Cipher Spec" : b[i] === 21 ? "alert" : b[i] === 23 ? "sealed" : (handshakes[b[i + 5]] ?? "sealed");
    if (name === "Client Hello") server = serverName(b.subarray(i + 5));
    if (names[names.length - 1] !== name) names.push(name);
    i += 5 + read16(b, i + 3);
  }
  return names.length ? { names, server, missing: Math.max(0, i - b.length) } : null;
}

function serverName(b: Uint8Array): string | undefined {
  let i = 38;
  i += 1 + b[i];
  i += 2 + read16(b, i);
  i += 1 + b[i];
  const end = Math.min(b.length, i + 2 + read16(b, i));
  for (i += 2; i + 4 <= end; i += 4 + read16(b, i + 2)) {
    if (read16(b, i) === 0) return ascii.decode(b.subarray(i + 9, i + 9 + read16(b, i + 7)));
  }
}

const sshMessages: Record<number, string> = { 20: "KEXINIT", 21: "NEWKEYS", 30: "KEX_ECDH_INIT", 31: "KEX_ECDH_REPLY" };

/** The unsealed messages at the start of a connection. Later ones hide even their length, or make no sense here. */
function readSsh(b: Uint8Array): { names: string[]; missing: number } {
  const names: string[] = [];
  let i = 0;
  while (i + 6 < b.length) {
    const length = read32(b, i);
    const name = sshMessages[b[i + 5]];
    if (length > 40_000 || length < 12 || b[i + 4] < 4 || b[i + 4] >= length || !name) break;
    names.push(name);
    i += 4 + length;
  }
  return { names, missing: Math.max(0, i - b.length) };
}

const printable = (b: Uint8Array) => b.length > 0 && b.every((n) => (n >= 32 && n < 127) || n === 9 || n === 10 || n === 13);
const firstLine = (b: Uint8Array) => ascii.decode(b.subarray(0, 400)).split(/[\r\n]/, 1)[0];

function describeData(b: Uint8Array, ports: number[]): { label: string; dull: boolean; sight?: Sight; missing?: number } {
  if (/^([A-Z]{3,7} \S+ HTTP\/|HTTP\/\d)/.test(ascii.decode(b.subarray(0, 300)))) return { label: firstLine(b), dull: false, sight: "http" };
  if (firstLine(b.subarray(0, 8)).startsWith("SSH-")) return { label: firstLine(b), dull: false, sight: "ssh" };
  if (ports.includes(22)) {
    const { names, missing } = readSsh(b);
    return names.length ? { label: `SSH: ${names.join(", ")}`, dull: false, missing } : { label: `SSH: ${amount(b.length, "sealed byte")}`, dull: true };
  }
  const tls = readTls(b);
  if (tls) {
    const { names, server, missing } = tls;
    if (names.every((n) => n === "sealed")) return { label: `TLS: ${amount(b.length, "sealed byte")}`, dull: true, missing };
    return { label: `TLS: ${names.join(", ")}${server ? ` for ${server}` : ""}`, dull: false, sight: names.includes("Server Hello") ? "tls" : undefined, missing };
  }
  if (printable(b) && b.length <= 60) return { label: `"${ascii.decode(b).trim().replace(/\s+/g, " ")}"`, dull: false };
  return { label: `${amount(b.length, "byte")}${printable(b) ? " of text" : ""}`, dull: true };
}

const flagNames = (f: number) => ([[SYN, "SYN"], [FIN, "FIN"], [RST, "RST"], [ACK, "ACK"]] as const).filter(([bit]) => f & bit).map(([, name]) => name).join(", ");

type Parts = { ip: number; body: number; end: number; protocol: number };

/** Where the parts of an IPv4 frame begin. */
function split(b: Uint8Array): Parts | null {
  if (b.length < 34 || read16(b, 12) !== 0x800) return null;
  return { ip: 14, body: 14 + (b[14] & 15) * 4, end: Math.min(b.length, 14 + read16(b, 16)), protocol: b[23] };
}

type Flow = {
  opener: string;
  /** Each side's first sequence number. */
  isn: Record<string, number>;
  /** How much of a message that began in an earlier segment is still to come, by side. */
  missing: Record<string, number>;
  port: number;
  answered: boolean;
  open: boolean;
};


/** Turns frames into rows, and remembers what has been seen. */
export class Wire {
  rows: Row[] = [];
  readonly seen = new Set<string>();
  private readonly flows = new Map<string, Flow>();
  private readonly asked = new Set<string>();
  private next = 0;
  private readonly keep: number;

  /** `keep` is how many rows stay. Older ones go. */
  constructor(keep = 160) {
    this.keep = keep;
  }

  add(frame: Uint8Array, at: number): void {
    const row = this.read(frame);
    if (!row) return;
    const made: Row = { bad: false, loaded: false, dull: false, again: false, count: 1, bytes: 0, ...row, id: this.next++, at, frame };
    const last = this.rows[this.rows.length - 1];
    if (made.dull && last?.flow === made.flow && last.count > 1) {
      this.rows[this.rows.length - 1] = this.more(last, made);
    } else if (made.dull && this.rows.length > 3 && this.rows.slice(-3).every((r) => r.dull && r.flow === made.flow)) {
      const third = this.rows[this.rows.length - 1];
      this.rows[this.rows.length - 1] = this.more(third, made);
    } else this.rows.push(made);
    if (this.rows.length > this.keep) this.rows = this.rows.slice(-this.keep);
  }

  private more(a: Row, b: Row): Row {
    const count = a.count + b.count;
    const bytes = a.bytes + b.bytes;
    return { ...a, count, bytes, loaded: true, label: `${count.toLocaleString("en-GB")} more, ${amount(bytes, "byte")}` };
  }

  private read(b: Uint8Array): (Pick<Row, "from" | "to" | "kind" | "label"> & Partial<Row>) | null {
    if (b.length < 14) return null;
    let from = cards[card(b, 6)];
    let to = cards[card(b, 0)] ?? "all";
    if (!from || from === "all") return null;

    if (read16(b, 12) === 0x806 && b.length >= 42) {
      const answer = read16(b, 20) === 2;
      if (answer) this.seen.add("arp");
      return { from, to, kind: "arp", label: answer ? `ARP: ${address(b, 28)} is at ${card(b, 22)}` : `ARP: who has ${address(b, 38)}?` };
    }
    const parts = split(b);
    if (!parts) return null;
    const source = address(b, 26), target = address(b, 30);
    if (from === "router" && source === FAR) from = "outside";
    if (to === "router" && target === FAR && b[22] > 1) to = "outside";
    const body = b.subarray(parts.body, parts.end);
    const known = { from, to };

    if (parts.protocol === 1) {
      const key = `${read16(body, 4)}:${read16(body, 6)}`;
      if (body[0] === 8) {
        this.asked.add(key);
        return { ...known, kind: "icmp", label: to === "router" && target !== "10.20.0.1" ? `echo request ${read16(body, 6)} for ${target}` : `echo request ${read16(body, 6)}` };
      }
      if (body[0] === 0) {
        if (this.asked.has(key)) this.seen.add("ping");
        return { ...known, kind: "icmp", label: `echo reply ${read16(body, 6)}` };
      }
      if (body[0] === 11) this.seen.add("expired");
      if (body[0] === 3) {
        this.seen.add("unreachable");
        const inner = body.subarray(8);
        if (body[1] === 3 && inner.length >= 24) this.refused(read16(inner, (inner[0] & 15) * 4 + 2));
      }
      return { ...known, kind: "icmp", bad: true, label: body[0] === 11 ? "time to live exceeded" : body[0] === 3 ? (unreachable[body[1]] ?? "unreachable") : `ICMP type ${body[0]}` };
    }

    const ports = [read16(body, 0), read16(body, 2)];
    if (parts.protocol === 17) {
      const data = body.subarray(8);
      const dns = ports.includes(53) ? readDns(data) : null;
      if (dns) {
        if (dns.reply) this.seen.add(dns.status === "NXDOMAIN" ? "no such name" : "dns");
        return { ...known, kind: "dns", label: dnsLabel(dns), bad: dns.reply && dns.status !== "NOERROR", loaded: true };
      }
      if (ports.includes(123)) return { ...known, kind: "ntp", label: ports[1] === 123 ? "NTP: what time is it?" : "NTP: the time", loaded: true };
      return { ...known, kind: "udp", label: `UDP to port ${ports[1]}, ${amount(data.length, "byte")}`, loaded: data.length > 0, bytes: data.length };
    }
    if (parts.protocol !== 6) return null;
    return { ...known, kind: "tcp", ...this.tcp(body, `${source}:${ports[0]}`, `${target}:${ports[1]}`, ports) };
  }

  private refused(port: number) {
    this.seen.add("refused").add(`refused:${port}`);
  }

  private tcp(body: Uint8Array, source: string, target: string, ports: number[]): Pick<Row, "label"> & Partial<Row> {
    const flags = body[13];
    const seq = read32(body, 4), ack = read32(body, 8);
    const data = body.subarray((body[12] >> 4) * 4);
    const key = [source, target].sort().join(" ");
    let flow = this.flows.get(key);
    let again = false;
    if ((flags & (SYN | ACK)) === SYN) {
      again = flow?.isn[source] === seq && !flow.answered;
      if (!again) {
        flow = { opener: source, isn: { [source]: seq }, missing: {}, port: ports[1], answered: false, open: false };
        this.flows.set(key, flow);
      } else this.seen.add("silent").add(`silent:${ports[1]}`);
    } else if (flow) {
      if (flags & SYN) flow.isn[source] = seq;
      if (flags & RST && !flow.answered && source !== flow.opener) this.refused(flow.port);
      if (source !== flow.opener) flow.answered = true;
      else if (flow.answered && !flow.open && target in flow.isn && !(flags & RST)) {
        flow.open = true;
        this.seen.add("handshake").add(`handshake:${flow.port}`);
      }
    }
    const since = (n: number, side: string) => (flow && side in flow.isn ? (n - flow.isn[side]) >>> 0 : undefined);
    const base = { flow: key, seq: since(seq, source), ack: flags & ACK ? since(ack, target) : undefined, bytes: data.length };
    const names = flagNames(flags);
    if (flags & SYN && !(flags & ACK)) return { ...base, label: `SYN to port ${ports[1]}${again ? ", again" : ""}`, again };
    if (flags & RST) return { ...base, label: names, bad: true };
    if (!data.length) return { ...base, label: names, dull: names === "ACK" };
    const owed = flow?.missing[source] ?? 0;
    const { label, dull, sight, missing = 0 } = owed ? { label: `${owed > data.length ? "more" : "the rest"} of it, ${amount(data.length, "byte")}`, dull: true, missing: Math.max(0, owed - data.length) } as ReturnType<typeof describeData> : describeData(data, ports);
    if (flow) flow.missing[source] = missing;
    if (sight) this.seen.add(sight);
    return { ...base, label: flags & FIN ? `${label}, FIN` : label, loaded: true, dull: dull && !(flags & FIN) };
  }
}

/** The frames of a file that `tcpdump -w` wrote, with the milliseconds since the first, or null if they are not Ethernet frames. */
export function readCapture(file: Uint8Array): [ms: number, frame: Uint8Array][] | null {
  if (file.length < 24) return [];
  const view = new DataView(file.buffer, file.byteOffset, file.length);
  const little = view.getUint8(0) !== 0xa1;
  const fine = view.getUint32(0, little) === 0xa1b23c4d ? 1e6 : 1e3;
  if (view.getUint32(20, little) !== 1) return null;
  const out: [number, Uint8Array][] = [];
  let start: number | undefined;
  // The last frame may not be complete: tcpdump writes when its buffer is full.
  for (let i = 24; i + 16 <= file.length;) {
    const ms = view.getUint32(i, little) * 1000 + view.getUint32(i + 4, little) / fine;
    const length = view.getUint32(i + 8, little);
    if (i + 16 + length > file.length) break;
    start ??= ms;
    out.push([ms - start, file.subarray(i + 16, i + 16 + length)]);
    i += 16 + length;
  }
  return out;
}

const optionNames: Record<number, (b: Uint8Array, i: number) => string> = {
  2: (b, i) => `segments up to ${read16(b, i)} bytes`,
  3: (b, i) => `window times ${2 ** b[i]}`,
  4: () => "selective ACKs",
  5: () => "selective ACK",
  8: () => "timestamps",
};

function tcpOptions(b: Uint8Array, start: number, end: number): string {
  const found: string[] = [];
  for (let i = start; i < end && b[i];) {
    if (b[i] === 1) i++;
    else {
      found.push(optionNames[b[i]]?.(b, i + 2) ?? `option ${b[i]}`);
      i += b[i + 1] || 1;
    }
  }
  return found.join(", ");
}

const owner = (b: Uint8Array, i: number) => {
  const who = cards[card(b, i)];
  return `${card(b, i)}${who === "all" ? " (everyone)" : who ? ` (${who === "stranger" ? "another computer" : who})` : ""}`;
};
const port = (n: number) => String(n);

/** The parts of one frame, from the outside in. */
export function layers(row: Row): Layer[] {
  const b = row.frame;
  const isArp = read16(b, 12) === 0x806;
  const out: Layer[] = [{
    level: "link", name: "Ethernet frame", start: 0, end: 14,
    fields: [["To", owner(b, 0)], ["From", owner(b, 6)], ["Carries", isArp ? "ARP (0x0806)" : "IPv4 (0x0800)"]],
  }];
  if (isArp) {
    const answer = read16(b, 20) === 2;
    out.push({ level: "network", name: answer ? "ARP answer" : "ARP question", start: 14, end: 42, fields: [
      ["Sender", `${address(b, 28)} at ${card(b, 22)}`],
      ["Target", `${address(b, 38)} at ${answer ? card(b, 32) : "?"}`],
    ] });
    return out;
  }
  const parts = split(b);
  if (!parts) return out;
  const { body, end, protocol } = parts;
  const fragment = read16(b, 20);
  out.push({ level: "network", name: "IPv4 packet", start: 14, end: body, fields: [
    ["From", address(b, 26)], ["To", address(b, 30)], ["Time to live", String(b[22])],
    ["Length", amount(read16(b, 16), "byte")],
    ...(fragment & 0x4000 ? [["Flags", "don't fragment"] as [string, string]] : []),
    ["Carries", `${{ 1: "ICMP", 6: "TCP", 17: "UDP" }[protocol] ?? "protocol"} (${protocol})`],
  ] });
  if (protocol === 1) {
    const inner = b.subarray(body + 8, end);
    const echo = b[body] === 8 || b[body] === 0;
    out.push({ level: "transport", name: "ICMP message", start: body, end: body + 8, fields: [
      ["Type and code", `${b[body]}, ${b[body + 1]}`],
      ...(echo ? [["Number", String(read16(b, body + 6))] as [string, string]] : []),
    ] });
    if (inner.length) out.push({ level: "data", name: echo ? "Filling" : "The packet it is about", start: body + 8, end, fields: [
      echo ? ["Length", amount(inner.length, "byte")] : ["Was", `from ${address(inner, 12)} to ${address(inner, 16)}, time to live ${inner[8]}`],
    ] });
    return out;
  }
  let data = body + 8;
  if (protocol === 17) {
    out.push({ level: "transport", name: "UDP datagram", start: body, end: data, fields: [["From port", port(read16(b, body))], ["To port", port(read16(b, body + 2))]] });
  } else {
    data = body + (b[body + 12] >> 4) * 4;
    const number = (n: number, since?: number) => (since === undefined || since === n ? String(n) : `${since.toLocaleString("en-GB")} (${n} as sent)`);
    const options = tcpOptions(b, body + 20, data);
    const flags = flagNames(b[body + 13]);
    out.push({ level: "transport", name: "TCP segment", start: body, end: data, fields: [
      ["From port", port(read16(b, body))], ["To port", port(read16(b, body + 2))],
      ["Flags", b[body + 13] & 8 ? `${flags}, PSH` : flags],
      ["Sequence", number(read32(b, body + 4), row.seq)],
      ...(b[body + 13] & ACK ? [["Next expected", number(read32(b, body + 8), row.ack)] as [string, string]] : []),
      ["Window", amount(read16(b, body + 14), "byte") + (b[body + 13] & SYN ? "" : " before scaling")],
      ...(options ? [["Options", options] as [string, string]] : []),
    ] });
  }
  if (data >= end) return out;
  const load = b.subarray(data, end);
  const dns = row.kind === "dns" ? readDns(load) : null;
  if (dns) {
    out.push({ level: "data", name: dns.reply ? "DNS answer" : "DNS question", start: data, end, fields: [
      ["Number", String(dns.id)], ["Question", `${dns.name} ${dns.type}`],
      ...(dns.reply ? [["Status", dns.status] as [string, string]] : []),
      ...dns.answers.map((a): [string, string] => ["Answer", `${a.name} ${a.type} ${a.data}, keep for ${a.ttl} s`]),
    ] });
  } else {
    const plain = printable(load);
    const text = ascii.decode(load.subarray(0, 700));
    out.push({ level: "data", name: "Data", start: data, end, fields: [["Length", amount(load.length, "byte")]], ...(plain && { text: load.length > 700 ? `${text}…` : text }) });
  }
  return out;
}
