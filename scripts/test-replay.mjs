/**
 * Tests for what sits under FlightRecorder, ClipQuiz, ExplainMoment and replay links, without a browser:
 * src/lib/python/replay.ts (the link) and src/components/codelab/playback.ts (the player and the widgets' rules).
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-replay.mjs
 *
 * What the widgets do on a page is tested in scripts/test-codelab.mjs (--only=recorder, --only=clip, --only=explain).
 */
import test from "node:test";
import assert from "node:assert/strict";

const { REPLAY_LIMIT, SIM_VERSION, clipWorld, packReplay, readReplayLink, replayLink, replayWorld, unpackReplay } = await import("@/lib/python/replay");
const { SceneError, resolveScene, resolveWorlds, roverParams } = await import("@/lib/python/scenes");
const { Recording } = await import("@/lib/python/recording");
const { CAUSE_LEAD, PICK_REVEAL_AFTER, Player, STEP, causeStretch, countWords, explanationCopy, explanationReady, judgePick, momentText, numberMarks, readExplanation, rightOption } = await import(
  "@/components/codelab/playback"
);

const PROGRAM = "while robot.range() > 0.3:\n    robot.wheels(0.5, 0.5)\n    sleep(0.05)\nrobot.stop()\n";
const spec = (more = {}) => ({ sim: SIM_VERSION, kind: "rover", code: PROGRAM, scene: "wall-corridor", ...more });

/** A finished rover recording `seconds` long, standing still. */
function recordingOf(seconds) {
  const take = new Recording();
  const stride = 9;
  const count = Math.round(seconds * 100) + 1;
  take.start({ kind: "rover", stride, lineSensors: 0 });
  take.append({ world: 0, count, frames: new Float32Array(count * stride), events: [], plots: [], time: seconds });
  take.finish({ status: "ok", checks: [], programTime: seconds });
  return take;
}

/* ---- the link ---- */

test("a run survives being packed into a link and read back", async () => {
  const full = spec({
    variant: { label: "Wall at 1.0 m", scene: "wall-corridor-near", seed: 12, payload: true },
    noise: { range: 0.005 },
    seed: 12,
    maxTime: 20,
    pen: true,
    show: { range: true },
    toolbox: [{ name: "forward", lesson: "3.4", source: "def forward(metres):\n    robot.wheels(0.5, 0.5)\n" }],
    lab: "first-loop-stop",
    t: 2.35,
  });
  const packed = await packReplay(full);
  assert.match(packed, /^[zj][A-Za-z0-9_-]+$/, "only characters that are safe in an address");
  assert.deepEqual(await unpackReplay(packed), full);
  // Text that is not ASCII comes back as it went in.
  const odd = spec({ code: 'print("π ≈ 3.14 – 90°")\n' });
  assert.deepEqual(await unpackReplay(await packReplay(odd)), odd);
});

test("a link is the replay page's address, and the run can be read out of it however it arrives", async () => {
  const link = await replayLink("http://localhost:3210/learn/driving/arcs?step=3#lab=x", spec());
  assert.ok(link.startsWith("http://localhost:3210/replay#run="), link);
  const packed = link.slice(link.indexOf("=") + 1);
  assert.equal(readReplayLink(link), packed, "the whole address");
  assert.equal(readReplayLink(`#run=${packed}`), packed, "the fragment");
  assert.equal(readReplayLink(`/replay#run=${packed}`), packed, "a path");
  assert.equal(readReplayLink(`  ${packed}\n`), packed, "the bare text");
  assert.equal(readReplayLink("http://localhost:3210/learn/x#lab=a&code=abc"), null, "a Send-me-a-link address is not a replay");
  assert.equal(readReplayLink(""), null);
  assert.equal(readReplayLink("#run="), null);
});

