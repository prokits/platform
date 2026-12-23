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

/* ---- round 5b: the run log, lap checks, generated tracks, named seeds ---- */

const { CHURN_NOTE, LOG_LIMIT, addRow, changes, churning, readRows, restoreValues, rowKey, rowOf, valuesIn } = await import("@/components/codelab/log");
const { describeCheck, evaluateCheck } = await import("@/lib/python/checks");
const { RACE_SEEDS, generatedTrack, withRover } = await import("@/lib/python/scenes");
const { batchCopies, padWord, runBehaviour, verdictOf } = await import("@/lib/python/batch");
const { CARGO, TRACK_SEEDS, followTrack, parOf, raceA, raceB, trackWorld, REFERENCE_FOLLOWER } = await import("@/lib/sim/tracks");

/** A finished run as the lab reports it, with two checks. */
const resultOf = (logged, { passed = true, status = "ok", world, run } = {}) => ({
  labId: "x",
  status,
  passed,
  time: 6,
  checks: [
    { index: 0, label: "Two laps, each under 11.9 s", pass: passed, message: "", short: passed ? "laps 11.7 s and 11.4 s" : "lap 13.5 s" },
    { index: 1, label: "Do not hit anything", pass: true, message: "" },
  ],
  logged,
  world,
  run,
});

test("the run log: a row is the logged values and each check in a few words", () => {
  const row = rowOf(resultOf({ KP: 3, KD: 0.4, other: 9 }, { world: "Anticlockwise" }), ["KP", "KD"]);
  assert.deepEqual(row, {
    values: { KP: 3, KD: 0.4 },
    results: [
      { pass: true, text: "laps 11.7 s and 11.4 s" },
      { pass: true, text: "Do not hit anything" },
    ],
    passed: true,
    world: "Anticlockwise",
  });
  assert.equal(rowOf(resultOf({ KP: 3 }, { status: "stopped" }), ["KP"]), null, "a run stopped by hand logs nothing");
  assert.equal(rowOf(resultOf({ other: 1 }), ["KP"]), null, "none of the names was set");
  assert.deepEqual(rowOf(resultOf({ KP: 3 }, { status: "error", passed: false }), ["KP"]).results, [], "an error has no check results");
  assert.equal(rowOf(resultOf({ KP: 3 }, { run: "project" }), ["KP"]).run, "project");
});

test("the run log: newest first, the same run twice adds nothing, and old rows fall off", () => {
  const names = ["KP", "KD"];
  const row = (kp, kd, passed = true) => rowOf(resultOf({ KP: kp, KD: kd }, { passed }), names);
  let rows = addRow([], row(3, 0, false));
  rows = addRow(rows, row(3, 0, false));
  assert.equal(rows.length, 1, "the same program run again");
  rows = addRow(rows, row(3, 0.4));
  assert.deepEqual(rows.map((one) => one.values.KD), [0.4, 0]);
  for (let i = 0; i < LOG_LIMIT + 5; i++) rows = addRow(rows, row(3, i + 1));
  assert.equal(rows.length, LOG_LIMIT);
  assert.equal(rows[0].values.KD, LOG_LIMIT + 5);
  // What storage hands back is read with care.
  assert.deepEqual(readRows(JSON.parse(JSON.stringify(rows))), rows);
  assert.deepEqual(readRows("nonsense"), []);
  assert.deepEqual(readRows([null, 3, { values: { KP: 1 } }, { values: { KP: 1 }, results: [{ text: "ok", pass: true }, { nope: 1 }], passed: true, run: "odd" }]), [{ values: { KP: 1 }, results: [{ pass: true, text: "ok" }], passed: true }]);
});

test("the run log: three runs that each changed more than one number get the note", () => {
  const names = ["KP", "KD"];
  const row = (kp, kd) => rowOf(resultOf({ KP: kp, KD: kd }), names);
  const careful = [row(3, 0.4), row(3, 0.2), row(3, 0), row(2, 0)];
  assert.equal(churning(careful, names), false, "one number at a time");
  const careless = [row(6, 0.8), row(5, 0.4), row(4, 0.2), row(3, 0)];
  assert.equal(changes(careless[0], careless[1], names), 2);
  assert.equal(churning(careless, names), true);
  assert.equal(churning(careless.slice(0, 3), names), false, "three rows are only two changes");
  assert.equal(churning([row(6, 0.8), row(5, 0.4), row(5, 0.2), row(3, 0)], names), false, "one careful run among them");
  assert.equal(churning([{ ...careless[0] }, careless[1], careless[2], careless[3]], ["KP"]), false, "a log of one number cannot change two");
  assert.equal(CHURN_NOTE, "Your last 3 runs each changed more than one number.");
});

