import http from "node:http"; import { createReadStream, statSync } from "node:fs"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
import { chromium, firefox, webkit } from "playwright";
const R = join(dirname(fileURLToPath(import.meta.url)), "..");
const files = { "/libv86.js": "node_modules/v86/build/libv86.js", "/v86.wasm": "node_modules/v86/build/v86.wasm", "/seabios.bin": "seabios.bin", "/vgabios.bin": "vgabios.bin", "/deb2.state.zst": "out/small.state.zst", "/root.img": "disk/root.img" };
const page = `<!doctype html><script src=/libv86.js></script><script>
const make = async (n, ip) => { const vm = new V86({ wasm_path: "/v86.wasm", bios: { url: "/seabios.bin" }, vga_bios: { url: "/vgabios.bin" }, memory_size: 256<<20, vga_memory_size: 2<<20, autostart: true, disable_speaker: true, disable_keyboard: true, disable_mouse: true,
 initial_state: { url: "/deb2.state.zst" }, hda: { url: "/root.img", async: true, size: ${statSync(join(R, "disk/root.img")).size} }, hdb: { buffer: new ArrayBuffer(128<<20) }, net_device: { type: "virtio", relay_url: "inbrowser" }, uart1: true, uart2: true });
 let log = "", k = 0; vm.add_listener("serial0-output-byte", (b) => log += String.fromCharCode(b)); await new Promise((r) => vm.add_listener("emulator-ready", r));
 const run = async (c) => { const id = n + "x" + (++k) + "_", s = performance.now(), from = log.length; vm.serial0_send("{ " + c + "\\n}; echo \\"" + id + "\\"\\"$?END\\"\\n"); let m; while (!(m = new RegExp(id + "(\\\\d+)END").exec(log.slice(from)))) { if (performance.now() - s > 60000) return { timeout: log.slice(-400) }; await new Promise((r) => setTimeout(r, 5)); } return { exit: +m[1], ms: Math.round(performance.now() - s) }; };
 await run("sudo hostname " + n + "; sudo ip link set eth0 up; sudo ip addr add " + ip + "/24 dev eth0; sudo setcap cap_net_raw+ep /usr/bin/ping"); return { run, vm }; };
window.go = async () => { const t = performance.now(); const [a, b] = await Promise.all([make("gull", "10.0.0.1"), make("desk", "10.0.0.2")]); const o = { bothReady: Math.round(performance.now() - t) };
 o.ping = await b.run("ping -c2 -W3 10.0.0.1"); o.key = await b.run("ssh-keygen -q -t ed25519 -N '' -f ~/.ssh/k"); 
 o.http = await b.run("test \\"$(curl -s -o /dev/null -w '%{http_code}' http://10.0.0.1)\\" = 200"); o.hostname = await b.run("test \\"$(ssh -o BatchMode=yes -o StrictHostKeyChecking=no 10.0.0.1 hostname 2>&1 | grep -c denied)\\" = 1");
 o.bulk = await b.run("curl -s http://10.0.0.1/ -o /dev/null -o /dev/null"); return o; };
</script>`;
const srv = http.createServer((q, s) => { if (q.url === "/") { s.setHeader("content-type", "text/html"); return s.end(page); } const f = files[q.url.split("?")[0]]; if (!f) { s.statusCode = 404; return s.end(); }
  const p = join(R, f), size = statSync(p).size, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? ""); s.setHeader("accept-ranges", "bytes"); s.setHeader("content-type", f.endsWith("wasm") ? "application/wasm" : f.endsWith("js") ? "text/javascript" : "application/octet-stream");
  if (m) { const a = +m[1], b = m[2] ? +m[2] : size - 1; s.writeHead(206, { "content-range": `bytes ${a}-${b}/${size}`, "content-length": b - a + 1 }); return createReadStream(p, { start: a, end: b }).pipe(s); }
  s.setHeader("content-length", size); if (q.method === "HEAD") return s.end(); createReadStream(p).pipe(s); }).listen(3291);
for (const [name, b] of Object.entries({ chromium, firefox, webkit })) { let br; try { br = await b.launch(); const p = await br.newPage(); p.on("pageerror", (e) => console.log(name, "error", e.message.slice(0, 200))); p.on("crash", () => console.log(name, "PAGE CRASHED")); await p.goto("http://localhost:3291/"); console.log(name, JSON.stringify(await p.evaluate(() => window.go())));
  if (name === "chromium") console.log("heap MB", await p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6))); } catch (e) { console.log(name, "FAILED", e.message.slice(0, 300)); } await br?.close(); }
srv.close(); process.exit(0);
