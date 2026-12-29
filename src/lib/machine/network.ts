/** The lab's Ethernet segment. The only way in or out is an attached v86 card. */
type Port = {
  add_listener(event: "net0-send", listener: (frame: Uint8Array) => void): void;
  remove_listener(event: "net0-send", listener: (frame: Uint8Array) => void): void;
  bus: { send(event: "net0-receive", frame: Uint8Array): void };
};

type Options = { now: () => number; records?: Record<string, string> };
export type Probe = { from: "10.20.0.66"; to: string; protocol: "tcp" | "udp" | "icmp"; port?: number; timeout?: number };
export type ProbeResult = "answered" | "refused" | "silent";
type Bytes = Uint8Array;
const encode = new TextEncoder();
const decode = new TextDecoder();
const gateway = 0x0a140001;
const stranger = 0x0a140042;
const outside = 0xc000020a;
const broadcast = new Uint8Array(6).fill(255);
const ICMP = 1, TCP = 6, UDP = 17;
const FIN = 1, SYN = 2, RST = 4, PSH = 8, ACK = 16;

const word = (n: number) => [n >>> 8 & 255, n & 255];
const long = (n: number) => [...word(n >>> 16), ...word(n)];
const read16 = (b: Bytes, i: number) => b[i] * 256 + b[i + 1];
const read32 = (b: Bytes, i: number) => read16(b, i) * 65536 + read16(b, i + 2);
const mac = (ip: number) => Uint8Array.of(2, 0, ...long(ip));
const same = (a: Bytes, b: Bytes) => a.length === b.length && a.every((v, i) => v === b[i]);

