#!/usr/bin/env node
/**
 * Start a machine from its disk and save it at the moment its part of the course begins: logged in, on the hour.
 *
 *   node --import ./scripts/ts-hooks.mjs lab/build-snapshot.mjs [core-start | admin-start | net-start | blank-start | internals-start | desk-start] [--echo]
 *
 * Writes lab/out/states/NAME.state (as the emulator saved it) and NAME.json. `lab/publish.mjs` turns these and the disks
 * into the files the page loads.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ADMIN_START, BLANK_START, CORE_START, INTERNALS_START, NET_START } from "../src/lib/machine/weather.ts";
import { hostOf } from "../src/lib/machine/states.ts";
import { DISKS, OUT, start } from "./harness.mjs";

const echo = process.argv.includes("--echo");
const name = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "core-start";
const LS = "ls cat less man head tail wc grep sort uniq cut tr sed awk find stat file mkdir cp mv rm ln touch date whoami hostname uname tty stty ps top echo printf history tree nano vim";
const MACHINES = {
  "core-start": {
    time: CORE_START,
    empty: "sync; echo 3 > /proc/sys/vm/drop_caches",
    programs: LS,
    tidy: "rm -f /home/learner/.bash_history /home/learner/.lesshst; journalctl --rotate -q; sync",
    history: "history -c",
    warm: [
      "ls -l /var/lib/station/readings | tail -n 3; cat about-gull.txt; uptime; date; whoami; hostname; uname -a",
      "man ls | head -n 3; man -k reading | head -n 3; ls --help | head -n 2; apropos sort | head -n 2",
      "less -F /etc/os-release; tree -L 1 /; stat /etc/passwd; file /bin/ls; df -h; ps aux | tail -n 3; tty; stty -a",
      "find /etc -name '*.conf' 2>/dev/null | wc -l; grep -c gale /var/lib/station/readings/2026-12-08.csv; top -b -n 1 | head -n 3",
      "vim --version | head -n 1; nano --version | head -n 1; awk 'END { print NR }' /etc/passwd; sed -n 1p /etc/passwd; history | tail -n 1",
    ],
  },
  "admin-start": {
    time: ADMIN_START,
    // The kernel writes a line in the log when it is told to drop its caches. This way it does not, and this log is read.
    empty: "sync; for g in /sys/fs/cgroup/*/memory.reclaim; do echo 200M > $g; done 2> /dev/null; true",
    programs: `${LS} systemctl journalctl systemd-analyze systemd-cgls df du sudo`,
    tidy: "rm -f /home/learner/.lesshst; journalctl --sync; sync",
    history: "history -c; history -r",
    warm: [
      "systemctl status --no-pager | head -n 5; systemctl list-units --no-pager | head -n 3; systemctl cat ssh.service | head -n 3; systemctl list-timers --no-pager",
      "journalctl --list-boots --no-pager; journalctl -b -p warning --no-pager | tail -n 3; systemd-analyze blame --no-pager | head -n 3; man systemd.service | head -n 3",
      "df -h; du -sh /var/log 2> /dev/null; systemd-cgls --no-pager | head -n 5; timedatectl; crontab -l; apt-cache policy nginx | head -n 3",
    ],
  },
  "net-start": {
    time: NET_START,
    empty: "sync; for g in /sys/fs/cgroup/*/memory.reclaim; do echo 200M > $g; done 2> /dev/null; true",
    programs: `${LS} systemctl journalctl ip ss dig ping curl tcpdump nginx ssh sudo`,
    tidy: "rm -f /home/learner/.lesshst; journalctl --sync; sync",
    history: "history -c; history -r",
    warm: [
      "systemctl status nginx --no-pager | head -n 5; systemctl list-units --no-pager | head -n 3; journalctl -b --no-pager | tail -n 3; man ip | head -n 3",
      "ip -br addr; ip route; ip neigh; ping -c 1 10.20.0.1; ss -tlnp; dig +short www.station.internal; getent hosts desk; curl -s http://127.0.0.1/ | head -n 3; tcpdump --version 2>&1 | head -n 1",
      "ls -l /srv/archive /etc/nginx/sites-enabled /etc/ssh; df -h; cat /etc/fstab; nginx -v; ssh -V; w; last -n 3",
    ],
  },
  "blank-start": {
    time: BLANK_START,
    empty: "sync; echo 3 > /proc/sys/vm/drop_caches",
    // Python is what Ansible needs of it.
    programs: `${LS} systemctl journalctl ip ss ssh sudo python3 apt-get dpkg nft`,
    tidy: "rm -f /home/learner/.bash_history /home/learner/.lesshst; journalctl --rotate -q; sync",
    history: "history -c",
    warm: [
      "ls -la; df -h; ip -br addr; ss -tl; systemctl --failed --no-pager; systemctl list-units --no-pager | head -n 3; apt-cache policy nginx restic | head -n 3; w",
      "python3 -c 'import json, tempfile, zipfile, base64, shutil, subprocess, pwd, grp, apt, apt_pkg, platform, ctypes, selectors, uuid, locale'; getent passwd; lsblk; cat /etc/ssh/sshd_config | head -n 1",
    ],
  },
  "internals-start": {
    time: INTERNALS_START,
    // The kernel's figures for the disks are empty for the first five minutes, and a limit on I/O stops it in that time (F-L107).
    // The clock alone does not help: the machine has to run for this long (awake, in seconds).
    minutes: 7,
    awake: 330,
    empty: "sync; for g in /sys/fs/cgroup/*/memory.reclaim; do echo 200M > $g; done 2> /dev/null; true",
    programs: `${LS} systemctl journalctl ip ss curl nginx sudo strace gcc cc1 as ld gdb perf free vmstat iostat lsof dmesg lsmod modprobe`,
    tidy: "rm -f /home/learner/.bash_history /home/learner/.lesshst; journalctl --sync; sync",
    history: "history -c",
    warm: [
      "systemctl status station-collect --no-pager | head -n 5; journalctl -b --no-pager | tail -n 3; free -m; cat /proc/meminfo | head -n 3; w; man strace | head -n 3",
      "strace -c ls > /dev/null; strace -e openat cat /etc/hostname; ltrace -V 2>/dev/null | head -n 1; ldd /bin/ls; readelf -h /bin/ls | head -n 3; ls -l /proc/self/fd",
      "printf 'int main(void){return 0;}\\n' > /tmp/t.c; gcc -o /tmp/t /tmp/t.c; /tmp/t; rm /tmp/t /tmp/t.c; vmstat 1 1; lsblk; ss -tlnp; curl -s http://127.0.0.1:8080/latest",
    ],
  },
  "desk-start": {
    time: ADMIN_START,
    empty: "sync; echo 3 > /proc/sys/vm/drop_caches",
    programs: "ls cat less man grep sort cp mv rm mkdir chmod nano vim ssh ssh-keygen ssh-keyscan scp ping ip ss dig host curl sudo hostname",
    tidy: "rm -f /home/learner/.bash_history /home/learner/.lesshst /home/learner/.sudo_as_admin_successful; journalctl --rotate -q; sync",
    history: "history -c",
    warm: [
      "cat about-desk.txt; hostname; ip -br addr; ip route; ping -c 1 10.20.0.1; ls -la; man ssh | head -n 3; tree -L 1 /etc/ssh",
      "ssh -V; ssh-keygen -l -f /etc/ssh/ssh_host_ed25519_key.pub; ssh-add -l; ssh -o BatchMode=yes -o ConnectTimeout=1 10.20.0.1; curl --version | head -n 1; openssl version",
      "ss -tl; dig +short gull.station.internal; tcpdump --version 2>&1 | head -n 1; rsync --version | head -n 1; nmap --version | head -n 1; w3m -version",
    ],
  },
};
const { time: HOUR, minutes = 3, awake = 0, empty, programs, tidy, history, warm } = MACHINES[name];

