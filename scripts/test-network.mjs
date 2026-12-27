/** Build frames without the guest or the network's packet writers. Run with pnpm test:network. */
import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { LabNetwork } from "../src/lib/machine/network.ts";

const time = Date.UTC(2026, 11, 29, 9, 0, 1) + 125.25;
const lab = () => new LabNetwork({ now: () => time });
const cat = (...parts) => Buffer.concat(parts.map((part) => Buffer.from(part)));
const gw = [10, 20, 0, 1], gull = [10, 20, 0, 2], far = [192, 0, 2, 10], other = [10, 20, 0, 66];
const card = [0, 1, 2, 3, 4, 5], router = [2, 0, ...gw], stranger = [2, 0, ...other], all = Array(6).fill(255);
const echo = [8, 0, 0, 0, 1, 2, 3, 4, 5];

function sum(buf) {
  if (buf.length % 2) buf = cat(buf, [0]);
  let result = 0;
  for (let i = 0; i < buf.length; i += 2) {
    result += buf.readUInt16BE(i);
    if (result > 65535) result -= 65535;
  }
  return 65535 - result;
}

function transport(frame) {
  const body = frame.subarray(34);
  return frame[23] === 1 ? body : cat(frame.subarray(26, 34), [0, frame[23], body.length >> 8, body.length], body);
}

function port(network = lab()) {
  const inbox = [];
  let send;
  const detach = network.attach({
    add_listener(name, fn) {
      assert.equal(name, "net0-send");
      send = fn;
    },
    remove_listener(name, fn) {
      assert.equal(name, "net0-send");
      assert.equal(fn, send);
      send = null;
    },
    bus: { send(name, bytes) {
      assert.equal(name, "net0-receive");
      const frame = Buffer.from(bytes);
      if (frame.readUInt16BE(12) === 0x800) {
        assert.equal(frame.readUInt16BE(16), frame.length - 14);
        assert.equal(sum(frame.subarray(14, 34)), 0, "IPv4 header checksum");
        assert.equal(sum(transport(frame)), 0, "transport checksum");
        if (frame[23] === 17) assert.equal(frame.readUInt16BE(38), frame.length - 34);
      }
      inbox.push(frame);
    } },
  });
  return { send, inbox, detach, take: () => {
    assert.ok(inbox.length, "expected a frame");
    return inbox.shift();
  } };
}

function arp(ip, reply = false) {
  return cat(reply ? stranger : all, card, [8, 6, 0, 1, 8, 0, 6, 4, 0, reply ? 2 : 1], card, gull, reply ? stranger : Buffer.alloc(6), ip);
}

function ip(to, protocol, body, ttl = 64) {
  const frame = cat(to === other ? stranger : router, card, [8, 0, 69, 0, 0, 0, 1, 2, 0, 0, ttl, protocol, 0, 0], gull, to, body);
  frame.writeUInt16BE(frame.length - 14, 16);
  frame.writeUInt16BE(sum(frame.subarray(14, 34)), 24);
  frame.writeUInt16BE(sum(transport(frame)), 34 + ({ 1: 2, 6: 16, 17: 6 })[protocol]);
  return frame;
}

function udp(to, data = [], from = 9000) {
  const buf = cat(Buffer.alloc(8), data);
  buf.writeUInt16BE(from);
  buf.writeUInt16BE(to, 2);
  buf.writeUInt16BE(buf.length, 4);
  return buf;
}

function tcp(to, flags = 2, seq = 100, ack = 0, data = [], from = 9000) {
  const options = flags & 2 ? [2, 4, 0, 64] : [];
  const buf = cat(Buffer.alloc(20), options, data);
  buf.writeUInt16BE(from);
  buf.writeUInt16BE(to, 2);
  buf.writeUInt32BE(seq, 4);
  buf.writeUInt32BE(ack, 8);
  buf[12] = options.length ? 96 : 80;
  buf[13] = flags;
  buf.writeUInt16BE(4096, 14);
  return buf;
}

