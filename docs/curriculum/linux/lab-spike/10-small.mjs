import { machine, guard, show, ROOT, join, writeFileSync, zstdCompressSync, constants } from "./lib.mjs";
const m = machine({ hdb: { buffer: new ArrayBuffer(128 << 20) }, uart1: true, uart2: true }); guard(m);
let two = ""; m.vm.add_listener("serial2-output-byte", (b) => two += String.fromCharCode(b));
await m.waitFor(/learner@gull:~\$ /, 250000);
await m.run("stty cols 110 rows 40; export PAGER=cat SYSTEMD_PAGER= LANG=C.UTF-8 PS1='$ ' PS2=''; systemctl is-system-running --wait", 200000);
await show(m, ["ls -l /dev/ttyS*; sudo dmesg | grep ttyS | tail -4", "sudo stty -F /dev/ttyS1 9600 raw -echo; (sudo timeout 4 cat /dev/ttyS1 > /tmp/feed &) ; sleep 1; echo listening"]);
for (let i = 0; i < 5; i++) { m.vm.serial_send_bytes(1, new TextEncoder().encode(`$WIMWV,${220 + i},R,18.2,N,A\r\n`)); await new Promise((r) => setTimeout(r, 300)); }
await show(m, ["sleep 3; wc -l < /tmp/feed; head -2 /tmp/feed", "echo from-the-machine | sudo tee /dev/ttyS2 >/dev/null"]); await new Promise((r) => setTimeout(r, 500)); console.log("page received on third port:", JSON.stringify(two));
await m.run("sync; echo 3 | sudo tee /proc/sys/vm/drop_caches"); await new Promise((r) => setTimeout(r, 2000));
const s = Buffer.from(await m.vm.save_state()); const z = zstdCompressSync(s, { params: { [constants.ZSTD_c_compressionLevel]: 19 } }); writeFileSync(join(ROOT, "out/small.state.zst"), z); console.log("state MB", s.length / 1e6, "zstd", z.length / 1e6); process.exit(0);
