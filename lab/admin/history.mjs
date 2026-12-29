#!/usr/bin/env node
/**
 * Three weeks on the later machine, lived through in about half an hour, so that its journal, its files and its readings
 * tell one story. Nothing in the logs is written by hand: cron runs the jobs, the disk fills up, sshd refuses the guesses.
 *
 *   node --import ./scripts/ts-hooks.mjs lab/admin/history.mjs [--echo] [--from=2026-12-25T23:00] [--until=2026-12-27T12:00]
 *
 *   15 December 10:12   a restart after updates
 *   26 December 03:00   the backup no longer fits, and from now on fails every night
 *   27 December         somebody at 10.20.0.66 starts to guess passwords
 *   29 December 08:57   another restart; the learner's first week begins
 *   2 January 17:41     the power fails; the server is back at 18:03
 *   3 January 04:12     one of the guesses is right
 *   5 January 08:55     a restart. lab/build-snapshot.mjs takes over from here
 *
 * It reads and changes lab/out/admin/root.img, from lab/admin/image.sh. With --from or --until it is a trial: nothing is
 * written, and --shell='…' shows what a command prints at the end of it.
 */
import { closeSync, openSync, writeSync } from "node:fs";
import { join } from "node:path";
import { DISKS, OUT, start } from "../harness.mjs";

const flags = Object.fromEntries(process.argv.slice(2).map((a) => a.match(/^--([^=]+)=?(.*)$/s).slice(1)));
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const at = (text) => Date.parse(`${text}Z`);
const iso = (t) => new Date(t).toISOString().slice(0, 19);
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const UNTIL = flags.until ? at(flags.until) : Infinity;
/** From this day the stored readings are written as time passes. Before it they are already on the disk. */
const LIVE = at("2026-12-29T00:00:00");
const FULL = at("2026-12-25T12:00:00");
const PROMPT = /learner@gull:~\$ $/;

const began = performance.now();
const say = (...text) => console.log(`${((performance.now() - began) / 1000).toFixed(0).padStart(5)} s `, ...text);

const BOOT = at(flags.from ?? "2026-12-15T10:12:00");
const realNow = Date.now;
const shift = BOOT - realNow();
Date.now = () => realNow() + shift;

const image = join(OUT, "admin/root.img");
const { disk, second } = DISKS["admin-start"]();
const m = await start({ time: BOOT, disk, second, echo: "echo" in flags });
const now = () => m.engine.now();

// What the machine does when it is started again: at the hour the story says, or never.
let next = null;
let halted = null;
const { cpu } = m.vm.v86;
const reset = cpu.reboot_internal;
cpu.reboot_internal = () => {
  if (halted) return void m.vm.stop().then(halted);
  m.engine.tick(next);
  m.engine.setHardwareClock(next);
  reset.call(cpu);
};

async function ready(from = 0) {
  await m.waitFor(PROMPT, 240_000, from);
  await m.ask("systemctl is-system-running --wait", { ok: false, seconds: 120 });
  say(`up at ${iso(now())}:`, (await m.ask("systemctl is-system-running; systemctl --failed --no-legend", { ok: false })).trim().replaceAll("\n", " "));
}

/** Move the clock on. cron sleeps through a change of the clock, and wakes up to look at it when a child has ended. */
async function go(t, { fill = t >= LIVE } = {}) {
  if (t < now() - 500) throw new Error(`${iso(t)} is in the past: it is ${iso(now())}`);
  if (fill) await m.engine.setClock(t);
  else {
    await m.ask(`date -u -s @${(t / 1000).toFixed(3)} > /dev/null`);
    m.engine.tick(t);
  }
  if (t > FULL) await full();
  await m.ask("kill -CHLD $(cat /run/crond.pid)");
}

/**
 * Keep the disk as full as the story needs it: too full for the backup's temporary file by about 2.5 MB, which leaves
 * everybody else about 9 MB. The forgotten test file gives way, because the journal grows by 8 MB at a time. What a try of
 * the backup has left behind counts as free, because the next try starts by emptying that file. The clusters that ext4 keeps
 * for itself (16 MB) do not: not even root can fill them, and `df` does not count them as available either.
 * `room` is for something that must not fail even if the journal grows in the middle of it, in kB.
 */