test("the switch learns unicast destinations, floods unknowns and broadcasts, and forgets a detached port", () => {
  const net = lab(), a = port(net), b = port(net), c = port(net);
  const desk = [0, 6, 7, 8, 9, 10];
  const first = cat(desk, card, [8, 88]);
  a.send(first);
  assert.deepEqual([a.inbox.length, b.inbox.length, c.inbox.length], [0, 1, 1]);
  b.send(cat(card, desk, [8, 88]));
  a.send(first);
  assert.deepEqual([a.inbox.length, b.inbox.length, c.inbox.length], [1, 2, 1]);
  b.send(arp([10, 20, 0, 99]).map((v, i) => i >= 6 && i < 12 ? desk[i - 6] : v));
  assert.deepEqual([a.inbox.length, b.inbox.length, c.inbox.length], [2, 2, 2]);
  b.detach();
  a.send(first);
  assert.deepEqual([a.inbox.length, b.inbox.length, c.inbox.length], [2, 2, 3]);
});

test("only the router and the unnamed neighbour own lab MACs, and only the router answers echo", () => {
  const p = port();
  for (const [address, mac] of [[gw, router], [other, stranger]]) {
    p.send(arp(address));
    assert.deepEqual(p.take(), cat(card, mac, [8, 6, 0, 1, 8, 0, 6, 4, 0, 2], mac, address, card, gull));
  }
  p.send(arp([10, 20, 0, 3]));
  p.send(ip(other, 1, echo));
  assert.equal(p.inbox.length, 0);
  p.send(ip(gw, 1, echo));
  const reply = p.take();
  assert.equal(reply[34], 0);
  assert.deepEqual([...reply.subarray(38)], echo.slice(4));
});

test("a hop costs one TTL for UDP, ICMP and TCP; unreachable routes differ from closed ports", async () => {
  const p = port();
  for (const [protocol, body] of [[17, udp(33434)], [1, echo], [6, tcp(80)]]) {
    const frame = ip(far, protocol, body, 1);
    p.send(frame);
    const expired = p.take();
    assert.deepEqual([...expired.subarray(26, 36)], [...gw, ...gull, 11, 0]);
    assert.deepEqual(expired.subarray(42), frame.subarray(14, 42));
  }
  p.send(ip([203, 0, 113, 5], 1, echo));
  assert.deepEqual([...p.take().subarray(26, 36)], [...gw, ...gull, 3, 0]);
  for (const host of [gw, far]) {
    p.send(ip(host, 17, udp(33434), 2));
    p.send(ip(host, 6, tcp(42)));
    p.send(ip(host, 1, echo));
    if (host === far) {
      assert.equal(p.inbox.length, 0);
      await wait(15);
    }
    const closed = p.take();
    assert.deepEqual([...closed.subarray(26, 36)], [...host, ...gull, 3, 3]);
    assert.equal(closed[50], host === far ? 1 : 2);
    assert.equal(sum(closed.subarray(42, 62)), 0);
    const reset = p.take();
    assert.equal(reset[47], 20);
    assert.equal(reset.readUInt32BE(42), 101);
    assert.equal(p.take()[22], host === far ? 63 : 64);
  }
});

const name = (s) => cat(...s.split(".").map((part) => cat([part.length], part)), [0]);
const query = (host, type, opt = false) => cat([1, 2, 1, 0, 0, 1, 0, 0, 0, 0, 0, Number(opt)], name(host), [0, type, 0, 1],
  opt ? [0, 0, 41, 4, 208, 0, 0, 0, 0, 0, 0] : []);