test("a link that was cut short, or is something else, reads as nothing", async () => {
  const packed = await packReplay(spec());
  assert.equal(await unpackReplay(packed.slice(0, Math.floor(packed.length / 2))), null, "half a link");
  assert.equal(await unpackReplay("zNOTAREALLINK"), null);
  assert.equal(await unpackReplay("j" + Buffer.from(JSON.stringify({ code: 3 })).toString("base64url")), null, "JSON that is not a run");
  assert.equal(await unpackReplay("x" + packed.slice(1)), null, "an unknown packing");
  // The plain form, for a browser that cannot compress, still reads.
  const plain = "j" + Buffer.from(JSON.stringify(spec())).toString("base64url");
  assert.deepEqual(await unpackReplay(plain), spec());
});

test("a program too long for an address gets no link", async () => {
  // Text that does not compress: every line different.
  let code = "";
  for (let i = 0; i < 900; i++) code += `x${i} = ${Math.sin(i).toString(36)}${Math.cos(i).toString(36)}\n`;
  assert.equal(await replayLink("http://localhost:3210/", spec({ code })), null);
  assert.ok((await packReplay(spec())).length < REPLAY_LIMIT / 10, "a short program makes a short link");
});

test("a replay runs in the world the lab made it in", () => {
  const plain = replayWorld(spec());
  assert.deepEqual(plain.scene, resolveScene("rover", "wall-corridor"));
  assert.equal(plain.seed, undefined, "no seed named: the simulator's own");

  const variant = { label: "Wall at 1.0 m", scene: "wall-corridor-near", seed: 12, payload: true, noise: { wheelSlip: 0.02 } };
  const made = replayWorld(spec({ variant, noise: { range: 0.005 }, pen: true, show: { range: false } }));
  const lab = resolveWorlds("rover", resolveScene("rover", "wall-corridor"), [variant], { range: 0.005 })[0];
  assert.deepEqual(made.noise, lab.noise);
  assert.equal(made.seed, 12);
  assert.equal(made.scene.payload, true);
  assert.equal(made.scene.pen, true);
  assert.deepEqual(made.scene.show, { range: false });
  assert.deepEqual(made.scene.world, lab.scene.world);
  // The seed in the link wins over the variant's, and a variant known only by its call still gets a name.
  assert.equal(replayWorld(spec({ variant, seed: 3 })).seed, 3);
  assert.equal(replayWorld(spec({ variant: { call: "turn(90)" } })).call, "turn(90)");
  assert.throws(() => replayWorld(spec({ scene: "a-room-that-was-renamed" })), SceneError);
  assert.equal(replayWorld({ sim: SIM_VERSION, kind: "motor", code: "motor.set(3)\n" }).scene.kind, "motor");
});

test("a clip's world carries its package, its rover and its seed", () => {
  const world = clipWorld({ scene: "pad-strip", code: "", duration: 3, payload: true, rover: { maxWheelSpeed: 0.4 }, noise: { wheelBias: 0.01 }, seed: 5 });
  assert.equal(world.label, "", "one world, with no chip to name");
  assert.equal(world.seed, 5);
  assert.deepEqual(world.noise, { wheelBias: 0.01 });
  assert.equal(roverParams(world.scene).maxWheelSpeed, 0.4);
  assert.equal(world.scene.payload, true);
  assert.equal(clipWorld({ scene: "pad-strip", code: "", duration: 3 }).scene.payload ?? false, false);
  assert.throws(() => clipWorld({ scene: "position-step", code: "", duration: 3 }), SceneError, "a clip is a rover's run");
});

/* ---- the player ---- */

