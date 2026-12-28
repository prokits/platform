// node --import ./scripts/ts-hooks.mjs scripts/test-linux-room.mjs
import assert from "node:assert/strict";
import { initial, press } from "@/components/linux/room/keypress";

const type = (reader, ...keys) => keys.reduce((s, k) => press(s, k).at(-1), initial(reader));
const hi = type("cat", "h", "u", "Backspace", "i");
assert.equal(hi.buffer, "hi");
assert.equal(hi.read, "Waiting");
assert.deepEqual(
  press(hi, "Enter").map((f) => f.hex),
  ["0x0d", "0x0a", "0x0a", "0x0a", "0x0a"],
);
assert.ok(press(hi, "Enter").at(-1).screen.endsWith("hi\nhi\n"));
assert.equal(press(hi, "Ctrl+D").at(-1).read, "hi");
assert.equal(type("cat", "Ctrl+D").ended, true);
for (const reader of ["cat", "bash"]) {
  const stop = type(reader, "h", "Ctrl+C");
  assert.equal(stop.buffer, "");
  assert.equal(stop.read, "SIGINT");
  assert.equal(stop.ended, reader === "cat");
}
const bash = type("bash", "u", "p", "t", "Tab");
assert.equal(bash.buffer, "uptime ");
assert.deepEqual(
  press(bash, "Up")
    .filter((f) => f.stop === "process")
    .map((f) => f.hex),
  ["0x1b", "0x5b", "0x41"],
);
assert.equal(type("bash", "h", "i", "Enter", "Up").buffer, "hi");
assert.equal(type("bash", "Up").buffer, "uptime");
assert.equal(type("bash", "h", "o", "Tab").buffer, "host");

const { splitPipeline, replay } = await import("@/components/linux/room/pipeline");
const { recording } = await import("@/components/linux/room/recording");
assert.deepEqual(splitPipeline("grep 'x|y' file | wc -l"), ["grep 'x|y' file", "wc -l"]);
assert.throws(() => splitPipeline("a|b|c|d|e|f|g"), /six commands/);
const result = replay(recording, recording.events.length);
assert.equal(result.output, 63);
assert.equal(result.blocks[1].lines, 195);
assert.ok(result.blocks[0].signal && result.blocks[1].signal);
assert.equal(result.blocks[2].status, "Ended with status 0");