test("the run log: a row's values go back into the code, and the row that matches the code is known", () => {
  const code = "from toolbox import line_error\n\nKP = 6        # rad/s of turn\nKD=0.8\nSPEED = 0.5\nwhile True:\n    KP == 3\n    KD = 9\n";
  const back = restoreValues(code, { KP: 3, KD: 0.4 });
  assert.equal(back, "from toolbox import line_error\n\nKP = 3        # rad/s of turn\nKD=0.4\nSPEED = 0.5\nwhile True:\n    KP == 3\n    KD = 9\n");
  assert.equal(restoreValues("ON = False\nNAME = 'a'\n", { ON: true, NAME: "left wheel" }), 'ON = True\nNAME = "left wheel"\n');
  const names = ["KP", "KD"];
  assert.equal(valuesIn(back, names), rowKey({ values: { KP: 3, KD: 0.4 }, results: [], passed: true }, names));
  assert.notEqual(valuesIn(code, names), valuesIn(back, names));
  assert.equal(valuesIn("KP = 2 + 1\nKD = 0.4\n", names), "[null,0.4]", "a sum is not a plain value");
});

/** What a run on a track left behind, for the lap checks. */
const lapFacts = (seconds, { par, offTape = [], status = "time-limit", maxTime = 26 } = {}) => {
  let t = 0;
  const laps = seconds.map((one) => ({ t: (t += one), seconds: one }));
  return { kind: "rover", programTime: status === "ok" ? t : maxTime, status, maxTime, console: [], trace: () => null, rover: { pose: { x: 0, y: 0, theta: 0 }, commandedStop: false, distance: 0, hits: [], reached: [], goals: [], track: { laps, par }, offTape } };
};
const loop = resolveScene("rover", "test-loop");
const message = (spec, facts, scene = loop) => {
  const result = evaluateCheck(spec, 0, facts, scene);
  return `${result.pass ? "pass" : "fail"}: ${result.message}`;
};

test("laps: each lap is held to the limit, and the message names the lap that missed", () => {
  const two = { type: "laps", count: 2, maxLapTime: 11.9 };
  assert.equal(describeCheck(two, loop).label, "2 laps, each under 11.9 s");
  assert.equal(message(two, lapFacts([11.7, 11.4], { status: "ok" })), "pass: Laps of 11.7 s and 11.4 s.");
  assert.equal(message(two, lapFacts([13.5, 12.1])), "fail: Lap 1 took 13.5 s; the limit is 11.9 s.");
  assert.equal(message(two, lapFacts([11.7, 12.3])), "fail: Lap 2 took 12.3 s; the limit is 11.9 s.");
  // A lap that rounds to the limit and is over it fails, and the message shows the hundredths that decide it.
  assert.equal(message(two, lapFacts([11.938, 11.6])), "fail: Lap 1 took 11.94 s; the limit is 11.9 s.");
  assert.equal(message(two, lapFacts([11.9, 11.9], { status: "ok" })), "pass: Laps of 11.9 s and 11.9 s.");
  assert.equal(message(two, lapFacts([11.7])), "fail: Finished 1 of 2 laps before the 26 s time limit.");
  assert.equal(message(two, lapFacts([])), "fail: No lap was finished before the 26 s time limit.");
  assert.equal(message({ type: "laps", count: 1 }, lapFacts([24.5], { status: "ok" })), "pass: A lap of 24.5 s.");
  assert.equal(describeCheck({ type: "laps", count: 1 }, loop).label, "Drive 1 lap of the track");
});

test("laps: par comes from the track, and a scene without a track says so", () => {
  const race = resolveScene("rover", "race-a");
  const three = { type: "laps", count: 3, maxLapTime: "par" };
  assert.equal(race.track.par, 17.7);
  assert.equal(describeCheck(three, race).label, "3 laps, each within par (17.7 s)");
  assert.equal(message(three, lapFacts([16.8, 16.6, 16.6], { par: 17.7, status: "ok" }), race), "pass: Laps of 16.8, 16.6 and 16.6 s.");
  assert.equal(message(three, lapFacts([20.1, 21.1, 21.1], { par: 17.7, status: "ok" }), race), "fail: Lap 1 took 20.1 s; par is 17.7 s.");
  assert.equal(message(three, lapFacts([17.0, 21.1, 17.0], { par: 17.7, status: "ok" }), race), "fail: Lap 2 took 21.1 s; par is 17.7 s.");
  const none = evaluateCheck(three, 0, { ...lapFacts([]), rover: { ...lapFacts([]).rover, track: undefined } }, resolveScene("rover", "open-floor"));
  assert.equal(none.pass, false);
  assert.match(none.message, /track/);
});

