// node --import ./scripts/ts-hooks.mjs scripts/test-linux-processes.mjs
import assert from "node:assert/strict";
import { restore } from "../lab/harness.mjs";
import { changes, processQuery, readProcesses, tree } from "@/components/linux/room/processes";

const old = { pid: 2, parent: 1, start: 20 };
const child = { pid: 3, parent: 2, start: 30 };
const orphan = { ...child, parent: 1 };
const reused = { ...old, start: 40, parent: 3 };
assert.deepEqual(changes([old, child], [orphan, reused]), { appeared: [reused], left: [old], moved: [orphan] });
assert.deepEqual(changes([old], [{ ...old, state: "Z" }]), { appeared: [], left: [], moved: [] });

const guest = await restore();
try {
  const sample = async () => readProcesses(await guest.ask(processQuery));
  const before = await sample();
  assert.ok(before.kernel > 0);
  const { shell } = tree(before.processes, "shell");
  assert.equal(shell.cwd, "/home/learner");
  assert.deepEqual(shell.fds[0], [0, "/dev/ttyS0"]);
  await guest.type(`bash -c 'exec -a "$1" sleep 60' _ $'my )\\ncommand' &`);
  const { processes } = await sample();
  const { appeared } = changes(before.processes, processes);
  const sleep = appeared.find((p) => p.name === "sleep");
  assert.equal(sleep.command, "my )\\ncommand 60");
  assert.equal(sleep.parent, shell.pid);
  assert.equal(sleep.exe, "/usr/bin/sleep");
  assert.ok(processes.every((p) => p.name !== "course-agent" && p.exe !== "/usr/bin/perl" && !p.command.includes("/dev/fd/9")));
  const branch = tree(processes, "shell");
  assert.equal(branch.roots[0].pid, 1);
  assert.deepEqual(branch.children.get(shell.pid), [sleep]);
  assert.deepEqual(tree(processes, shell.pid).roots, [shell]);
  assert.ok(tree(processes, "learner").roots.some((p) => p.pid === shell.pid));
  assert.deepEqual(tree(processes, "command [0-9]+$").roots, [sleep]);
  assert.ok(tree(processes).folded.size);
  console.log("Process identity, reparenting, filters, escaped commands and live descriptors passed.");
} finally {
  await guest.stop();
}