function join(...parts: (Bytes | number[])[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function checksum(bytes: Bytes, sum = 0): number {
  for (let i = 0; i < bytes.length; i += 2) sum += (bytes[i] << 8) | bytes[i + 1];
  while (sum > 65535) sum = (sum & 65535) + (sum >>> 16);
  return sum ^ 65535;
}

function transportSum(ip: Bytes, body: Bytes): number {
  const pseudo = read16(ip, 12) + read16(ip, 14) + read16(ip, 16) + read16(ip, 18) + ip[9] + body.length;
  return checksum(body, pseudo);
}

function arp(from: number, to: number, target?: Bytes): Bytes {
  const src = mac(from);
  return join(target ?? broadcast, src, [8, 6, 0, 1, 8, 0, 6, 4, 0, target ? 2 : 1], src, long(from), target ?? new Uint8Array(6), long(to));
}

function packet(target: Bytes, from: number, to: number, protocol: number, body: Bytes): Bytes {
  const ip = Uint8Array.of(0x45, 0, ...word(20 + body.length), 0, 0, 64, 0, from === outside ? 63 : 64, protocol, 0, 0, ...long(from), ...long(to));
  ip.set(word(checksum(ip)), 10);
  if (protocol === ICMP) body.set(word(checksum(body)), 2);
  else if (protocol === UDP) body.set(word(transportSum(ip, body) || 65535), 6);
  else body.set(word(transportSum(ip, body)), 16);
  return join(target, mac(from === stranger ? stranger : gateway), [8, 0], ip, body);
}

function udp(from: number, to: number, data: Bytes): Bytes {
  return join([...word(from), ...word(to), ...word(8 + data.length), 0, 0], data);
}

function tcp(from: number, to: number, seq: number, ack: number, flags: number, data: Bytes = new Uint8Array()): Bytes {
  const options = flags & SYN ? [2, 4, ...word(1460)] : [];
  return join([...word(from), ...word(to), ...long(seq), ...long(ack), (20 + options.length) << 2, flags, 255, 255, 0, 0, 0, 0], options, data);
}

// v86 does not offer VIRTIO_NET_F_CSUM. Debian has finished the transport checksums by the time the card sends.
function valid(ip: Bytes, body: Bytes): boolean {
  if (ip[9] === ICMP) return body.length >= 8 && checksum(body) === 0;
  if (ip[9] === UDP) return body.length >= 8 && read16(body, 4) === body.length && (!read16(body, 6) || transportSum(ip, body) === 0);
  if (ip[9] !== TCP) return false;
  const header = (body[12] >> 4) * 4;
  return header >= 20 && header <= body.length && transportSum(ip, body) === 0;
}

const zone = "station.internal";
const reverse = "0.20.10.in-addr.arpa";
const ns = `gw.${zone}`;
const labels = (name: string) => name ? [...name.split(".").flatMap((part) => [part.length, ...encode.encode(part)]), 0] : [0];
const soa = [...labels(ns), ...labels(`hostmaster.${zone}`), ...[1, 3600, 600, 86400, 300].flatMap(long)];
type RecordData = { type: number; data: number[] };

function directory(extra: Options["records"]) {
  const names = new Map<string, RecordData[]>();
  function add(name: string, type: number, data: number[]) {
    names.set(name, [...(names.get(name) ?? []), { type, data }]);
  }
  for (const name of [zone, reverse]) {
    add(name, 6, soa);
    add(name, 2, labels(ns));
  }
  const hosts = { gull: "10.20.0.2", desk: "10.20.0.3", gw: "10.20.0.1", ntp: "10.20.0.1", "outside.test": "192.0.2.10", ...extra };
  for (const [host, ip] of Object.entries(hosts)) {
    const name = host.includes(".") ? host : `${host}.${zone}`;
    const bytes = ip.split(".").map(Number);
    add(name, 1, bytes);
    add(`${bytes.toReversed().join(".")}.in-addr.arpa`, 12, labels(name));
  }
  add(`www.${zone}`, 5, labels(`gull.${zone}`));
  return names;
}

function dns(query: Bytes, names: ReturnType<typeof directory>): Bytes | undefined {
  if (query.length < 17 || query[2] & 0xf8 || read16(query, 4) !== 1 || read32(query, 6) !== 0) return;
  const parts = [];
  let i = 12;
  while (query[i]) {
    const length = query[i++];
    if (length > 63 || i + length > 266) return;
    parts.push(decode.decode(query.subarray(i, i + length)));
    i += length;
  }
  if (i + 5 > query.length || read16(query, i + 3) !== 1) return;
  const type = read16(query, i + 1);
  const end = i + 5;
  const opt = read16(query, 10);
  if (opt) {
    if (opt !== 1 || query[end] !== 0 || read16(query, end + 1) !== 41) return;
    if (end + 11 + read16(query, end + 9) !== query.length) return;
  } else if (end !== query.length) return;

  const name = parts.join(".").toLowerCase();
  const authority = [zone, reverse, "outside.test"].find((z) => name === z || name.endsWith(`.${z}`));
  const records = names.get(name);
  const answers: number[][] = [];
  const rr = (owner: string, r: RecordData) => [...labels(owner), ...word(r.type), 0, 1, ...long(300), ...word(r.data.length), ...r.data];
  for (const record of records ?? []) {
    if (record.type === type || type === 255 || record.type === 5) answers.push(rr(name, record));
    if (record.type === 5 && type !== 5) {
      const target = `gull.${zone}`;
      for (const r of names.get(target) ?? []) if (r.type === type || type === 255) answers.push(rr(target, r));
    }
  }
  const negative = !answers.length || (records?.[0].type === 5 && type !== 5 && type !== 255 && answers.length === 1);
  const flags = 0x8080 | (read16(query, 2) & 0x110) | (authority ? 0x400 : 0) | (records ? 0 : 3);
  return join(query.subarray(0, 2), [...word(flags), 0, 1, ...word(answers.length), 0, Number(negative), 0, opt],
    query.subarray(12, end), ...answers, negative ? rr(authority ?? "", { type: 6, data: soa }) : [],
    opt ? [0, 0, 41, ...word(1232), 0, 0, 0, 0, 0, 0] : []);
}

function ntp(query: Bytes, now: () => number): Bytes | undefined {
  const received = now();
  const version = query[0] >> 3 & 7;
  if (query.length < 48 || (query[0] & 7) !== 3 || (version !== 3 && version !== 4)) return;
  function stamp(ms: number) {
    return [...long(Math.floor(ms / 1000) + 2208988800), ...long((ms % 1000) * 2 ** 32 / 1000)];
  }
  return join([(version << 3) | 4, 2, query[2], 256 - 16, ...long(64), ...long(64), ...long(outside), ...stamp(received - 1000)],
    query.subarray(40, 48), stamp(received), stamp(now()));
}

function http(request: Bytes, now: number): Bytes | undefined {
  const text = decode.decode(request);
  if (!text.includes("\r\n\r\n")) return;
  const [method, path] = text.split(" ", 2);
  const found = path === "/" || path === "/?bytes=204800";
  const body = !found ? "Not found\n" : path === "/" ? "Hello from outside.test!\n" : "0123456789abcdef".repeat(12800);
  const headers = [
    `HTTP/1.1 ${found ? "200 OK" : "404 Not Found"}`,
    `Date: ${new Date(now).toUTCString()}`,
    "Content-Type: text/plain",
    `Content-Length: ${body.length}`,
    "Connection: close",
  ];
  return encode.encode(`${headers.join("\r\n")}\r\n\r\n${method === "HEAD" ? "" : body}`);
}

type Connection = {
  initial: number;
  clientInitial: number;
  next: number;
  peer: number;
  mss: number;
  request: Bytes;
  response?: Bytes;
  sent: number;
  closed: boolean;
  seen: number;
};

function peerMss(segment: Bytes, header: number): number {
  let mss = 536;
  for (let i = 20; i < header && segment[i];) {
    const size = segment[i] === 1 ? 1 : segment[i + 1];
    if (!size || i + size > header) return 0;
    if (segment[i] === 2 && size === 4) mss = Math.min(read16(segment, i + 2), 1460);
    i += size;
  }
  return mss;
}

type Pending = {
  to: number;
  protocol: number;
  port: number;
  sent: boolean;
  finish: (result: ProbeResult) => void;
};

export class LabNetwork {
  private readonly now: () => number;
  private readonly names: ReturnType<typeof directory>;
  private readonly ports = new Set<Port>();
  private readonly owners = new Map<string, Port>();
  private readonly connections = new Map<string, Connection>();
  private readonly probes = new Map<number, Pending>();
  private readonly taps = new Set<(frame: Uint8Array) => void>();
  private sequence = 1;
  private source = 49152;

  constructor({ now, records }: Options) {
    this.now = now;
    this.names = directory(records);
  }

  attach(vm: Port): () => void {
    const send = (frame: Bytes) => this.receive(vm, frame);
    this.ports.add(vm);
    vm.add_listener("net0-send", send);
    return () => {
      vm.remove_listener("net0-send", send);
      this.ports.delete(vm);
      for (const [key, owner] of this.owners) if (owner === vm) this.owners.delete(key);
      if (!this.ports.size) {
        this.connections.clear();
        for (const p of this.probes.values()) p.finish("silent");
      }
    };
  }

  /** Hear every frame on the segment, once, as a card in promiscuous mode does. Gives back a function that stops. */
  tap(listener: (frame: Uint8Array) => void): () => void {
    this.taps.add(listener);
    return () => this.taps.delete(listener);
  }

  private heard(frame: Bytes) {
    for (const tap of this.taps) tap(frame.slice());
  }

  /** Put a frame of the router's or the far host's in front of one machine. */
  private deliver(vm: Port, frame: Bytes) {
    this.heard(frame);
    vm.bus.send("net0-receive", frame);
  }

  private forward(frame: Bytes, sender?: Port) {
    this.heard(frame);
    const owner = this.owners.get(frame.subarray(0, 6).join(":"));
    for (const port of this.ports) {
      if (port !== sender && (!owner || port === owner)) port.bus.send("net0-receive", frame);
    }
  }

  private receive(vm: Port, frame: Bytes) {
    if (frame.length < 14 || read16(frame, 12) === 0x86dd) return;
    const dst = frame.subarray(0, 6);
    const src = frame.subarray(6, 12);
    if (src[0] & 1 || same(src, mac(gateway)) || same(src, mac(stranger))) return;
    this.owners.set(src.join(":"), vm);
    if (!same(dst, mac(gateway)) && !same(dst, mac(stranger))) {
      this.forward(frame, vm);
      if (!same(dst, broadcast)) return;
    } else this.heard(frame);
    if (read16(frame, 12) === 0x806) {
      if (frame.length < 42 || read32(frame, 14) !== 0x10800 || read16(frame, 18) !== 0x604 || !same(frame.subarray(22, 28), src)) return;
      const from = read32(frame, 28), to = read32(frame, 38);
      if (read16(frame, 20) === 1 && (to === gateway || to === stranger)) this.deliver(vm, arp(to, from, src));
      if (read16(frame, 20) === 2 && to === stranger && same(dst, mac(stranger))) this.resolved(from, src);
      return;
    }
    if (read16(frame, 12) !== 0x800 || frame.length < 34 || same(dst, broadcast)) return;
    const header = (frame[14] & 15) * 4;
    const length = read16(frame, 16);
    if (frame[14] >> 4 !== 4 || header < 20 || length < header || frame.length < 14 + length || read16(frame, 20) & 0xbfff) return;
    const ip = frame.subarray(14, 14 + length);
    const body = ip.subarray(header);
    if (checksum(ip.subarray(0, header)) || !valid(ip, body)) return;
    const from = read32(ip, 12), to = read32(ip, 16);
    if (same(dst, mac(stranger))) {
      if (to === stranger) this.response(from, src, ip[9], body);
      return;
    }
    // The router knows the way to its own segment and to the outside, and none to a network that a learner has made behind
    // gull (a container's, say). What comes from there gets no answer until gull puts its own address on it.
    if (from >>> 8 !== gateway >>> 8) return;

    const reply = (host: number, protocol: number, data: Bytes) => {
      const response = packet(src, host, from, protocol, data);
      if (host === outside) setTimeout(() => {
        if (this.ports.has(vm)) this.deliver(vm, response);
      }, 8);
      else this.deliver(vm, response);
    };
    const error = (host: number, type: number, code: number) => {
      if (ip[9] === ICMP && body[0] !== 8) return;
      const quote = Uint8Array.from(ip.subarray(0, header + 8));
      if (host === outside) {
        // The far host quotes the packet as it arrived, after the router took one hop.
        quote[8]--;
        quote.set([0, 0], 10);
        quote.set(word(checksum(quote.subarray(0, header))), 10);
      }
      reply(host, ICMP, join([type, code, 0, 0, 0, 0, 0, 0], quote));
    };
    if (to !== gateway) {
      if (to >>> 8 === gateway >>> 8) return;
      if (ip[8] <= 1) return error(gateway, 11, 0);
      if (to !== outside) return error(gateway, 3, 0);
    }
    if (ip[9] === ICMP) {
      if (body[0] !== 8 || body[1]) return;
      reply(to, ICMP, join([0, 0, 0, 0], body.subarray(4)));
    } else if (ip[9] === UDP) {
      const port = read16(body, 2);
      if (to !== gateway || (port !== 53 && port !== 123)) return error(to, 3, 3);
      const answer = port === 53 ? dns(body.subarray(8), this.names) : ntp(body.subarray(8), this.now);
      if (answer) reply(to, UDP, udp(port, read16(body, 0), answer));
    } else {
      this.serve(from, to, body, (segment) => reply(to, TCP, segment));
    }
  }

  private serve(from: number, to: number, segment: Bytes, send: (segment: Bytes) => void) {
    const client = read16(segment, 0), port = read16(segment, 2);
    const seq = read32(segment, 4), ack = read32(segment, 8);
    const header = (segment[12] >> 4) * 4, flags = segment[13];
    const data = segment.subarray(header);
    const key = `${from}:${client}:${to}:${port}`;
    const now = this.now();
    for (const [id, c] of this.connections) if (now - c.seen > 60000) this.connections.delete(id);
    let c = this.connections.get(key);
    if (flags & RST) {
      this.connections.delete(key);
      return;
    }
    const open = to === gateway ? port === 53 : port === 80;
    if (open && (flags & (SYN | ACK)) === SYN) {
      const mss = peerMss(segment, header);
      if (!mss) return;
      const peer = (seq + 1) >>> 0;
      if (!c || c.clientInitial !== seq) {
        const initial = this.sequence;
        this.sequence = (initial + 262144) >>> 0;
        c = { initial, clientInitial: seq, next: initial + 1, peer, mss, request: new Uint8Array(), sent: 0, closed: false, seen: now };
        this.connections.set(key, c);
      }
      send(tcp(port, client, c.initial, peer, SYN | ACK));
      return;
    }
    if (!c) {
      const next = seq + data.length + Number(Boolean(flags & SYN)) + Number(Boolean(flags & FIN));
      send(flags & ACK ? tcp(port, client, ack, 0, RST) : tcp(port, client, 0, next, RST | ACK));
      return;
    }
    if (!(flags & ACK) || ((ack - c.initial - 1) >>> 0) > c.sent) return;
    c.seen = now;
    if (seq !== c.peer) {
      send(tcp(port, client, c.next, c.peer, ACK));
      return;
    }
    if (flags & FIN) c.closed = true;
    c.peer = (seq + data.length + Number(Boolean(flags & FIN))) >>> 0;
    if (data.length && !c.response) {
      c.request = join(c.request, data);
      if (port === 80) c.response = http(c.request, now);
      else if (c.request.length >= 2 && c.request.length >= read16(c.request, 0) + 2) {
        const answer = dns(c.request.subarray(2, 2 + read16(c.request, 0)), this.names);
        if (answer) c.response = join(word(answer.length), answer);
        else return void this.connections.delete(key);
      }
      if (c.request.length > 65537) return void this.connections.delete(key);
    }
    if (c.closed && !c.response) c.response = new Uint8Array();
    // Bound the flight by both the advertised receive window and the small virtio receive queue.
    const before = c.next;
    let room = Math.min(read16(segment, 14), 8 * c.mss) - ((c.next - ack) >>> 0);
    while (c.response && c.sent <= c.response.length && room > 0) {
      const chunk = c.response.subarray(c.sent, c.sent + Math.min(c.mss, room));
      const last = c.sent + chunk.length === c.response.length && room > chunk.length;
      const count = chunk.length + Number(last);
      const out = tcp(port, client, c.next, c.peer, ACK | (chunk.length ? PSH : 0) | (last ? FIN : 0), chunk);
      c.next = (c.next + count) >>> 0;
      c.sent += count;
      room -= count;
      send(out);
    }
    if (before === c.next && (data.length || flags & FIN)) send(tcp(port, client, c.next, c.peer, ACK));
    if (c.closed && ack === c.next && c.response && c.sent > c.response.length) this.connections.delete(key);
  }

  probe({ from, to, protocol, port = 0, timeout = 2000 }: Probe): Promise<ProbeResult> {
    const bytes = to.split(".").map(Number);
    if (from !== "10.20.0.66" || bytes.length !== 4 || bytes.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return Promise.resolve("silent");
    const host = read32(Uint8Array.from(bytes), 0);
    if (host >>> 8 !== gateway >>> 8 || host === stranger || host === gateway) return Promise.resolve("silent");
    return new Promise((resolve) => {
      const id = this.source++;
      if (this.source > 65535) this.source = 49152;
      const finish = (result: ProbeResult) => {
        clearTimeout(timer);
        this.probes.delete(id);
        resolve(result);
      };
      const timer = setTimeout(() => finish("silent"), timeout);
      this.probes.set(id, { to: host, protocol: { tcp: TCP, udp: UDP, icmp: ICMP }[protocol], port, sent: false, finish });
      this.forward(arp(stranger, host));
    });
  }

  private resolved(host: number, target: Bytes) {
    for (const [id, p] of this.probes) {
      if (p.to !== host || p.sent) continue;
      p.sent = true;
      const body = p.protocol === ICMP ? Uint8Array.of(8, 0, 0, 0, ...word(id), 0, 1)
        : p.protocol === UDP ? udp(id, p.port, new Uint8Array()) : tcp(id, p.port, id, 0, SYN);
      this.forward(packet(target, stranger, host, p.protocol, body));
    }
  }

  private response(host: number, target: Bytes, protocol: number, body: Bytes) {
    if (protocol === ICMP && body[0] === 3) {
      const ip = body.subarray(8);
      const header = (ip[0] & 15) * 4;
      if (ip[0] >> 4 !== 4 || header < 20 || ip.length < header + 8 || checksum(ip.subarray(0, header))) return;
      if (read32(ip, 12) !== stranger || read32(ip, 16) !== host) return;
      const p = this.probes.get(read16(ip, header + (ip[9] === ICMP ? 4 : 0)));
      if (p?.sent && p.to === host && p.protocol === ip[9] && (ip[9] === ICMP || read16(ip, header + 2) === p.port)) p.finish("refused");
      return;
    }
    const id = read16(body, protocol === ICMP ? 4 : 2);
    const p = this.probes.get(id);
    if (!p?.sent || p.to !== host || p.protocol !== protocol) return;
    if (protocol === ICMP) {
      if (read16(body, 0) === 0 && read16(body, 6) === 1) p.finish("answered");
    } else if (read16(body, 0) === p.port) {
      if (protocol === UDP) p.finish("answered");
      else if (body[13] & RST) p.finish("refused");
      else if ((body[13] & (SYN | ACK)) === (SYN | ACK) && read32(body, 8) === id + 1) {
        p.finish("answered");
        this.forward(packet(target, stranger, host, TCP, tcp(id, p.port, id + 1, 0, RST)));
      }
    }
  }
}