/** The server was started this long before, so its log and `uptime` agree. */
const BOOT = HOUR - minutes * 60_000;

// The emulated hardware clock asks JavaScript for the time, so for this process it is that moment of the lab's day.
const realNow = Date.now;
const shift = BOOT - realNow();
Date.now = () => realNow() + shift;

// v86 makes up the last three bytes of the network card's address, which would then be new in every build. Lessons, films
// and the packet view (src/components/linux/room/frames.ts) name the two computers by these.
const CARD = { gull: [0x6e, 0x7a, 0xd4], desk: [0x39, 0x3a, 0x1d] }[hostOf(name)];
const random = Math.random;
let drawn = 0;
Math.random = () => (CARD[drawn++ % 3] + 0.5) / 255;

const began = performance.now();
const took = () => `${((performance.now() - began) / 1000).toFixed(1)} s`;
const m = await start({ time: BOOT, echo, ...DISKS[name]() });
Math.random = random;
await m.waitFor(new RegExp(`learner@${hostOf(name)}:~\\$ $`), 240_000);
console.log("prompt", took());
await m.ask("systemctl is-system-running --wait; systemctl --failed --no-legend", { ok: false, seconds: 120 }).then((t) => console.log("state:", t.trim()));
const card = (await m.ask("cat /sys/class/net/eth0/address")).trim();
if (card !== ["00", "22", "15", ...CARD.map((n) => n.toString(16).padStart(2, "0"))].join(":")) throw new Error(`The network card has the address ${card}`);
console.log("clock in the machine:", (await m.ask("date -u +%FT%TZ; uptime")).trim().replace("\n", " |"), took());