test("authoritative answers, aliases, reverse records, EDNS, NXDOMAIN and NODATA", () => {
  const p = port();
  function ask(host, type, count, negative = 0, opt = false) {
    const q = query(host, type, opt);
    p.send(ip(gw, 17, udp(53, q)));
    const a = p.take().subarray(42);
    assert.deepEqual([...a.subarray(0, 12)], [1, 2, negative === 3 ? 129 : 133, 128 | negative, 0, 1, 0, count, 0, +!count, 0, +opt]);
    const end = 16 + name(host).length;
    assert.deepEqual(a.subarray(12, end), q.subarray(12, end));
    if (opt) assert.deepEqual(a.subarray(-11), q.subarray(-11));
    const start = a.indexOf(0, end) + 1;
    assert.equal(a.readUInt32BE(start + 4), 300);
    if (!count) assert.equal(a.readUInt16BE(start), 6);
    return a.subarray(start + 10, opt ? -11 : undefined);
  }
  for (const [host, ip] of [["GuLl.station.internal", gull], ["desk.station.internal", [10, 20, 0, 3]], ["gw.station.internal", gw], ["ntp.station.internal", gw], ["outside.test", far]]) {
    assert.deepEqual([...ask(host, 1, 1, 0, true)], ip);
  }
  assert.deepEqual(ask("2.0.20.10.in-addr.arpa", 12, 1), name("gull.station.internal"));
  assert.deepEqual(ask("www.station.internal", 5, 1), name("gull.station.internal"));
  assert.deepEqual([...ask("www.station.internal", 1, 2).subarray(-4)], gull);
  for (const z of ["station.internal", "0.20.10.in-addr.arpa"]) {
    assert.deepEqual(ask(z, 2, 1), name("gw.station.internal"));
    assert.ok(ask(z, 6, 1).includes(name("gw.station.internal")));
  }
  ask("gull.station.internal", 28, 0);
  ask("unknown.example", 1, 0, 3);
});

test("NTPv3 and v4 echo the client timestamp and keep the lab clock's fractional milliseconds", () => {
  const p = port();
  for (const version of [3, 4]) {
    const request = cat([(version << 3) | 3], Buffer.alloc(39), "abcdefgh");
    p.send(ip(gw, 17, udp(123, request)));
    const reply = p.take().subarray(42);
    assert.deepEqual([...reply.subarray(0, 2)], [(version << 3) | 4, 2]);
    assert.ok(reply.readUInt32BE(4) < 655 && reply.readUInt32BE(8) < 655);
    assert.equal(reply.subarray(24, 32).toString(), "abcdefgh");
    for (const i of [32, 40]) {
      assert.equal(reply.readUInt32BE(i) - 2208988800, Math.floor(time / 1000));
      assert.ok(Math.abs(reply.readUInt32BE(i + 4) / 2 ** 32 - 0.12525) < 1e-9);
    }
  }
});

async function exchange(host, service, request) {
  const p = port();
  let seq = 100, ack = 0;
  const send = (flags, data) => p.send(ip(host, 6, tcp(service, flags, seq, ack, data)));
  const flush = () => wait(host === far ? 15 : 0);
  send(2);
  send(2);
  await flush();
  const syn = p.take();
  assert.deepEqual(p.take(), syn);
  assert.equal(syn[47], 18);
  assert.deepEqual([...syn.subarray(54)], [2, 4, 5, 180]);
  seq++;
  ack = syn.readUInt32BE(38) + 1;
  send(16);
  send(24, request.subarray(0, 3));
  send(24, request.subarray(0, 3));
  p.send(ip(host, 6, tcp(service)));
  seq += 3;
  await flush();
  assert.equal(p.take().readUInt32BE(42), seq);
  assert.equal(p.take().readUInt32BE(42), seq);
  assert.deepEqual(p.take(), syn);
  send(24, request.subarray(3));
  seq += request.length - 3;
  await flush();
  const parts = [];
  for (;;) {
    const frame = p.take();
    assert.equal(frame.readUInt32BE(38), ack);
    assert.equal(frame.readUInt32BE(42), seq);
    const data = frame.subarray(54);
    assert.ok(data.length <= 64);
    parts.push(data);
    ack += data.length;
    if (frame[47] & 1) break;
  }
  assert.ok(parts.length >= 2);
  ack++;
  send(17);
  seq++;
  send(16);
  await flush();
  assert.equal(p.take()[47], 16);
  assert.equal(p.take()[47], 4);
  return cat(...parts);
}