async function full(room = 0) {
  await m.ask(`f=/var/tmp/disktest; tmp=$(stat -c %b /var/tmp/station-backup.tar 2> /dev/null); free=$((($(stat -f -c '%f * %S' /) + \${tmp:-0} * 512) / 1024 - $(cat /sys/fs/ext4/sda/reserved_clusters) * 4)); backup=$(($(du -cb /var/lib/station /etc/station | tail -n 1 | cut -f 1) / 1024))
over=$((free - backup + 2600 - ${room})); size=$(($(stat -c %s $f) / 1024 + over)); [ \${over#-} -lt 600 ] && exit 0
if [ $over -gt 0 ]; then fallocate -l $((size / 4 * 4))K $f; else truncate -s $((size / 4 * 4))K $f; fi; touch -d '2025-03-14 17:02:00 UTC' $f; sync`);
  if (flags.from) say(iso(now()), (await m.ask("df -k --output=avail / | tail -n 1; stat -f -c %f /; stat -c '%n %b' /var/tmp/*; du -k /var/log/journal | tail -n 1; du -cb /var/lib/station /etc/station | tail -n 1; ls -l /var/backups/station | tail -n 2")).trim().replaceAll("\n", " | "));
}

const waits = (test, seconds, what) =>
  m.ask(`for i in $(seq ${seconds * 4}); do ${test} && exit 0; sleep 0.25; done; exit 1`, { seconds: seconds + 10 }).catch((error) => {
    throw new Error(`${iso(now())}: ${what}: ${error.message}`);
  });

async function backup(day) {
  if (at(`${day}T00:00:00`) > FULL) {
    for (let i = 1; i < 5; i++) {
      await waits("[ -e /run/backup-waits ]", 120, `try ${i} of the backup did not fail`);
      await go(now() + 5 * MINUTE, { fill: false });
      await pause(1200);
      await m.ask("rm /run/backup-waits");
    }
  }
  await waits("! pgrep -f /usr/local/sbin/station-backup > /dev/null", 120, "the backup did not end");
  // A row stored after the disk had room again is where the gap in the readings ends.
  const end = Math.floor(now() / 1000);
  if (now() > LIVE) await waits(`[ "$(date -u -d "$(tail -n 1 /var/lib/station/readings/${day}.csv | cut -c 1-20)" +%s)" -ge ${end} ]`, 30, "the collector stores nothing");
  say(day, (await m.ask(`journalctl -t station-backup -o cat --no-pager --since "${day} 02:59" | tail -n 1; df -m --output=avail / | tail -n 1`)).trim().replace("\n", ", free MB:"));
}