// The files a new account has never opened are read once here, so the first commands of the course do not wait for the
// network: they are in the machine's memory when it is saved.
await m.ask(empty, { seconds: 60 });
// A line that begins with a space does not go into the learner's history.
await m.type(" ls -la; cat about-*.txt > /dev/null 2>&1; man ls | head -n 1; which man less vim nano grep sort > /dev/null");
await m.ask(
  `for c in ${programs}; do
     p=$(command -v $c) && [ -f "$p" ] && cat "$p" > /dev/null; done
   cat /usr/lib/i386-linux-gnu/libreadline.so.8 /etc/bash.bashrc /usr/share/bash-completion/bash_completion > /dev/null
   sync`,
  { seconds: 60 },
);
if (awake) await m.ask(`while [ $(cut -d. -f1 /proc/uptime) -lt ${awake} ]; do sleep 5; done`, { seconds: awake + 60 });
await m.ask(tidy, { seconds: 60 });

// Set the clock to the hour exactly and give the learner a clean screen.
const now = m.engine.now();
if (now > HOUR) throw new Error(`The machine took too long to get ready: its clock says ${new Date(now).toISOString()}`);
await m.engine.setClock(HOUR);
await m.type(` ${history}; clear`);
await new Promise((ok) => setTimeout(ok, 1500));
const today = hostOf(name) === "gull" && name !== "blank-start" ? "tail -n 2 /var/lib/station/readings/$(date -u +%F).csv; " : "";
console.log("at the start:", (await m.ask(`${today}ls /home/learner; id learner; df -m /; ip -br address`)).trim());

const time = Math.round(m.engine.now());
const state = Buffer.from(await m.vm.save_state());
mkdirSync(join(OUT, "states"), { recursive: true });
writeFileSync(join(OUT, `states/${name}.state`), state);
console.log(`saved ${(state.length / 1e6).toFixed(0)} MB, lab clock ${new Date(time).toISOString()}`, took());
await m.stop();

// Which pieces of the disk the first commands need, so the page can fetch them before they are asked for.
const again = await start({ time, state, ...DISKS[name]() });
await again.engine.setClock(time);
for (const line of warm) await again.type(line, 120_000);
writeFileSync(join(OUT, `states/${name}.json`), `${JSON.stringify({ name, time, warm: [...again.disk.touched] })}\n`);
console.log(`${again.disk.touched.size} pieces of disk to fetch ahead`, took());
await again.stop();
process.exit(0);
