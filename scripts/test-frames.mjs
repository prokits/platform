/**
 * Tests for the arithmetic behind FrameExplorer (src/components/robot/frame-explorer/geometry.ts) and for the routine
 * that keeps its labels apart (labels.ts). The numbers are the ones lessons 3.3 and 7.3 quote, so a failure means a
 * lesson is now wrong.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-frames.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { roverAddress, roomAddress, acrossUp, missBetween, tidy, snap, wrapDegrees, readingPoint, readingOf, directionOf, fitFloor } = await import("@/components/robot/frame-explorer/geometry");
const { besideSegment, placeLabels, placeCost, segmentHitsBox, keepInside, textSize } = await import("@/components/robot/frame-explorer/labels");

const rad = (degrees) => (degrees * Math.PI) / 180;
const near = (actual, expected, tolerance, message = "") =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message} expected ${expected} ± ${tolerance}, got ${actual}`.trim());

test("a drive of 1 m at 30° goes 0.87 m across and 0.50 m up", () => {
  const { across, up } = acrossUp(1, rad(30));
  assert.equal(tidy(across), "0.87");
  assert.equal(tidy(up), "0.50");
});

test("the shares follow the heading round the circle", () => {
  assert.deepEqual([tidy(acrossUp(1, rad(90)).across), tidy(acrossUp(1, rad(90)).up)], ["0.00", "1.00"]);
  assert.deepEqual([tidy(acrossUp(1, rad(180)).across), tidy(acrossUp(1, rad(180)).up)], ["−1.00", "0.00"]);
  assert.deepEqual([tidy(acrossUp(2, rad(-45)).across), tidy(acrossUp(2, rad(-45)).up)], ["1.41", "−1.41"]);
});

test("one point, two addresses: turning the rover changes its address and not the room's", () => {
  const point = { x: 0.6, y: 0.55 };
  const facingAlongX = roverAddress({ x: 0, y: 0, theta: 0 }, point);
  near(facingAlongX.ahead, 0.6, 1e-9);
  near(facingAlongX.left, 0.55, 1e-9);
  const facingUp = roverAddress({ x: 0, y: 0, theta: rad(90) }, point);
  near(facingUp.ahead, 0.55, 1e-9);
  near(facingUp.left, -0.6, 1e-9);
});

test("the two addresses undo each other", () => {
  const rover = { x: -0.9, y: -0.5, theta: rad(20) };
  const point = { x: 0.6, y: 0.55 };
  const back = roomAddress(rover, roverAddress(rover, point));
  near(back.x, point.x, 1e-9);
  near(back.y, point.y, 1e-9);
});

test("the aiming step: from (−1, −0.6), a pad at (−0.4, 0.2) is straight ahead at 53°, 1.00 m away", () => {
  const leftAt = (degrees) => roverAddress({ x: -1, y: -0.6, theta: rad(degrees) }, { x: -0.4, y: 0.2 }).left;
  assert.equal(tidy(leftAt(53)), "0.00");
  assert.equal(tidy(roverAddress({ x: -1, y: -0.6, theta: rad(53) }, { x: -0.4, y: 0.2 }).ahead), "1.00");
  // a degree either side reads 0.02, so a gate with a tolerance of 0.01 opens at 53° and nowhere else
  assert.equal(tidy(leftAt(52)), "0.02");
  assert.equal(tidy(leftAt(54)), "−0.02");
});

test("two degrees off over three metres ends 0.10 m away", () => {
  assert.equal(tidy(missBetween(3, rad(2))), "0.10");
  assert.equal(tidy(missBetween(1, rad(2))), "0.03");
  assert.equal(tidy(missBetween(3, rad(-5))), "0.26");
});

test("numbers print with a real minus sign and never as minus zero", () => {
  assert.equal(tidy(-0.001), "0.00");
  assert.equal(tidy(-0.5), "−0.50");
  assert.equal(tidy(1.005, 1), "1.0");
  assert.equal(snap(0.1 + 0.2, 0.05), 0.3);
  assert.equal(wrapDegrees(190), -170);
  assert.equal(wrapDegrees(-180), 180);
  assert.equal(wrapDegrees(540), 180);
});

test("a label beside a line clears it by the gap, whichever way the line runs", () => {
  const size = { w: 50, h: 14 };
  const level = besideSegment({ x: 0, y: 100 }, { x: 200, y: 100 }, size, { toward: { x: 0, y: 1 }, gap: 8 });
  assert.deepEqual(level[0], { x: 100, y: 115 });
  assert.deepEqual(level[1], { x: 100, y: 85 });
  const upright = besideSegment({ x: 100, y: 0 }, { x: 100, y: 200 }, size, { toward: { x: 1, y: 0 }, gap: 8 });
  assert.deepEqual(upright[0], { x: 133, y: 100 });
  assert.deepEqual(upright[1], { x: 67, y: 100 });
  for (const at of [...level, ...upright]) {
    assert.equal(segmentHitsBox({ a: { x: 0, y: 100 }, b: { x: 200, y: 100 } }, { ...at, ...size }) && level.includes(at), false);
  }
});

test("a line through a box is found, and a line past it is not", () => {
  const box = { x: 50, y: 50, w: 40, h: 20 };
  assert.equal(segmentHitsBox({ a: { x: 0, y: 0 }, b: { x: 100, y: 100 } }, box), true);
  assert.equal(segmentHitsBox({ a: { x: 0, y: 50 }, b: { x: 25, y: 50 } }, box), false);
  assert.equal(segmentHitsBox({ a: { x: 45, y: 45 }, b: { x: 55, y: 55 } }, box), true);
  assert.equal(segmentHitsBox({ a: { x: 0, y: 80 }, b: { x: 100, y: 80 } }, box), false);
});

test("a label keeps its first choice in the clear and gives it up when something is there", () => {
  const picture = { width: 300, height: 200 };
  const request = { key: "a", w: 50, h: 14, candidates: [{ x: 100, y: 100 }, { x: 100, y: 60 }] };
  assert.deepEqual(placeLabels([request], picture).a, { x: 100, y: 100 });
  assert.deepEqual(placeLabels([request], { ...picture, segments: [{ a: { x: 0, y: 100 }, b: { x: 300, y: 100 } }] }).a, { x: 100, y: 60 });
  assert.deepEqual(placeLabels([request], { ...picture, circles: [{ x: 100, y: 108, r: 10 }] }).a, { x: 100, y: 60 });
  // a dotted line is crossed sooner than the edge of the picture
  const edge = { key: "a", w: 50, h: 14, candidates: [{ x: 290, y: 100 }, { x: 100, y: 100 }] };
  assert.deepEqual(placeLabels([edge], { ...picture, segments: [{ a: { x: 0, y: 100 }, b: { x: 200, y: 100 }, faint: true }] }).a, { x: 100, y: 100 });
});

test("two labels that want the same place do not both get it", () => {
  const picture = { width: 300, height: 200 };
  const first = { key: "first", w: 60, h: 14, candidates: [{ x: 150, y: 100 }, { x: 150, y: 140 }] };
  const second = { key: "second", w: 60, h: 14, candidates: [{ x: 160, y: 104 }, { x: 160, y: 60 }] };
  const places = placeLabels([first, second], picture);
  assert.deepEqual(places.first, { x: 150, y: 100 });
  assert.deepEqual(places.second, { x: 160, y: 60 });
});

test("the starting picture of lesson 3.3 on a phone: four labels, none on another and none on a solid line", () => {
  // The picture as a 290 px wide phone draws it: a 3 m by 2 m mat at 88 px a metre.
  const scale = 88;
  const picture = { width: 290, height: 202 };
  const p = (x, y) => ({ x: picture.width / 2 + x * scale, y: picture.height / 2 - y * scale });
  const rover = { x: -0.9, y: -0.5, theta: rad(20) };
  const point = { x: 0.6, y: 0.55 };
  const address = roverAddress(rover, point);
  const foot = { x: rover.x + Math.cos(rover.theta) * address.ahead, y: rover.y + Math.sin(rover.theta) * address.ahead };
  const o = p(0, 0);
  const al = p(point.x, 0);
  const pt = p(point.x, point.y);
  const fr = p(rover.x, rover.y);
  const ft = p(foot.x, foot.y);
  const ahead = { x: Math.cos(rover.theta), y: -Math.sin(rover.theta) };
  const left = { x: -Math.sin(rover.theta), y: -Math.cos(rover.theta) };
  const solid = [{ a: fr, b: ft }, { a: ft, b: pt }, { a: o, b: p(0.3, 0) }, { a: o, b: p(0, 0.3) }];
  const clutter = {
    ...picture,
    segments: [...solid, { a: o, b: al, faint: true }, { a: al, b: pt, faint: true }],
    circles: [{ ...fr, r: 0.09 * scale + 5 }, { ...pt, r: 0.07 * scale + 8 }, { ...o, r: 6 }],
  };
  const texts = { ahead: `ahead ${tidy(address.ahead)}`, left: `left ${tidy(address.left)}`, x: `x ${tidy(point.x)}`, y: `y ${tidy(point.y)}` };
  const sizes = Object.fromEntries(Object.entries(texts).map(([key, text]) => [key, textSize(text)]));
  const requests = [
    { key: "ahead", ...sizes.ahead, candidates: besideSegment(fr, ft, sizes.ahead, { toward: { x: -left.x, y: -left.y }, ts: [0.6, 0.4, 0.8], gap: 8 }) },
    { key: "left", ...sizes.left, candidates: besideSegment(ft, pt, sizes.left, { toward: ahead, gap: 8 }) },
    { key: "x", ...sizes.x, candidates: besideSegment(o, al, sizes.x, { toward: { x: 0, y: 1 }, ts: [0.62, 0.8, 0.45], gap: 8 }) },
    { key: "y", ...sizes.y, candidates: besideSegment(al, pt, sizes.y, { toward: { x: 1, y: 0 }, gap: 8 }) },
  ];
  const places = placeLabels(requests, clutter);
  const boxes = Object.entries(places).map(([key, at]) => ({ key, ...at, ...sizes[key] }));
  assert.equal(boxes.length, 4);
  for (const box of boxes) {
    const others = boxes.filter((other) => other !== box);
    assert.equal(placeCost(box, { ...picture, segments: solid, circles: clutter.circles }, others), 0, `${box.key} is on something`);
  }
});

test("a box near the edge is slid back inside", () => {
  const size = { w: 50, h: 14 };
  assert.deepEqual(keepInside({ x: 290, y: 5 }, size, { width: 300, height: 200 }), { x: 269, y: 13 });
  assert.deepEqual(keepInside({ x: 100, y: 100 }, size, { width: 300, height: 200 }), { x: 100, y: 100 });
});

// Lesson 7.3: one scanner reading, three addresses.

test("0.80 m at 60° from (0.50, 0.20), facing 30°, lands at (0.50, 1.00)", () => {
  const rover = { x: 0.5, y: 0.2, theta: rad(30) };
  const point = readingPoint(rover, { distance: 0.8, angle: rad(60) });
  assert.deepEqual([tidy(point.x), tidy(point.y)], ["0.50", "1.00"]);
  const { ahead, left } = roverAddress(rover, point);
  assert.deepEqual([tidy(ahead), tidy(left)], ["0.40", "0.69"]);
});

test("0.50 m at −90° from (−0.30, 0.10), facing 90°, lands at (0.20, 0.10)", () => {
  const point = readingPoint({ x: -0.3, y: 0.1, theta: rad(90) }, { distance: 0.5, angle: rad(-90) });
  assert.deepEqual([tidy(point.x), tidy(point.y)], ["0.20", "0.10"]);
});

test("a point that stays put gives a different reading as the rover turns and moves", () => {
  const point = { x: 0.5, y: 1 };
  const turned = readingOf({ x: 0.5, y: 0.2, theta: rad(-30) }, point);
  assert.deepEqual([tidy(turned.distance), tidy((turned.angle * 180) / Math.PI, 0)], ["0.80", "120"]);
  // Whatever the rover does, the reading it would take leads back to the same place in the room.
  for (const rover of [{ x: 0.5, y: 0.2, theta: rad(30) }, { x: -0.8, y: 0.6, theta: rad(170) }, { x: 1.1, y: -0.3, theta: rad(-95) }]) {
    const back = readingPoint(rover, readingOf(rover, point));
    near(back.x, point.x, 1e-9);
    near(back.y, point.y, 1e-9);
  }
});

test("a reading's angle stays between −180° and 180°, and straight behind is 180°", () => {
  const behind = readingOf({ x: 0, y: 0, theta: 0 }, { x: -1, y: 0 });
  near(behind.angle, Math.PI, 1e-12);
  const wrapped = readingOf({ x: 0, y: 0, theta: rad(170) }, { x: -1, y: -0.2 });
  assert.ok(wrapped.angle > -Math.PI && wrapped.angle <= Math.PI);
  near((wrapped.angle * 180) / Math.PI, 21.31, 0.01);
});

test("opposite points share up ÷ across, and atan2 tells them apart", () => {
  const here = directionOf({ x: -0.5, y: 0.5 });
  const there = directionOf({ x: 0.5, y: -0.5 });
  assert.equal(here.ratio, -1);
  assert.equal(there.ratio, -1);
  near((here.angle * 180) / Math.PI, 135, 1e-9);
  near((there.angle * 180) / Math.PI, -45, 1e-9);
  assert.equal(here.quarter, "up and to the left");
  assert.equal(there.quarter, "down and to the right");
});

test("straight up or down, up ÷ across has no answer and atan2 still does", () => {
  const down = directionOf({ x: 0, y: -0.5 });
  assert.equal(down.ratio, null);
  assert.equal(down.quarter, null);
  near((down.angle * 180) / Math.PI, -90, 1e-9);
  near((directionOf({ x: 0, y: 0.5 }).angle * 180) / Math.PI, 90, 1e-9);
  assert.equal(directionOf({ x: 0.5, y: 0 }).ratio, 0);
});

test("a mat is fitted round its points, on whole tenths, and never smaller than asked", () => {
  // The reading lesson: the room's origin, the rover and the end of the beam.
  assert.deepEqual(fitFloor([{ x: 0, y: 0 }, { x: 0.5, y: 0.2 }, { x: 0.5, y: 1 }], 0.4, { width: 2.4, height: 1.8 }), { width: 2.4, height: 1.8, x: 0.3, y: 0.5 });
  // Points far apart make it grow past the least size, with the margin kept on every side.
  const wide = fitFloor([{ x: -1.5, y: 0 }, { x: 1.85, y: 0.3 }], 0.4, { width: 2.4, height: 1.8 });
  assert.equal(wide.width, 4.2);
  assert.equal(wide.height, 1.8);
  assert.ok(wide.x - wide.width / 2 <= -1.5 - 0.4 + 0.05 && wide.x + wide.width / 2 >= 1.85 + 0.4 - 0.05);
});
