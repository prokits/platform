#!/usr/bin/env node
/**
 * The fifth of January from nine to two, on the later machine: everything that chapters 8 to 10 have the learner do is
 * done, so that chapters 11 to 16 begin on a server in that state and need not repeat it.
 *
 *   node --import ./scripts/ts-hooks.mjs lab/net/afternoon.mjs [--echo] [--shell='…']
 *
 * It starts from the saved machine `admin-start` and runs the leaves.sh of the lessons, each at an hour when it could have
 * been done. Then the server is shut down, and what was written goes into lab/out/net/root.img and second.img.
 * With --shell it is a trial: nothing is written, and it shows what the command prints at the end.
 * lab/build-snapshot.mjs starts the machine from there.
 */
import { closeSync, constants, copyFileSync, existsSync, ftruncateSync, mkdirSync, openSync, readFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { afterOthers } from "../../src/lib/course/lab-setup.ts";
import { placeLab, runScript } from "../../src/lib/machine/scripts.ts";
import { DISKS, LAB, OUT, SECOND_DISK, restore } from "../harness.mjs";

const flags = Object.fromEntries(process.argv.slice(2).map((a) => a.match(/^--([^=]+)=?(.*)$/s).slice(1)));
const at = (text) => Date.parse(`2027-01-05T${text}Z`);
const iso = (t) => new Date(t).toISOString().slice(11, 19);
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const began = performance.now();
const say = (...text) => console.log(`${((performance.now() - began) / 1000).toFixed(0).padStart(5)} s `, ...text);

/** When each lesson is done. Those that leave nothing are not here. */
const DAY = [
  ["09:21:00", "systemd/writing-a-service"],
  ["09:44:00", "systemd/the-journal"],
  ["10:05:00", "systemd/service-sandboxing"],
  ["10:22:00", "systemd/timers-and-cron"],
  ["10:41:00", "systemd/time-and-ntp"],
  ["11:03:00", "packages/apt"],
  ["11:25:00", "packages/updates"],
  ["11:48:00", "storage/disk-space"],
  ["12:14:00", "storage/filesystems-and-mounts"],
  ["13:02:00", "storage/lvm"],
].filter(([, item]) => {
  const there = existsSync(join(LAB, "../content", item, "lab/leaves.sh"));
  if (!there && !("shell" in flags)) throw new Error(`${item} has no leaves.sh`);
  return there || console.log(`${item} is not written yet`);
});

const { disk, second } = DISKS["admin-start"]();
const m = await restore("admin-start", { disk, second, echo: "echo" in flags });
const now = () => m.engine.now();
const run = (_on, script, options) => m.engine.run(script, options);
const lib = readFileSync(join(LAB, "agent/lib.sh"), "utf8");

/** Move the clock on, and let what is due at that moment happen. */
async function go(time) {
  const t = at(time);
  if (t < now()) throw new Error(`${time} is in the past: it is ${iso(now())}`);
  await m.engine.setClock(t);
  await m.ask("kill -CHLD $(cat /run/crond.pid)");
  await pause(1200);
}

/** Type as the learner does, with the password when sudo asks for it and a yes when apt does. */
async function type(line, seconds = 60) {
  const from = m.screen().length;
  m.engine.send(`${line}\r`);
  for (let done = from; ; ) {
    const seen = await m.waitFor(/(password for learner: |\[Y\/n\] |\n[^\n]*learner@gull:[^\n]*\$ )$/, seconds * 1000, done);
    done += seen.index + seen[0].length;
    if (seen[0].includes("@")) return;
    m.engine.send(seen[0].includes("password") ? "gull-lab\r" : "y\r");
  }
}

const events = [
  ...DAY.map(([time, item]) => ({
    time,
    act: async () => {
      // apt keeps a list of who installed what.
      if (item === "packages/apt") await type("sudo apt install nginx", 300);
      const start = performance.now();
      const { code, text } = await placeLab({ id: "networking/afternoon", lib, setup: afterOthers(join(LAB, "../content"), "networking", `# after: ${item}\n`) }, (on, script, options) => run(on, script, { ...options, seconds: 600 }));
      if (code !== 0) throw new Error(`${item}: exit ${code}\n${text.slice(-2000)}`);
      // Its leaves.sh has no time for the upgrade itself. This has: the server that is saved here is up to date.
      if (item === "packages/updates") {
        const upgrade = await runScript(readFileSync(join(LAB, "../content/packages/updates/lab/reference.sh"), "utf8"), run, 600);
        if (upgrade.code !== 0) throw new Error(`the upgrade: exit ${upgrade.code}\n${upgrade.text.slice(-2000)}`);
      }
      say(iso(now()), item, `${((performance.now() - start) / 1000).toFixed(1)} s`, text.trim().slice(-200));
    },
  })),
  // What a clock that jumps would step over.
  ...["09", "10", "11", "12", "13"].map((hour) => ({ time: `${hour}:17:00.200`, act: () => pause(900) })),
  { time: "10:26:31", act: () => m.ask("systemctl start systemd-tmpfiles-clean.service", { seconds: 60 }) },
].sort((a, b) => at(a.time) - at(b.time));

for (const { time, act } of events) {
  await go(time);
  await act();
}
await go("13:55:20");
if ("shell" in flags) {
  console.log(await m.ask(flags.shell, { ok: false, seconds: 300 }));
  process.exit(0);
}

await m.ask("rm -rf /usr/local/lib/course/items; systemctl is-system-running; systemctl --failed --no-legend; df -h / /srv/archive", { ok: false }).then((t) => say(t.trim()));
// The machine is shut down in order, as for a restart. It stops there.
const { cpu } = m.vm.v86;
const stopped = new Promise((ok) => (cpu.reboot_internal = () => void m.vm.stop().then(ok)));
await m.ask("setsid sh -c 'sleep 1; systemctl reboot' > /dev/null 2>&1 &");
await Promise.race([
  stopped,
  pause(120_000).then(() => {
    throw new Error("The machine did not shut down.");
  }),
]);

mkdirSync(join(OUT, "net"), { recursive: true });
copyFileSync(join(OUT, "admin/root.img"), join(OUT, "net/root.img"), constants.COPYFILE_FICLONE);
for (const [name, from, flag] of [["root", disk, "r+"], ["second", second, "w"]]) {
  const file = openSync(join(OUT, `net/${name}.img`), flag);
  if (name === "second") ftruncateSync(file, SECOND_DISK);
  for (const [page, data] of from.dirty) writeSync(file, data, 0, data.length, page * data.length);
  closeSync(file);
  say(`${name}.img: ${((from.dirty.size * 4096) / 1e6).toFixed(0)} MB written`);
}
process.exit(0);