test("DNS over TCP frames the answer and copes with a split query and retransmissions", async () => {
  const q = query("gull.station.internal", 1);
  const reply = await exchange(gw, 53, cat([0, q.length], q));
  assert.equal(reply.readUInt16BE(), reply.length - 2);
  assert.deepEqual([...reply.subarray(-4)], gull);
});

test("HTTP sends a dated page, headers alone for HEAD, and a real 404", async () => {
  for (const action of ["GET /", "HEAD /", "GET /missing"]) {
    const reply = await exchange(far, 80, Buffer.from(`${action} HTTP/1.1\r\nHost: outside.test\r\n\r\n`));
    const [headers, body] = reply.toString().split("\r\n\r\n");
    assert.ok(headers.startsWith(`HTTP/1.1 ${action.endsWith("missing") ? 404 : 200}`));
    assert.ok(headers.includes(`Date: ${new Date(time).toUTCString()}`));
    assert.equal(body, action === "HEAD /" ? "" : action === "GET /" ? "Hello from outside.test!\n" : "Not found\n");
    assert.ok(headers.includes(`Content-Length: ${body.length || 25}`));
  }
});

test("concurrent checks resolve ARP first and match replies, resets, quoted errors and timeouts", async () => {
  const net = lab(), p = port(net);
  const checks = ["tcp", "tcp", "udp", "icmp", "udp", "tcp"].map((protocol, i) =>
    net.probe({ from: "10.20.0.66", to: "10.20.0.2", protocol, port: 22 + i, timeout: 50 }));
  for (let i = 0; i < checks.length; i++) {
    const request = p.take();
    assert.deepEqual([...request.subarray(28)], [...other, 0, 0, 0, 0, 0, 0, ...gull]);
  }
  assert.equal(p.inbox.length, 0);
  p.send(arp(other, true));
  const [open, closed, datagram, ping, refused] = p.inbox.splice(0);
  const corrupt = Buffer.from(datagram.subarray(14, 42));
  corrupt[10] ^= 1;
  p.send(ip(other, 1, cat([3, 3, 0, 0, 0, 0, 0, 0], corrupt)));
  p.send(ip(other, 1, cat([3, 13, 0, 0, 0, 0, 0, 0], refused.subarray(14, 42))));
  p.send(ip(other, 17, udp(datagram.readUInt16BE(34), [1], 24)));
  p.send(ip(other, 1, cat([0, 0, 0, 0], ping.subarray(38))));
  p.send(ip(other, 6, tcp(closed.readUInt16BE(34), 20, 0, closed.readUInt32BE(38) + 1, [], 23)));
  p.send(ip(other, 6, tcp(open.readUInt16BE(34), 18, 42, open.readUInt32BE(38) + 1, [], 22)));
  const reset = p.take();
  assert.equal(reset[47], 4);
  assert.equal(reset.readUInt32BE(38), open.readUInt32BE(38) + 1);
  assert.deepEqual(await Promise.all(checks), ["answered", "refused", "answered", "answered", "refused", "silent"]);
});

test("truncation, garbage, bad checksums, IPv6 and malformed application messages are ignored", async () => {
  const p = port();
  for (const frame of [arp(gw), ip(gw, 1, echo), ip(gw, 17, udp(53, query("gull", 1))), ip(far, 6, tcp(80))]) {
    for (let i = 0; i < frame.length; i++) p.send(frame.subarray(0, i));
    if (frame[13] === 0) {
      frame[24] ^= 1;
      p.send(frame);
      frame[24] ^= 1;
      frame[frame.length - 1] ^= 1;
      p.send(frame);
    }
  }
  for (let i = 0; i < 256; i++) p.send(Buffer.alloc(i, i));
  p.send(cat(router, card, [134, 221], Buffer.alloc(40)));
  p.send(ip(gw, 17, udp(123, [35])));
  p.send(ip(gw, 17, udp(53, cat(query("gull", 1).subarray(0, 12), [192, 12, 0, 1, 0, 1]))));
  await wait(15);
  assert.equal(p.inbox.length, 0);
});
