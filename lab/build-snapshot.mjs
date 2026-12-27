#!/usr/bin/env node
/**
 * Boot the disk image once and save the machine at the moment the course begins: logged in, 09:00 on 29 December 2026.
 *
 *   node --import ./scripts/ts-hooks.mjs lab/build-snapshot.mjs [--echo]
 *
 * Writes lab/out/states/core-start.state (as the emulator saved it) and core-start.json. `lab/publish.mjs` turns these and
 * the disk into the files the page loads.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CORE_START } from "../src/lib/machine/weather.ts";
import { OUT, start } from "./harness.mjs";

const echo = process.argv.includes("--echo");
/** The server was started this long before the course begins, so its log and `uptime` agree. */
const BOOT = CORE_START - 3 * 60_000;

// The emulated hardware clock asks JavaScript for the time, so for this process it is the morning of the lab's day.
const realNow = Date.now;
const shift = BOOT - realNow();
Date.now = () => realNow() + shift;

const began = performance.now();
const took = () => `${((performance.now() - began) / 1000).toFixed(1)} s`;
const m = await start({ time: BOOT, echo });
await m.waitFor(/learner@gull:~\$ $/, 240_000);
console.log("prompt", took());
await m.ask("systemctl is-system-running --wait; systemctl --failed --no-legend", { ok: false, seconds: 120 }).then((t) => console.log("state:", t.trim()));
console.log("clock in the machine:", (await m.ask("date -u +%FT%TZ; uptime")).trim().replace("\n", " |"), took());

// The files a new account has never opened are read once here, so the first commands of the course do not wait for the
// network: they are in the machine's memory when it is saved.
await m.ask("sync; echo 3 > /proc/sys/vm/drop_caches", { seconds: 60 });
await m.type("ls -la; cat about-gull.txt > /dev/null; man ls | head -n 1; which man less vim nano grep sort > /dev/null");
await m.ask(
  `for c in ls cat less man head tail wc grep sort uniq cut tr sed awk find stat file mkdir cp mv rm ln touch date whoami hostname uname tty stty ps top echo printf history tree nano vim; do
     p=$(command -v $c) && [ -f "$p" ] && cat "$p" > /dev/null; done
   cat /usr/lib/i386-linux-gnu/libreadline.so.8 /etc/bash.bashrc /usr/share/bash-completion/bash_completion > /dev/null
   sync`,
  { seconds: 60 },
);
await m.ask("rm -f /home/learner/.bash_history /home/learner/.lesshst; journalctl --rotate -q; sync", { seconds: 60 });

// Set the clock to nine exactly and give the learner a clean screen.
const now = m.engine.now();
if (now > CORE_START) throw new Error(`The machine took too long to get ready: its clock says ${new Date(now).toISOString()}`);
await m.engine.setClock(CORE_START);
await m.type("history -c; clear");
await new Promise((ok) => setTimeout(ok, 1500));
console.log("tail of today's file:", (await m.ask("tail -n 2 /var/lib/station/readings/$(date -u +%F).csv; ls /home/learner; id learner")).trim());

const time = Math.round(m.engine.now());
const state = Buffer.from(await m.vm.save_state());
mkdirSync(join(OUT, "states"), { recursive: true });
writeFileSync(join(OUT, "states/core-start.state"), state);
console.log(`saved ${(state.length / 1e6).toFixed(0)} MB, lab clock ${new Date(time).toISOString()}`, took());
await m.stop();

// Which pieces of the disk the course's early commands need, so the page can fetch them before they are asked for.
const again = await start({ time, state });
await again.engine.setClock(time);
for (const line of [
  "ls -l /var/lib/station/readings | tail -n 3; cat about-gull.txt; uptime; date; whoami; hostname; uname -a",
  "man ls | head -n 3; man -k reading | head -n 3; ls --help | head -n 2; apropos sort | head -n 2",
  "less -F /etc/os-release; tree -L 1 /; stat /etc/passwd; file /bin/ls; df -h; ps aux | tail -n 3; tty; stty -a",
  "find /etc -name '*.conf' 2>/dev/null | wc -l; grep -c gale /var/lib/station/readings/2026-12-08.csv; top -b -n 1 | head -n 3",
  "vim --version | head -n 1; nano --version | head -n 1; awk 'END { print NR }' /etc/passwd; sed -n 1p /etc/passwd; history | tail -n 1",
])
  await again.type(line);
writeFileSync(join(OUT, "states/core-start.json"), `${JSON.stringify({ name: "core-start", time, warm: [...again.disk.touched] })}\n`);
console.log(`${again.disk.touched.size} pieces of disk to fetch ahead`, took());
await again.stop();
process.exit(0);
