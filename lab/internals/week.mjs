#!/usr/bin/env node
/**
 * gull from the morning of 6 January 2027 until the morning of the 12th, for the last level (chapters 17 to 23): the project of
 * lesson 16.4 is done with its own scripts, and then six days pass, with their backups, archives and readings.
 *
 *   node --import ./scripts/ts-hooks.mjs lab/internals/week.mjs [--echo] [--until=2027-01-07T04:00] [--shell='…'] [--roles=FILE.tar.gz]
 *
 * It reads and changes lab/out/internals/root.img, from lab/internals/image.sh. desk is on as well, because Ansible runs there and the
 * backups go there, but nothing of desk is kept. With --until or --shell it is a trial: nothing is written, and --shell shows what a
 * command prints at the end. --roles puts a directory `station` on desk before the lesson is set up.
 */
import { closeSync, openSync, readFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { emptyDisk } from "../../src/lib/machine/disk.ts";
import { LabNetwork } from "../../src/lib/machine/network.ts";
import { placeLab, runScript } from "../../src/lib/machine/scripts.ts";
import { OUT, SECOND_DISK, imageDisk, labFiles, restore, start } from "../harness.mjs";

const flags = Object.fromEntries(process.argv.slice(2).map((a) => a.match(/^--([^=]+)=?(.*)$/s).slice(1)));
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const at = (text) => Date.parse(`${text}Z`);
const iso = (t) => new Date(t).toISOString().slice(0, 19);
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const BOOT = at("2027-01-06T08:57:00");
const LAST = at("2027-01-12T08:50:00");
const UNTIL = flags.until ? at(flags.until) : Infinity;
const trial = "until" in flags || "shell" in flags;
const PROJECT = "config-management/rebuild";

const began = performance.now();
const say = (...text) => console.log(`${((performance.now() - began) / 1000).toFixed(0).padStart(5)} s `, ...text);

const image = join(OUT, "internals/root.img");
const disk = imageDisk(image);
// The clock of the emulated hardware asks JavaScript for the time.
const realNow = Date.now;
const shift = BOOT - realNow();
Date.now = () => realNow() + shift;
let gull = null;
const network = new LabNetwork({ now: () => gull?.engine.now() ?? 0 });
gull = await start({ time: BOOT, disk, second: emptyDisk(SECOND_DISK), name: "internals-start", network, echo: "echo" in flags });
await gull.waitFor(/learner@gull:~\$ $/, 240_000);
await gull.ask("systemctl is-system-running --wait", { ok: false, seconds: 120 });
const desk = await restore("desk-start", { network });
await desk.engine.setClock(gull.engine.now());
const machines = { gull, desk };
const now = () => gull.engine.now();
say("both are up at", iso(now()));

/** Move both clocks on. cron sleeps through a change of the clock, and wakes up to look at it when a child has ended. */
async function go(t) {
  if (t < now() - 500) throw new Error(`${iso(t)} is in the past: it is ${iso(now())}`);
  await gull.engine.setClock(t);
  await desk.engine.setClock(t);
  await gull.ask("kill -CHLD $(cat /run/crond.pid)");
}
const waits = (test, seconds, what) =>
  gull.ask(`for i in $(seq ${seconds}); do ${test} && exit 0; sleep 1; done; exit 1`, { seconds: seconds + 10 }).catch((error) => {
    throw new Error(`${iso(now())}: ${what}: ${error.message}`);
  });

// --- The project ----------------------------------------------------------------------------------------------------------
await go(at("2027-01-06T09:00:00"));
if (flags.roles) await desk.engine.run("base64 -d | tar -xz -C /home/learner; chown -R learner: /home/learner/station", { input: readFileSync(flags.roles).toString("base64") });
const files = labFiles(PROJECT);
const run = (on, script, options) => machines[on].engine.run(script, options);
const placed = await placeLab(files, run);
if (placed.code !== 0) throw new Error(`setup: exit ${placed.code}\n${placed.text.slice(-1500)}`);
say("the lesson is set up");
const done = await runScript(files.reference, run);
if (done.code !== 0) throw new Error(`reference: exit ${done.code}\n${done.text.slice(-3000)}`);
say("the project is done at", iso(now()), done.text.replace(/\u0001V.*\n/g, "").trim());
// What only the project needs: its backups of the old gull, and the rule that lets Ansible use sudo without a password.
await gull.ask("rm -rf /var/lib/course/rebuild /usr/local/lib/course/items /etc/sudoers.d/ansible /run/restored*");
// GRUB's configuration names the disk under /, so it is written here and not in the container.
await gull.ask("update-grub > /run/update-grub.txt 2>&1 || { cat /run/update-grub.txt; exit 1; }", { seconds: 120 });
say((await gull.ask("grep -c ^menuentry /boot/grub/grub.cfg; systemctl --failed --no-legend; df -h / | tail -n 1", { ok: false })).trim().replaceAll("\n", " | "));

// --- Six days ---------------------------------------------------------------------------------------------------------------
const events = [];
const when = (t, act) => events.push({ t: typeof t === "string" ? at(t) : t, act });
for (let day = at("2027-01-06T00:00:00"); day < LAST; day += DAY) {
  const name = iso(day).slice(0, 10);
  for (let hour = 0; hour < 24; hour++) when(day + hour * HOUR + 17 * MINUTE + 200, () => pause(900));
  when(day + 5 * MINUTE + 200, () => waits("[[ $(systemctl is-active station-archive.service) != activating ]]", 60, "the archive"));
  when(day + 3 * HOUR + 30 * MINUTE + 200, async () => {
    // A timer may be up to a minute late (AccuracySec). So first wait until the backup of this night has begun.
    await waits(`[[ $(date -d "$(systemctl show -p ExecMainStartTimestamp --value station-backup)" +%s) -ge $(date -d "${name} 03:30" +%s) ]]`, 90, "the start of the backup");
    await waits("[[ $(systemctl is-active station-backup.service) != activating ]]", 280, "the backup");
    say(name, (await gull.ask(`journalctl -u station-backup --since "${name} 03:29" -o cat --no-pager | grep -E '^(processed|snapshot|Finished|Failed)' ; systemctl --failed --no-legend`, { ok: false })).trim().replaceAll("\n", " | "));
  });
  when(day + 6 * HOUR + 25 * MINUTE + 200, () => pause(1800));
  when(day + 10 * HOUR + 26 * MINUTE + 31_000, () => gull.ask("systemctl start systemd-tmpfiles-clean.service", { seconds: 60 }));
}
events.sort((a, b) => a.t - b.t);
for (const { t, act } of events) {
  if (t < now() + 1000 || t >= Math.min(LAST, UNTIL)) continue;
  await go(t);
  await act();
}
if (UNTIL === Infinity) await go(LAST);
say("the end:", iso(now()));
if ("shell" in flags) console.log(await gull.ask(flags.shell, { ok: false, seconds: 900 }));
if (trial) process.exit(0);

// The machine is shut down in order, as for a restart. It stops there.
const { cpu } = gull.vm.v86;
const stopped = new Promise((ok) => (cpu.reboot_internal = () => void gull.vm.stop().then(ok)));
await gull.ask("rm -f /home/learner/.bash_history; setsid sh -c 'sleep 1; systemctl reboot' > /dev/null 2>&1 &");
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
