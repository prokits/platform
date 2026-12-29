// node --import ./scripts/ts-hooks.mjs scripts/test-linux-systemd.mjs
import assert from "node:assert/strict";
import { restore } from "../lab/harness.mjs";
import { readUnit, stateLabel, unitQuery } from "@/components/linux/room/units";
import { cgroupQuery, groupTree, limit, newLimit, readGroups } from "@/components/linux/room/cgroups";

const guest = await restore();
try {
  const unit = async (name) => readUnit(await guest.ask(unitQuery, { input: name + "\0" }));
  const sample = async (previous) => readGroups(await guest.ask(cgroupQuery), previous);
  const first = await sample();
  assert.ok(groupTree(first, "/", {}).find((row) => row.group.path === "/system.slice" && !row.open));
  assert.ok(groupTree(first, "/", {}).some((row) => row.group.processes.some((p) => p.command === "-bash")));
  assert.equal(first.groups.get("/").files["memory.current"], undefined);
  assert.equal((await unit("example.service")).centre.load, "not-found");
  assert.equal((await unit("*.service")).centre.name, undefined);
  assert.equal((await unit("-.mount")).centre.name, "-.mount");
  await guest.ask(`cat >/etc/systemd/system/example.service <<'EOF'
[Unit]
Description=An example
Wants=cron.service
Requires=ssh.service
After=network.target
[Service]
ExecStart=/usr/bin/sleep 300
[Install]
WantedBy=multi-user.target
EOF
systemctl enable --now example.service`, { seconds: 30 });
  const graph = await unit("example.service");
  assert.equal(stateLabel(graph.centre), "active (running)");
  assert.equal(graph.props.UnitFileState, "enabled");
  assert.equal(graph.edges.find((e) => e.relation === "WantedBy").link, "/etc/systemd/system/multi-user.target.wants/example.service");
  assert.ok(graph.edges.some((e) => e.relation === "After" && e.unit.name === "network.target"));
  assert.ok(!graph.edges.some((e) => e.relation === "Wants" && e.unit.name === "network.target"));
  assert.ok(graph.edges.some((e) => e.relation === "Requires" && !e.automatic && e.unit.name === "ssh.service"));
  assert.ok(graph.edges.some((e) => e.relation === "Wants" && e.unit.name === "cron.service"));
  assert.ok(graph.edges.some((e) => e.automatic && e.unit.name === "sysinit.target"));
  const before = await sample(first);
  const path = "/system.slice/example.service";
  assert.deepEqual(groupTree(before, "example.service", {}).map((r) => r.group.path), ["/", "/system.slice", path]);
  assert.equal(before.groups.get(path).processes[0].pid, Number(graph.props.MainPID));
  assert.equal(limit(before.groups.get(path), "memory.max"), undefined);
  await guest.ask("systemctl set-property --runtime example.service MemoryMax=40M CPUQuota=25%");
  const after = await sample(before);
  const group = after.groups.get(path);
  assert.ok(group.cpu >= 0);
  assert.equal(limit(group, "memory.max"), 40 * 1024 ** 2);
  assert.equal(limit(group, "cpu.max"), 25);
  assert.equal(newLimit(group, before), true);
  assert.equal(newLimit(group, after), false);
  assert.ok(!groupTree(after, "/", {}).some((r) => newLimit(r.group, before)));
  assert.ok(groupTree(after, "/system.slice", {}).some((r) => newLimit(r.group, before)));
  assert.match((await unit("example.service")).props.DropInPaths, /MemoryMax/);
  await guest.ask("systemctl disable --now example.service", { seconds: 30 });
  assert.equal((await unit("example.service")).centre.active, "inactive");
  assert.ok(!(await sample(after)).groups.has(path));
  console.log("Unit dependencies, ordering, links, live group membership, limits and folded branches passed.");
} finally {
  await guest.stop();
}