test("the player plays to the end once, then starts again from the beginning", () => {
  const player = new Player();
  let changes = 0;
  player.subscribe(() => (changes += 1));
  player.togglePlay();
  assert.equal(player.playing, false, "nothing to play yet");
  player.load(recordingOf(2));
  assert.deepEqual([player.t, player.duration, player.complete, player.usable, player.plays], [0, 2, true, true, 0]);
  player.play();
  for (let i = 0; i < 30; i++) player.advance(0.05);
  assert.ok(Math.abs(player.t - 1.5) < 1e-9 && player.playing);
  for (let i = 0; i < 30; i++) player.advance(0.05);
  assert.deepEqual([player.t, player.playing, player.plays, player.atEnd], [2, false, 1, true]);
  const settled = changes;
  player.advance(0.05);
  assert.equal(changes, settled, "a paused player tells nobody anything");
  player.togglePlay();
  assert.deepEqual([player.t, player.playing], [0, true], "Replay starts from the beginning");
  player.togglePlay();
  assert.equal(player.playing, false);
});

test("scrubbing pauses and stays inside the run; a step lands on a whole step", () => {
  const player = new Player();
  player.load(recordingOf(2));
  player.play();
  player.seek(5);
  assert.deepEqual([player.t, player.playing], [2, false]);
  player.seek(-1);
  assert.equal(player.t, 0);
  player.step(-1);
  assert.equal(player.t, 0, "no step before the start");
  player.step(1);
  player.step(1);
  assert.equal(player.t, 2 * STEP);
  player.seek(1.02);
  player.step(1);
  assert.equal(player.t, 1.05, "from between two steps, forward goes to the next one");
  player.seek(1.02);
  player.step(-1);
  assert.equal(player.t, 1);
  player.seek(1.97);
  player.step(1);
  player.step(1);
  assert.equal(player.t, 2, "no step past the end");
  // Many steps do not drift.
  player.seek(0);
  for (let i = 0; i < 37; i++) player.step(1);
  assert.equal(player.t, 1.85);
});

test("playTo plays a stretch and pauses at its end, without counting as a full watch", () => {
  const player = new Player();
  player.load(recordingOf(3));
  player.playTo(1, 2);
  assert.deepEqual([player.t, player.playing], [1, true]);
  for (let i = 0; i < 100 && player.playing; i++) player.advance(0.05);
  assert.deepEqual([player.t, player.playing, player.plays], [2, false, 0]);
  // After the stretch, Play carries on to the real end.
  player.play();
  for (let i = 0; i < 100 && player.playing; i++) player.advance(0.05);
  assert.deepEqual([player.t, player.plays], [3, 1]);
  // Asked for less motion: straight to the moment.
  player.playTo(1, 2, true);
  assert.deepEqual([player.t, player.playing], [2, false]);
  // A stretch that runs off the ends is cut to the run.
  player.playTo(-4, 9);
  assert.equal(player.t, 0);
  for (let i = 0; i < 100 && player.playing; i++) player.advance(0.05);
  assert.equal(player.t, 3);
  // Scrubbing in the middle of a stretch forgets where it was going to stop.
  player.playTo(0, 1);
  player.seek(0.5);
  player.play();
  for (let i = 0; i < 100 && player.playing; i++) player.advance(0.05);
  assert.equal(player.t, 3);
});

test("loading another recording starts over; loading the same one changes nothing", () => {
  const player = new Player();
  const first = recordingOf(2);
  player.load(first);
  player.finish();
  assert.deepEqual([player.t, player.plays], [2, 1], "finish() shows the run over, for reduced motion");
  player.load(first);
  assert.deepEqual([player.t, player.plays], [2, 1]);
  player.load(recordingOf(4), 1.5);
  assert.deepEqual([player.t, player.plays, player.duration], [1.5, 0, 4], "a replay link can open at a moment");
  player.load(null);
  assert.deepEqual([player.t, player.usable], [0, false]);
});

/* ---- the widgets' rules ---- */