/** Guess passwords from another address: one connection for each user, all of its guesses in it. */
async function guess(tries, command = "true") {
  await m.ask(`mkdir -p /root/guess; cd /root/guess; ip addr add 10.20.0.66/32 dev lo 2> /dev/null
printf '#!/bin/sh\\nsed -n 1p /root/guess/list; sed -i 1d /root/guess/list\\n' > ask; chmod 700 ask; [ -e key ] || ssh-keygen -q -t ed25519 -N '' -C root@localhost -f key`);
  const key = (await m.ask("cat /root/guess/key.pub")).trim();
  for (const [user, ...words] of tries) {
    const auth = words.length ? `-o PubkeyAuthentication=no -o PreferredAuthentications=password -o NumberOfPasswordPrompts=${words.length}` : "-i /root/guess/key -o PreferredAuthentications=publickey";
    const said = await m.ask(
      `cat > /root/guess/list; SSH_ASKPASS=/root/guess/ask SSH_ASKPASS_REQUIRE=force setsid -w ssh -F /dev/null -b 10.20.0.66 -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null ${auth} ${user}@10.20.0.2 '${command.replaceAll("KEY", key).replaceAll("'", `'\\''`)}' < /dev/null`,
      { input: `${words.join("\n")}\n`, ok: false, seconds: 60 },
    );
    if (flags.from) console.log(said);
  }
}

/** Type as the learner does, with the password when sudo asks for it. */
async function type(line) {
  const from = m.screen().length;
  m.engine.send(`${line}\r`);
  const end = /(password for learner: |\n[^\n]*learner@gull:[^\n]*\$ )$/;
  const [seen] = await m.waitFor(end, 30_000, from);
  if (seen.includes("password")) {
    m.engine.send("gull-lab\r");
    await m.waitFor(/\n[^\n]*learner@gull:[^\n]*\$ $/, 30_000, from);
  }
}

// --- The story ----------------------------------------------------------------------------------------------------------

/** A small repeatable generator, so that a second build tells the same story. */
let seed = 20261227;
const random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
const pick = (list) => list[Math.floor(random() * list.length)];
const USERS = ["root", "root", "root", "admin", "admin", "ubuntu", "test", "oracle", "postgres", "user", "debian", "git", "pat"];
const WORDS = ["123456", "password", "admin", "root", "12345678", "qwerty", "1234", "letmein", "changeme", "test123", "P@ssw0rd", "raspberry"];

const events = [];
const when = (t, act) => events.push({ t: typeof t === "string" ? at(t) : t, act });
const FIRST = at("2026-12-15T00:00:00");
const LAST = at("2027-01-05T08:54:00");
for (let day = FIRST; day < LAST; day += DAY) {
  const name = iso(day).slice(0, 10);
  for (let hour = 0; hour < 24; hour++) when(day + hour * HOUR + 17 * MINUTE + 200, () => pause(900));
  when(day + 5 * MINUTE + 200, () => pause(1800));
  when(day + 3 * HOUR + 200, () => backup(name));
  when(day + 6 * HOUR + 25 * MINUTE + 200, () => pause(1800));
  // Its timer counts from the start of the machine in real seconds, which this machine does not live through.
  when(day + 10 * HOUR + 26 * MINUTE + 31_000, () => m.ask("systemctl start systemd-tmpfiles-clean.service", { seconds: 60 }));
}
for (let day = at("2026-12-27T00:00:00"); day < LAST; day += DAY) {
  for (let n = 3 + Math.floor(random() * 2); n > 0; n--) {
    const t = day + (4 + random() * 19.8) * HOUR;
    // Not within two minutes of anything that has a time of its own.
    if (events.some((e) => Math.abs(e.t - t) < 2 * MINUTE)) continue;
    const users = Array.from({ length: 1 + Math.floor(random() * 3) }, () => [pick(USERS), ...Array.from({ length: 1 + Math.floor(random() * 3) }, () => pick(WORDS))]);
    when(t, () => guess(users));
  }
}
when("2027-01-03T04:12:37", async () => {
  await full(10_000);
  await guess([["pat", "pat", "pat123", "sunshine1"]], "id; uname -a; mkdir -p ~/.ssh; echo KEY >> ~/.ssh/authorized_keys; chmod 700 ~/.ssh; chmod 600 ~/.ssh/authorized_keys");
  say("a guess was right:", (await m.ask("journalctl -u ssh -o cat --no-pager | grep Accepted; ls -l /home/pat/.ssh/authorized_keys", { ok: !flags.from })).trim());
});
when("2027-01-04T04:09:51", () => guess([["pat"]], "id; w; cat /etc/passwd"));

// What the learner did in the first level, on the day it was done.
when("2026-12-29T10:05:12", () => type("sudo groupadd devs"));
when("2026-12-29T10:05:40", () => type("sudo useradd -m -s /bin/bash -G devs amara"));
when("2026-12-29T10:06:05", () => type("sudo useradd -m -s /bin/bash -G devs tomas"));
when("2026-12-29T10:31:20", () => type("sudo install -d -g devs -m 3775 /srv/team"));
when("2026-12-29T14:22:48", () => type("sudo sed -i 's/^units = .*/units = metric/' /etc/station/station.conf"));
when("2026-12-29T14:23:10", () => type("sudo pkill -HUP station-api"));
events.sort((a, b) => a.t - b.t);

async function live(end) {
  for (const { t, act } of events) {
    if (t < now() + 1000 || t >= Math.min(end, UNTIL)) continue;
    await go(t);
    await act();
  }
}

/** An orderly restart, or the power going off, and the machine up again at `up`. */
async function restart(down, up, { orderly = true } = {}) {
  await go(at(down));
  await pause(500);
  const from = m.screen().length;
  next = at(up);
  if (orderly) await m.ask("setsid sh -c 'sleep 1; systemctl reboot' > /dev/null 2>&1 &");
  else {
    // The clock runs a thousand times too fast for the kernel to have written everything by itself.
    await m.ask("sync");
    cpu.reboot_internal();
  }
  await ready(from);
}

await ready();
await live(BOOT < at("2026-12-29T08:55:00") ? at("2026-12-29T08:55:00") : LAST);
if (UNTIL === Infinity) {
  await restart("2026-12-29T08:55:48", "2026-12-29T08:57:02");
  await live(at("2027-01-02T17:41:00"));
  await restart("2027-01-02T17:41:22", "2027-01-02T18:03:09", { orderly: false });
  await live(LAST);
}

say("the end:", iso(now()));
if (flags.shell) console.log(await m.ask(flags.shell, { ok: false, seconds: 900 }));
if (flags.from || UNTIL !== Infinity) process.exit(0);

// Everything that was only for the build goes, and the machine is shut down as it is restarted.
await go(at("2027-01-05T08:55:36"));
await m.ask(`rm -rf /root/guess /etc/systemd/system/cron.service.d /etc/ssh/sshd_config.d/build.conf /etc/systemd/journald.conf.d /usr/local/lib/course/{past-cron,station-backup}
ip addr del 10.20.0.66/32 dev lo`);
const stopped = new Promise((ok) => (halted = ok));
await m.ask("setsid sh -c 'sleep 1; systemctl reboot' > /dev/null 2>&1 &");
await Promise.race([
  stopped,
  pause(120_000).then(() => {
    throw new Error("The machine did not shut down.");
  }),
]);

const file = openSync(image, "r+");
for (const [page, data] of disk.dirty) writeSync(file, data, 0, data.length, page * data.length);
closeSync(file);
say(`wrote ${((disk.dirty.size * 4096) / 1e6).toFixed(0)} MB into ${image}`);
process.exit(0);
