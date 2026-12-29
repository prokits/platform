/** Run against a saved machine with node --import ./scripts/ts-hooks.mjs lab/test-network.mjs [net-start]. */
import assert from "node:assert/strict";
import { restore } from "./harness.mjs";

const m = await restore(process.argv[2]);
const pass = (what) => console.log(`ok  ${what}`);

async function check(command, patterns, code = 0) {
  const result = await m.engine.run(command, { seconds: 30 });
  const details = `${command} (exit ${result.code})\n${result.text}`;
  assert.equal(result.code, code, details);
  for (const pattern of patterns) assert.match(result.text, pattern, details);
  if (command.startsWith("dig ")) assert.doesNotMatch(result.text, /warning|error:|malformed|extra bytes/i, details);
  pass(command);
}

// Check the real guest's checksums independently of the receiver, including the TCP and UDP pseudo-header.
const seen = new Set();
let bad = 0;
function observe(frame) {
  const b = Buffer.from(frame);
  if (b.readUInt16BE(12) !== 0x800) return;
  const header = (b[14] & 15) * 4;
  const length = b.readUInt16BE(16) - header;
  const protocol = b[23];
  const body = b.subarray(14 + header, 14 + header + length);
  const pseudo = protocol === 1 ? Buffer.alloc(0) : Buffer.concat([b.subarray(26, 34), Buffer.from([0, protocol, length >> 8, length])]);
  for (const data of [b.subarray(14, 14 + header), Buffer.concat([pseudo, body, Buffer.alloc(1)])]) {
    let sum = 0;
    for (let i = 0; i + 1 < data.length; i += 2) sum += data.readUInt16BE(i);
    if (sum % 65535 !== 0) bad++;
  }
  seen.add(protocol);
}