test("a picked moment counts inside the window, edges included, and the window is shown after two misses", () => {
  const window = [2.1, 2.6];
  assert.deepEqual(judgePick(2.3, window, 0), { inside: true, misses: 0, reveal: false });
  assert.equal(judgePick(2.1, window, 0).inside, true);
  assert.equal(judgePick(2.6, window, 0).inside, true);
  assert.equal(judgePick(2.604, window, 0).inside, true, "reads 2.60 on the clock");
  assert.equal(judgePick(2.61, window, 0).inside, false);
  assert.deepEqual(judgePick(1, window, 0), { inside: false, misses: 1, reveal: false });
  assert.deepEqual(judgePick(1, window, PICK_REVEAL_AFTER - 1), { inside: false, misses: PICK_REVEAL_AFTER, reveal: true });
  assert.deepEqual(judgePick(2.3, window, 5), { inside: true, misses: 5, reveal: false }, "a hit after misses adds none");
  assert.equal(judgePick(2.3, [2.6, 2.1], 0).inside, true, "a window written backwards still works");
});

test("marks are numbered in time order and kept inside the run", () => {
  const marks = numberMarks([{ t: 3, label: "late" }, { t: 0.5, label: "early", x: 1, y: 2 }, { t: 99, label: "past the end" }, { t: NaN, label: "broken" }], 4);
  assert.deepEqual(marks.map((mark) => [mark.n, mark.t, mark.label]), [[1, 0.5, "early"], [2, 3, "late"], [3, 4, "past the end"]]);
  assert.deepEqual([marks[0].x, marks[0].y], [1, 2]);
  assert.deepEqual(numberMarks(undefined, 4), []);
  assert.equal(numberMarks([{ t: 3, label: "kept as written until the run is known" }], 0)[0].t, 3);
});

test("an explanation is ready with a moment and enough words, and copies with its link", () => {
  assert.equal(countWords("  The wheels   were\nstill on. "), 5);
  assert.equal(countWords(""), 0);
  const moment = { t: 2.35 };
  assert.equal(explanationReady(null, "one two three", 3), false, "words without a moment");
  assert.equal(explanationReady(moment, "one two", 3), false);
  assert.equal(explanationReady(moment, "one two three", 3), true);
  assert.equal(explanationReady(moment, "", 0), false, "an empty answer is never ready");
  assert.equal(momentText(moment), "2.35 s");
  assert.equal(momentText({ t: 2, label: "Wall at 1.0 m", seed: 12 }), "2.00 s in Wall at 1.0 m, seed 12");
  assert.equal(explanationCopy({ moment, text: " It stopped. ", link: "http://x/replay#run=zAB" }), "Moment: 2.35 s\n\nIt stopped.\n\nReplay: http://x/replay#run=zAB");
  assert.equal(explanationCopy({ moment, text: "It stopped." }), "Moment: 2.35 s\n\nIt stopped.");
});

test("a saved explanation reads back, and anything else reads as nothing", () => {
  const saved = { moment: { t: 2.35, seed: 12, label: "Room 3" }, text: "It stopped.", link: "http://x/replay#run=zAB" };
  assert.deepEqual(readExplanation(JSON.stringify(saved)), saved);
  assert.deepEqual(readExplanation(JSON.stringify({ moment: { t: 1 }, text: "x" })), { moment: { t: 1 }, text: "x" });
  for (const raw of [null, "", "not json", "{}", JSON.stringify({ text: "x" }), JSON.stringify({ moment: { t: "2" }, text: "x" }), JSON.stringify({ moment: { t: 1 } })]) assert.equal(readExplanation(raw), null, String(raw));
});

test("a clip has exactly one right option, and shows its cause from a second before", () => {
  assert.equal(rightOption([{ label: "a", feedback: "" }, { label: "b", feedback: "", correct: true }]), 1);
  assert.equal(rightOption([{ label: "a", feedback: "" }]), -1, "none");
  assert.equal(rightOption([{ label: "a", feedback: "", correct: true }, { label: "b", feedback: "", correct: true }]), -1, "two");
  assert.deepEqual(causeStretch(2, 3), [2 - CAUSE_LEAD, 2]);
  assert.deepEqual(causeStretch(0.3, 3), [0, 0.3], "never before the run starts");
  assert.deepEqual(causeStretch(9, 3), [2, 3], "a cause past the end is the end");
});