test("stays-on-line: short slips are allowed, and a long one is timed and placed", () => {
  const stays = { type: "stays-on-line", maxOff: 0.5 };
  assert.equal(describeCheck(stays, loop).label, "Never off the tape for more than 0.5 s");
  assert.equal(describeCheck({ type: "stays-on-line" }, loop).label, "Never off the tape for more than 0.5 s", "0.5 s is the default");
  assert.equal(message(stays, lapFacts([11.7, 11.4])), "pass: On the tape all the way.");
  assert.equal(message(stays, lapFacts([11.7], { offTape: [{ from: 2, to: 2.3, bend: "left" }] })).startsWith("pass:"), true, "0.3 s off the tape");
  assert.equal(message(stays, lapFacts([], { offTape: [{ from: 1, to: 1.2 }, { from: 3.1, to: 26, bend: "left" }] })), "fail: Left the tape at 3.1 s, on a left-hand curve.");
  assert.equal(message(stays, lapFacts([], { offTape: [{ from: 10.2, to: 26, bend: "right" }] })), "fail: Left the tape at 10.2 s, on a right-hand curve.");
  assert.equal(message(stays, lapFacts([], { offTape: [{ from: 2.2, to: 26, bend: "straight" }] })), "fail: Left the tape at 2.2 s, on a straight.");
});