async function run() {
  assert.equal(m.vm.network_adapter, undefined);
  m.vm.add_listener("net0-send", observe);
  await check("ip -br a show eth0; readlink /sys/class/net/eth0/device/driver; ip route", [/eth0\s+UP\s+10\.20\.0\.2\/24/, /virtio_net/, /default via 10\.20\.0\.1/]);
  const resolv = await m.ask("cat /etc/resolv.conf");
  if (!/^nameserver\s+10\.20\.0\.1$/m.test(resolv)) {
    await m.ask("printf 'search station.internal\\nnameserver 10.20.0.1\\n' > /etc/resolv.conf");
    pass("set the resolver to 10.20.0.1 for this run");
  }
  await check("runuser -u learner -- ping -c 2 gw.station.internal", [/10\.20\.0\.1/, /2 received/, /ttl=64/]);
  await check("ping -n -c 2 192.0.2.10", [/2 received/, /ttl=63/]);
  await check("ping -n -c 1 -W 6 10.20.0.99", [/From 10\.20\.0\.2 .*Destination Host Unreachable/], 1);
  await check("ping -n -c 1 203.0.113.5", [/From 10\.20\.0\.1 .*Destination Net Unreachable/], 1);
  await check("ip neigh", [/10\.20\.0\.1 dev eth0 lladdr 02:00:0a:14:00:01/, /10\.20\.0\.99 dev eth0 FAILED/]);

  for (const mode of ["", "+tcp "]) {
    const dig = (args, ...expected) => check(`dig ${mode}${args}`, expected);
    await dig("gull.station.internal", /flags: qr aa rd ra/, /EDNS: version: 0/, /gull\.station\.internal\.\s+300\s+IN\s+A\s+10\.20\.0\.2/, mode ? /\(TCP\)/ : /\(UDP\)/);
    // dig leaves the search domain to those who ask for it.
    await dig("gull", /status: NXDOMAIN/);
    await dig("+search gull", /gull\.station\.internal\.\s+300\s+IN\s+A/);
    await dig("GuLl.station.internal", /;GuLl\.station\.internal\.\s+IN\s+A/, /10\.20\.0\.2/);
    await dig("+short desk.station.internal", /^10\.20\.0\.3\n$/);
    await dig("+short gw.station.internal", /^10\.20\.0\.1\n$/);
    await dig("+short ntp.station.internal", /^10\.20\.0\.1\n$/);
    await dig("+short www.station.internal", /^gull\.station\.internal\.\n10\.20\.0\.2\n$/);
    await dig("+short outside.test", /^192\.0\.2\.10\n$/);
    await dig("-x 10.20.0.1", /PTR\s+gw\.station\.internal\./, /PTR\s+ntp\.station\.internal\./);
    await dig("-x 10.20.0.2", /PTR\s+gull\.station\.internal\./);
    await dig("-x 10.20.0.3", /PTR\s+desk\.station\.internal\./);
    for (const zone of ["station.internal", "0.20.10.in-addr.arpa"]) {
      await dig(`${zone} SOA`, /flags: qr aa rd ra/, /IN\s+SOA\s+gw\.station\.internal\./);
      await dig(`${zone} NS`, /IN\s+NS\s+gw\.station\.internal\./);
    }
    await dig("gull.station.internal AAAA", /status: NOERROR/, /ANSWER: 0, AUTHORITY: 1/, /IN\s+SOA/);
    await dig("absent.station.internal", /status: NXDOMAIN/, /flags: qr aa rd ra/, /IN\s+SOA/);
    await dig("absent.example", /status: NXDOMAIN/, /flags: qr rd ra/, /IN\s+SOA/);
  }
  await check("host www.station.internal", [/is an alias for gull\.station\.internal/, /has address 10\.20\.0\.2/]);
  await check("getent hosts gw outside.test", [/10\.20\.0\.1\s+gw\.station\.internal/, /192\.0\.2\.10\s+outside\.test/]);
  for (const mode of ["", "-I ", "-T "]) {
    // The adaptive timeout can expire for a later sample while the emulator is busy.
    await check(`traceroute -n ${mode}192.0.2.10`, [/^ 1 .*10\.20\.0\.1\s+[\d.]+ ms/m, /^ 2 .*192\.0\.2\.10\s+[\d.]+ ms/m]);
  }
  await check("curl -fsS http://outside.test/", [/^Hello from outside\.test!\n$/]);
  await check("curl -sSI http://outside.test/", [/HTTP\/1\.1 200 OK/, new RegExp(`Date: ${new Date(m.engine.now()).toUTCString().slice(0, 16)}`), /Content-Length: 25/, /Connection: close\r\n\r\n$/]);
  await check("curl -sS -i http://outside.test/missing", [/HTTP\/1\.1 404 Not Found/]);
  await check("curl -sS --max-time 5 http://outside.test:81/", [/Failed to connect/], 7);
  await check("curl -fsS 'http://outside.test/?bytes=204800' | wc -c", [/^204800\n$/]);

  const before = m.engine.now();
  const stamps = await m.ask(`python3 - <<'PY'
import socket, struct
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
s.settimeout(3)
for v in (3, 4):
    s.sendto(bytes([(v << 3) | 3]) + bytes(39) + b'abcdefgh', ('10.20.0.1', 123))
    b, peer = s.recvfrom(512)
    assert peer == ('10.20.0.1', 123) and b[0] == (v << 3) | 4 and b[1] == 2
    assert b[24:32] == b'abcdefgh' and max(struct.unpack('!II', b[4:12])) < 655
    for stamp in struct.unpack('!QQ', b[32:48]):
        print((stamp / 2**32 - 2208988800) * 1000)
PY`);
  const after = m.engine.now();
  const times = stamps.trim().split("\n").map(Number);
  assert.equal(times.length, 4);
  assert.ok(times.every((t, i) => t >= (times[i - 1] ?? before) && t <= after), stamps);
  pass("NTPv3 and NTPv4 serve the lab clock");

  const probe = async (protocol, port, expected) => {
    const result = await m.engine.network.probe({ from: "10.20.0.66", to: "10.20.0.2", protocol, port });
    assert.equal(result, expected);
    pass(`${protocol} ${port ?? "echo"}: ${result}`);
  };
  await Promise.all([probe("tcp", 22, "answered"), probe("tcp", 81, "refused"), probe("udp", 81, "refused"), probe("icmp", undefined, "answered")]);
  await check("ss -Hnt state syn-recv", [/^$/]);
  if ((await m.ask("command -v nft || true")).trim()) {
    await m.ask(`set -e
nft add table ip labcheck
nft 'add chain ip labcheck input { type filter hook input priority 0; }'
nft add rule ip labcheck input ip saddr 10.20.0.66 tcp dport 82 drop`);
    await probe("tcp", 82, "silent");
  } else if ((await m.ask("command -v iptables || true")).trim()) {
    await m.ask("iptables -I INPUT -s 10.20.0.66 -p tcp --dport 82 -j DROP");
    await probe("tcp", 82, "silent");
  } else console.log("skip  no packet filter installed");
  assert.deepEqual(seen, new Set([1, 6, 17]));
  assert.equal(bad, 0);
  pass("the guest finishes IPv4, ICMP, TCP and UDP checksums");
}

try {
  await run();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await m.stop();
}
process.exit(process.exitCode ?? 0);
