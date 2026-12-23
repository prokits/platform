/**
 * Tape tracks: the course's loops, lap counting, leaving the tape, the cargo rover and the track generator.
 * The lap times here are the ones chapter 5 quotes.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-tracks.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { testLoop, raceA, raceB, boxOnLine, layPieces, makeTrack, roundedRectangle, trackProgress, trackPoint, sensorBar, barOffset, LapTimer, followTrack, parOf, trackWorld, CARGO, OFF_TAPE, TRACK_SEEDS, Rover, DEFAULT_ROVER } = await import("@/lib/sim");

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${Number(a).toFixed(4)} is not within ${tol} of ${b}`);

test("the test loop is 4.69 m round and starts on the middle of its bottom straight", () => {
  const t = testLoop();
  near(t.length, 0.5 + 0.5 + 2 * 0.4 + 1.0 + 2 * Math.PI * 0.3, 1e-9, "designed length");
  near(t.length, 4.685, 0.001, "length");
  // The chords of the bends are a little shorter than the curve they stand for: under 1 mm a lap.
  near(t.along.at(-1), t.length, 0.002, "length along the chords");
  assert.deepEqual(t.world.start, { x: 0, y: -0.5, theta: 0 });
  const xs = t.centre.map((p) => p.x);
  const ys = t.centre.map((p) => p.y);
  near(Math.max(...xs) - Math.min(...xs), 1.6, 1e-9, "width");
  near(Math.max(...ys) - Math.min(...ys), 1.0, 1e-9, "height");
  assert.equal(t.world.tapes[0].width, 0.04);
  assert.equal(t.world.tapes[0].closed, true);
});

test("pieces that do not come back to the start are refused", () => {
  assert.throws(() => makeTrack({ name: "open", start: { x: 0, y: 0, theta: 0 }, pieces: [{ straight: 1 }, { left: 0.3 }], room: [3, 3] }), /does not close/);
});

test("left and right bends turn the way they say", () => {
  const left = layPieces({ x: 0, y: 0, theta: 0 }, [{ left: 0.25 }]).end;
  near(left.x, 0.25, 1e-9, "left x");
  near(left.y, 0.25, 1e-9, "left y");
  near(left.theta, Math.PI / 2, 1e-9, "left heading");
  const right = layPieces({ x: 0, y: 0, theta: 0 }, [{ right: 0.25, angle: 180 }]).end;
  near(right.x, 0, 1e-9, "right x");
  near(right.y, -0.5, 1e-9, "right y");
});

test("race-b: 7.76 m, with a bay that reaches down to y = -0.05 and holds its only right turns", () => {
  const b = raceB();
  near(b.length, 7.76, 0.005, "length");
  const xs = b.centre.map((p) => p.x);
  const ys = b.centre.map((p) => p.y);
  near(Math.max(...xs) - Math.min(...xs), 2.2, 1e-9, "width");
  near(Math.max(...ys) - Math.min(...ys), 1.4, 1e-9, "height");
  // The lowest tape between the bay's two legs.
  const inBay = b.centre.filter((p) => Math.abs(p.x) < 0.2 && p.y > -0.3);
  near(Math.min(...inBay.map((p) => p.y)), -0.05, 1e-9, "bottom of the bay");
  near(raceA().length, 7.08, 0.005, "race-a length");
});

test("progress round a track: metres from the start, in the driving direction, both ways round", () => {
  const acw = testLoop();
  const cw = testLoop("clockwise");
  near(trackProgress(acw, { x: 0.3, y: -0.5 }).s, 0.3, 1e-9, "anticlockwise, ahead of the start");
  near(trackProgress(cw, { x: -0.3, y: -0.5 }).s, 0.3, 1e-9, "clockwise, ahead of the start");
  near(trackProgress(acw, { x: 0, y: 0.52 }).distance, 0.02, 1e-9, "2 cm above the top straight");
  near(trackProgress(acw, { x: 0, y: 0.5 }).s, acw.along.at(-1) / 2, 1e-6, "the far side is half way");
  const p = trackPoint(acw, 0.25);
  near(p.x, 0.25, 1e-9, "0.25 m along");
  near(p.theta, 0, 1e-9, "heading there");
  assert.equal(cw.world.start.theta, Math.PI);
});

test("the sensor bar is 7.75 cm ahead of the axle, and 6 cm off the centre line is off the tape", () => {
  near(sensorBar().x, 0.0775, 1e-12, "bar");
  near(sensorBar().y, 0, 1e-12, "bar is central");
  const t = testLoop();
  near(barOffset(t.world, { x: 0, y: -0.5, theta: 0 }), 0, 1e-9, "centred");
  near(barOffset(t.world, { x: 0, y: -0.45, theta: 0 }), 0.05, 1e-9, "5 cm to the side");
  // On 4 cm tape the outer sensors are on bare floor when the rover is centred: their readings cannot mean "lost".
  const rover = new Rover(t.world, {}, {}, 1);
  assert.deepEqual(rover.line(), [1, 0, 0, 1]);
  assert.ok(OFF_TAPE === 0.06);
});

test("a lap counts on crossing the start line forwards after the far half, and only then", () => {
  const t = testLoop();
  const timer = new LapTimer(t);
  // Shuffling back and forth over the line counts nothing.
  let clock = 0;
  for (const x of [0, 0.1, -0.1, 0.1, -0.1, 0.05]) assert.equal(timer.update((clock += 0.1), { x, y: -0.5 }), false);
  assert.equal(timer.laps.length, 0);
  // Once round, at 0.5 m/s along the centre line.
  const total = t.along.at(-1);
  let done = 0;
  for (let s = 0.05; s <= total + 0.2; s += 0.005) {
    clock += 0.01;
    if (timer.update(clock, trackPoint(t, s))) done++;
  }
  assert.equal(done, 1);
  assert.equal(timer.laps.length, 1);
  // Driving the wrong way round crosses the line backwards: no lap.
  const wrong = new LapTimer(t);
  clock = 0;
  for (let s = total; s >= -0.3; s -= 0.005) wrong.update((clock += 0.01), trackPoint(t, s));
  assert.equal(wrong.laps.length, 0);
});

test("the empty rover on the test loop: P laps at 0.25 m/s with any gain, and at 0.5 m/s needs more than a gain of 1", () => {
  const t = testLoop();
  for (const kp of [1, 3, 12]) {
    const run = followTrack(t, { kp, speed: 0.25 }, { maxTime: 60 });
    assert.equal(run.left, undefined, `kp ${kp} stays on`);
    near(run.laps[0], 18.8, 0.15, `kp ${kp} at 0.25 m/s, lap 1`);
  }
  const lost = followTrack(t, { kp: 1 });
  assert.ok(lost.left && lost.left.t < 2.5, "kp 1 at 0.5 m/s leaves on the first curve");
  assert.ok(lost.left.s > 0.5 && lost.left.s < 0.97, "on the first curve");
  const fast = followTrack(t, { kp: 3 });
  near(fast.laps[0], 10.28, 0.05, "kp 3 at 0.5 m/s, lap 1");
  near(fast.laps[1], 10.26, 0.05, "lap 2");
  assert.equal(fast.off, 0);
});

test("the cargo rover: P weaves or leaves the tape, and PD from the valley laps in 11.7 and 11.4 s", () => {
  const t = testLoop();
  const p3 = followTrack(t, { kp: 3 }, { rover: CARGO, maxTime: 40 });
  near(p3.laps[0], 13.5, 0.1, "kp 3, lap 1");
  near(p3.laps[1], 14.3, 0.1, "kp 3, lap 2");
  const p2 = followTrack(t, { kp: 2 }, { rover: CARGO, maxTime: 40 });
  assert.ok(p2.left, "kp 2 leaves the tape");
  assert.ok(p2.left.s > 2.84 && p2.left.s < 3.31, `on the third curve (at ${p2.left.s.toFixed(2)} m)`);
  for (const track of [t, testLoop("clockwise")]) {
    const pd = followTrack(track, { kp: 3, kd: 0.4 }, { rover: CARGO, maxTime: 40 });
    near(pd.laps[0], 11.67, 0.05, "PD lap 1");
    near(pd.laps[1], 11.38, 0.05, "PD lap 2");
  }
  // The same gains suit the empty rover; gains tuned hard for the cargo rover do not.
  near(followTrack(t, { kp: 3, kd: 0.4 }).laps[0], 10.3, 0.05, "kp 3, kd 0.4 on the empty rover");
  const harsh = followTrack(t, { kp: 8, kd: 1.2 }, { maxTime: 60, laps: 1 });
  assert.ok(harsh.laps[0] > 25, `kp 8, kd 1.2 on the empty rover crawls (${harsh.laps[0]?.toFixed(1)} s)`);
});

test("par is the reference follower's first lap plus 5%: 17.7 s on race-a, 20.4 s on race-b", () => {
  assert.equal(parOf(raceA()), 17.7);
  assert.equal(parOf(raceB()), 20.4);
  assert.equal(raceA().par, 17.7);
  assert.equal(raceB().par, 20.4);
  const b = raceB();
  assert.ok(followTrack(b, { kp: 1.5, kd: 0.4 }, { rover: CARGO, maxTime: 60 }).left, "kp 1.5 leaves race-b in the bay");
  assert.equal(followTrack(b, { kp: 2, kd: 0.4 }, { rover: CARGO, maxTime: 60 }).left, undefined);
});

test("a box across the tape stops a line follower, which stays pressed against it", () => {
  const run = followTrack(boxOnLine(), { kp: 3, kd: 0.4 }, { rover: CARGO, maxTime: 20, record: 100 });
  assert.equal(run.laps.length, 0);
  assert.ok(run.contact);
  const end = run.path.at(-1);
  near(end.x, 0.19, 0.005, "pressed on the east face, x");
  near(end.y, 0.5, 0.01, "y");
  const at10 = run.path.find((p) => Math.abs(p.t - 10) < 1e-6);
  near(at10.x, end.x, 0.002, "it has not moved since 10 s");
});

test("the generator: the same seed gives the same track, inside the room, apart from itself, with turns both ways", () => {
  const a = trackWorld(7);
  const b = trackWorld(7);
  assert.deepEqual(a.centre, b.centre);
  assert.equal(a.par, b.par);
  assert.notDeepEqual(trackWorld(8).centre, a.centre);
  for (const seed of TRACK_SEEDS) {
    const t = trackWorld(seed);
    assert.ok(t, `seed ${seed} makes a track`);
    assert.ok(t.length >= 5 && t.length <= 8, `seed ${seed}: ${t.length.toFixed(2)} m`);
    const { minX, maxX, minY, maxY } = t.world.bounds;
    assert.ok(maxX - minX <= 2.8 + 1e-9 && maxY - minY <= 2.2 + 1e-9, `seed ${seed}: room ${(maxX - minX).toFixed(2)} × ${(maxY - minY).toFixed(2)}`);
    for (const p of t.centre) assert.ok(p.x >= minX + 0.3 - 1e-9 && p.x <= maxX - 0.3 + 1e-9 && p.y >= minY + 0.3 - 1e-9 && p.y <= maxY - 0.3 + 1e-9, `seed ${seed}: tape 0.3 m clear of the walls`);
    // Turns both ways: the heading both rises and falls along the lap.
    let lefts = 0;
    let rights = 0;
    const n = t.centre.length;
    for (let i = 0; i < n; i++) {
      const p = t.centre[i];
      const q = t.centre[(i + 1) % n];
      const r = t.centre[(i + 2) % n];
      const turn = (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x);
      if (turn > 1e-9) lefts++;
      if (turn < -1e-9) rights++;
    }
    assert.ok(lefts > 0 && rights > 0, `seed ${seed}: turns both ways`);
    // Far-apart parts of the tape stay 25 cm apart on the floor.
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const gap = t.along[j] - t.along[i];
        if (Math.min(gap, t.along.at(-1) - gap) <= 0.8) continue;
        assert.ok(Math.hypot(t.centre[i].x - t.centre[j].x, t.centre[i].y - t.centre[j].y) >= 0.25 - 1e-9, `seed ${seed}: tape too close to itself`);
      }
    }
    // The start is on the tape, facing along it.
    near(barOffset(t.world, t.world.start, DEFAULT_ROVER), 0, 1e-6, `seed ${seed}: start on the tape`);
  }
});

test("every seed in the pool can be lapped inside its par, by the reference and by a gentler follower", () => {
  for (const seed of TRACK_SEEDS) {
    const t = trackWorld(seed);
    const ref = followTrack(t, { kp: 3, kd: 0.4 }, { rover: CARGO, maxTime: 60 });
    assert.equal(ref.left, undefined, `seed ${seed}: reference stays on`);
    assert.equal(ref.laps.length, 2, `seed ${seed}: two laps`);
    assert.ok(ref.laps[0] <= t.par && ref.laps[1] <= t.par, `seed ${seed}: ${ref.laps.map((l) => l.toFixed(2))} against par ${t.par}`);
    const gentle = followTrack(t, { kp: 2, kd: 0.4 }, { rover: CARGO, maxTime: 60 });
    assert.equal(gentle.left, undefined, `seed ${seed}: kp 2 stays on`);
    assert.ok(gentle.laps[1] <= t.par, `seed ${seed}: kp 2 second lap inside par`);
  }
});