test("a check's own failure text can quote what was measured", () => {
  const t = Array.from({ length: 601 }, (_, i) => i * 0.01);
  // Wheel speed that is 0 and 0.4 by turns after 3 s: a spread of 0.2.
  const speed = t.map((at, i) => (at < 3 ? 0.3 : i % 2 ? 0.4 : 0));
  const facts = { kind: "rover", programTime: 6, status: "time-limit", maxTime: 6, console: [], trace: (signal) => (signal === "speed" ? { t, v: speed } : null), rover: { pose: { x: 0, y: 0, theta: 0 }, commandedStop: false, distance: 0, hits: [], reached: [], goals: [] } };
  const wobble = { type: "trace", signal: "speed", stat: "std", after: 3, max: 0.05, label: "Wheels calm once parked", fail: "The wheel speed wobbled by about {value:1} m/s after parking ({value} at {time} s)." };
  const got = evaluateCheck(wobble, 0, facts, resolveScene("rover", "dock-wall"));
  assert.equal(got.pass, false);
  assert.match(got.message, /^The wheel speed wobbled by about 0\.2 m\/s after parking \(0\.2\d* at /);
  const calm = evaluateCheck({ ...wobble, max: 0.5 }, 0, facts, resolveScene("rover", "dock-wall"));
  assert.equal(calm.pass, true);
  assert.equal(calm.message, "Spread of speed is 0.20.");
});

test("a generated track is a scene by name, with the cargo rover and its par", () => {
  const scene = generatedTrack("track-12");
  assert.equal(scene.kind, "rover");
  assert.equal(scene.track.seed, 12);
  assert.equal(scene.rover.motorTau, CARGO.motorTau, "the cargo rover");
  const track = trackWorld(12);
  assert.equal(scene.track.par, parOf(track), "par is the reference follower's first lap and a twentieth");
  assert.equal(generatedTrack("track-12"), scene, "worked out once");
  assert.equal(resolveScene("rover", "track-12"), scene);
  assert.equal(generatedTrack("track-x"), null);
  assert.equal(generatedTrack("race-a"), null);
  assert.throws(() => resolveScene("rover", "track-zero"), SceneError);
  // Every seed of the course's pool makes a track that both of the lessons' gain pairs lap three times inside par.
  let tightest = Infinity;
  for (const seed of TRACK_SEEDS) {
    const made = trackWorld(seed);
    const par = parOf(made);
    for (const gains of [REFERENCE_FOLLOWER, { kp: 4, kd: 0.6, speed: 0.5 }]) {
      const run = followTrack(made, gains, { rover: CARGO, laps: 3, maxTime: 90 });
      assert.equal(run.laps.length, 3, `track ${seed}, kp ${gains.kp}: laps ${run.laps}`);
      assert.ok(!run.left && run.laps.every((lap) => lap <= par), `track ${seed}, kp ${gains.kp}: laps ${run.laps.map((lap) => lap.toFixed(2))} against par ${par}`);
      tightest = Math.min(tightest, ...run.laps.map((lap) => par - lap));
    }
  }
  assert.ok(tightest > 0.1, `the closest any of these laps comes to par is ${tightest.toFixed(2)} s`);
  console.log(`  [measured] ${TRACK_SEEDS.length} generated tracks, kp 3 kd 0.4 and kp 4 kd 0.6, 3 laps each: the closest lap to par had ${tightest.toFixed(2)} s to spare`);
  assert.equal(parOf(raceA()), 17.7);
  assert.equal(parOf(raceB()), 20.4);
});

test("no follower without D meets par on a track a race can draw", () => {
  assert.equal(RACE_SEEDS.length, 30);
  assert.ok(RACE_SEEDS.every((seed) => TRACK_SEEDS.includes(seed)));
  let closest = Infinity;
  for (const seed of RACE_SEEDS) {
    const track = trackWorld(seed);
    const par = parOf(track);
    for (const kp of [2, 3, 3.5, 4, 5, 6, 8]) {
      const run = followTrack(track, { kp, kd: 0, speed: 0.5 }, { rover: CARGO, laps: 3, maxTime: 75 });
      const passed = run.laps.length === 3 && !run.left && run.laps.every((lap) => lap <= par);
      assert.equal(passed, false, `track ${seed}: kp ${kp} with no D laps in ${run.laps.map((lap) => lap.toFixed(2))} against par ${par}`);
      if (run.laps.length === 3 && !run.left) closest = Math.min(closest, Math.max(...run.laps) - par);
    }
  }
  console.log(`  [measured] P only on the 30 race tracks, kp 2 to 8: the nearest miss was ${closest.toFixed(2)} s over par`);
});

test("a link carries the lab's rover and a race's tracks", async () => {
  const race = spec({ scene: "race-a", rover: "cargo", variant: { label: "Track 2", scene: "track-5" }, tracks: [12, 5, 31], maxTime: 75 });
  assert.deepEqual(await unpackReplay(await packReplay(race)), race);
  const world = replayWorld(race);
  assert.equal(world.scene.track.seed, 5);
  assert.equal(roverParams(world.scene).motorTau, CARGO.motorTau);
  // A lab's own rover reaches a case that names none, and a case's own rover wins.
  const loaded = replayWorld(spec({ scene: "test-loop", rover: "cargo" }));
  assert.equal(roverParams(loaded.scene).motorTau, CARGO.motorTau);
  assert.equal(withRover(resolveScene("rover", "test-loop"), undefined), resolveScene("rover", "test-loop"));
});

test("a batch can name its seeds, and a goal can name its own word", () => {
  const strip = resolveScene("rover", "pad-strip");
  assert.deepEqual(batchCopies(strip, { seeds: [4, 9, 15] }).map((copy) => [copy.label, copy.seed]), [["Rover 1", 4], ["Rover 2", 9], ["Rover 3", 15]]);
  assert.deepEqual(batchCopies(strip, { count: 2, seed: 7 }).map((copy) => copy.seed), [7, 8], "without names, seed + i as before");
  assert.deepEqual(batchCopies(strip, { variants: [{ label: "A" }, { label: "B", seed: 40 }], seeds: [4, 9] }).map((copy) => copy.seed), [4, 40], "a variant's own seed wins");
  assert.throws(() => batchCopies(strip, { count: 3, seeds: [1, 2] }), /seeds names 2 seeds and there are 3 runs/);
  assert.throws(() => batchCopies(strip, { seeds: [1.5] }), /whole number/);
  const marked = resolveScene("rover", { base: "pad-strip", goals: [{ id: "stop", x: strip.world.goals[0].x, y: strip.world.goals[0].y, r: 0.05, noun: "mark" }] });
  assert.equal(padWord(marked), "mark");
  assert.equal(padWord(strip), "pad");
  const [run] = runBehaviour(batchCopies(marked), { type: "timed", steps: [[0.5, 0.5, 2]] });
  assert.equal(verdictOf(run).text, "On the mark");
  assert.equal(describeCheck({ type: "stopped-in", goal: "stop" }, marked).label.includes("mark"), true);
});
