/**
 * The distance-sensor probe's model: what the sonar and the laser report for things set out on a table.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-range-probe.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { probe, setOut, keepOnTable, echoLostAt, echoMs, RANGE_MAX, RANGE_MIN, TABLE, DOOR } = await import("@/components/robot/range-probe/model");
const { compileWorld, ultrasonic } = await import("@/lib/sim");

const S = { x: 0, y: 0 };
const rad = (d) => (d * Math.PI) / 180;
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a.toFixed(3)} is not within ${tol} of ${b}`);

test("a wall square-on at 1 m reads 1.00 m on both sensors, and the echo takes 5.83 ms", () => {
  const p = probe(setOut(["wall"], 1), S);
  assert.equal(p.sonar.echo, true);
  near(p.sonar.distance, 1, 1e-9, "sonar");
  near(p.laser.distance, 1, 1e-9, "laser");
  near(echoMs(p.sonar.distance), 5.83, 0.005, "echo time");
  near(echoMs(1.5), 8.75, 0.005, "1.5 m");
  assert.deepEqual(p.spots, []);
});

test("the sonar hears a turned wall up to 20 degrees and loses it at 21, either way; the laser never loses it", () => {
  for (const sign of [1, -1]) {
    for (let deg = 0; deg <= 80; deg++) {
      const p = probe(setOut(["wall"], 1, rad(sign * deg)), S);
      assert.equal(p.sonar.echo, deg <= 20, `sonar echo at ${sign * deg} degrees`);
      assert.equal(p.laser.echo, true, `laser at ${sign * deg} degrees`);
      assert.equal(p.spots.includes("angled-wall"), deg > 20, `blind spot at ${sign * deg} degrees`);
      if (deg > 20) assert.equal(p.sonar.distance, RANGE_MAX);
    }
  }
});

test("a hard scene reads the same as the simulator's ultrasonic sensor", () => {
  for (const deg of [0, 7, 15, 20, 21, 40]) {
    const things = [
      { id: "w", kind: "wall", x: 1.4, y: 0, angle: rad(deg) },
      { id: "p", kind: "post", x: 0.8, y: 0.12, angle: 0 },
    ];
    const along = { x: -Math.sin(rad(deg)), y: Math.cos(rad(deg)) };
    const world = {
      bounds: { minX: -50, maxX: 50, minY: -50, maxY: 50 },
      walled: false,
      obstacles: [
        { kind: "wall", a: { x: 1.4 - along.x * 0.6, y: -along.y * 0.6 }, b: { x: 1.4 + along.x * 0.6, y: along.y * 0.6 } },
        { kind: "circle", x: 0.8, y: 0.12, r: 0.012 },
      ],
      start: { x: 0, y: 0, theta: 0 },
    };
    const reference = ultrasonic(compileWorld(world), { x: 0, y: 0, theta: 0 }, { maxRange: RANGE_MAX });
    const p = probe(things, S);
    assert.equal(p.sonar.echo, reference.echo, `echo at ${deg}`);
    near(p.sonar.distance, reference.distance, 1e-9, `distance at ${deg}`);
  }
});

test("glass: the sonar hears the pane, the laser reads the wall behind it", () => {
  const things = [
    { id: "w", kind: "wall", x: 1.6, y: 0, angle: 0 },
    { id: "g", kind: "glass", x: 0.9, y: 0, angle: 0 },
  ];
  const p = probe(things, S);
  near(p.sonar.distance, 0.9, 1e-9, "sonar");
  assert.equal(things[p.sonar.thing].kind, "glass");
  near(p.laser.distance, 1.6, 1e-9, "laser");
  assert.deepEqual(p.spots, ["glass"]);
  // off to the side, where it starts, the pane is in nobody's way
  const start = probe(setOut(["wall", "glass", "cushion", "post"], 1), S);
  assert.deepEqual(start.spots, []);
  near(start.sonar.distance, 1.6, 1e-9, "sonar at the start");
  near(start.laser.distance, 1.6, 1e-9, "laser at the start");
});

test("a cushion swallows the sound and the laser still sees it", () => {
  const things = [
    { id: "w", kind: "wall", x: 1.6, y: 0, angle: 0 },
    { id: "c", kind: "cushion", x: 0.95, y: 0, angle: 0 },
  ];
  const p = probe(things, S);
  assert.equal(p.sonar.echo, false, "no echo with the cushion in the middle of the cone");
  assert.equal(p.sonar.distance, RANGE_MAX);
  near(p.laser.distance, 0.95 - 0.11, 1e-9, "laser");
  assert.deepEqual(p.spots, ["cushion"]);
  assert.ok(p.rays.some((r) => r.fate === "absorbed"));
  near(p.nearest.distance, 0.84, 0.01, "nearest thing");
});

test("a chair leg beside the beam: the sonar hears it, the laser passes it", () => {
  const things = [
    { id: "w", kind: "wall", x: 1.6, y: 0, angle: 0 },
    { id: "p", kind: "post", x: 0.7, y: 0.1, angle: 0 },
  ];
  const p = probe(things, S);
  assert.equal(things[p.sonar.thing].kind, "post");
  near(p.sonar.distance, Math.hypot(0.7, 0.1) - 0.012, 1e-6, "sonar");
  near(p.laser.distance, 1.6, 1e-9, "laser");
  assert.deepEqual(p.spots, ["thin-post"]);
  // straight ahead, both see it
  const on = probe([things[0], { ...things[1], y: 0 }], S);
  assert.equal(things[on.laser.thing].kind, "post");
  assert.deepEqual(on.spots, []);
});

test("anything closer than 2 cm reads 2 cm, and counts as too close", () => {
  const pushed = keepOnTable({ id: "c", kind: "cushion", x: -1, y: 0, angle: 0 }, 0);
  near(pushed.x, 0.11 + 0.005, 1e-9, "the cushion stops at the sensor's face");
  const p = probe([pushed], S);
  near(p.nearest.distance, 0.005, 1e-9, "truth");
  assert.equal(p.laser.distance, RANGE_MIN);
  assert.deepEqual(p.spots, ["too-close"]);
  const wall = probe([keepOnTable({ id: "w", kind: "wall", x: 0, y: 0, angle: 0 }, 0)], S);
  assert.equal(wall.sonar.distance, RANGE_MIN);
  assert.equal(wall.laser.distance, RANGE_MIN);
  assert.deepEqual(wall.spots, ["too-close"]);
});

test("the doorway: from 1.5 m the sonar hears the door posts; inside 0.93 m it hears the room beyond; the laser always sees through", () => {
  const [door] = setOut(["doorway"], 1);
  const from = (d) => probe([door], { x: door.x - d, y: 0 });
  const far = from(1.5);
  near(far.sonar.distance, 1.5, 0.01, "sonar from 1.5 m");
  near(far.laser.distance, 1.5 + DOOR.room, 1e-9, "laser from 1.5 m");
  near(from(0.94).sonar.distance, Math.hypot(0.94, 0.25) - DOOR.post, 1e-6, "sonar from 0.94 m");
  near(from(0.92).sonar.distance, 0.92 + DOOR.room, 1e-6, "sonar from 0.92 m");
  near(from(0.3).sonar.distance, 0.3 + DOOR.room, 1e-6, "sonar from 0.3 m");
  near(from(0.3).laser.distance, 0.3 + DOOR.room, 1e-9, "laser from 0.3 m");
  // from 2 m the room beyond is out of range, and the posts are just inside it
  assert.equal(from(2).laser.echo, false);
  assert.equal(from(2).sonar.echo, true);
  // the sensor at its farthest is still on the table
  assert.ok(door.x - 2 - 0.2 >= TABLE.minX - 1e-9);
});

test("things set to the sides start out of the beam, and dragging keeps them on the table", () => {
  const things = setOut(["wall", "glass", "cushion", "post"], 1);
  assert.equal(things.length, 4);
  const p = probe(things, S);
  assert.ok(p.rays.every((r) => r.thing < 0 || things[r.thing].kind === "wall"), "only the wall is in the cone");
  for (const t of things) {
    const far = keepOnTable({ ...t, x: 9, y: 9 }, 0);
    assert.ok(far.x <= TABLE.maxX && far.y <= TABLE.maxY, `${t.kind} stays on the table`);
    const back = keepOnTable({ ...t, x: -9, y: t.kind === "wall" ? 0 : 0.5 }, 0);
    assert.ok(back.x >= TABLE.minX, `${t.kind} stays on the table at the back`);
  }
});

test("the angle a guess is measured against: the echo goes at 21 degrees, turning either way, from near or far", () => {
  for (const distance of [0.5, 1, 1.5]) {
    const things = setOut(["wall"], distance);
    assert.equal(echoLostAt(things, 0, S, 1), 21, `at ${distance} m, turning left`);
    assert.equal(echoLostAt(things, 0, S, -1), 21, `at ${distance} m, turning right`);
  }
});

test("a thing dragged past the sensor keeps clear of the rover it rides on", () => {
  // The rover's body is 0.09 m to each side of the beam and reaches 0.18 m back from the sensor.
  for (const kind of ["glass", "cushion", "post"]) {
    for (let y = -0.7; y <= 0.7; y += 0.01) {
      const t = keepOnTable({ id: kind, kind, x: -0.1, y, angle: 0 }, 0);
      const half = kind === "glass" ? 0.2 : kind === "cushion" ? 0.15 : 0.012;
      const beside = Math.abs(t.y) - half;
      assert.ok(t.x > 0 || beside >= 0.09, `${kind} at y ${y.toFixed(2)} ends at (${t.x.toFixed(3)}, ${t.y.toFixed(2)}), over the rover`);
    }
  }
});
