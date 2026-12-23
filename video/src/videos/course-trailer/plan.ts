import {
  simulate,
  pose,
  type Box,
  type Point,
  type Command,
  radius,
} from "../../kit";
export const walls: Box[] = [
  [0, 0, 3.36, 0.02],
  [0, 1.54, 3.36, 0.02],
  [0, 0, 0.02, 1.56],
  [3.34, 0, 0.02, 1.56],
  [1.08, 0.02, 0.032, 1.08],
  [0.41, 0.61, 0.68, 0.032],
  [0.45, 1.3, 0.032, 0.26],
  [0, 0.34, 0.31, 0.032],
  [1.98, 0.62, 0.032, 0.94],
  [2, 0.89, 0.21, 0.032],
  [2.9, 0.89, 0.46, 0.032],
  [2.94, 0, 0.032, 0.29],
];
export const obstacles: Box[] = [
  [0.62, 0.185, 0.235, 0.22],
  [1.29, 0.42, 0.115, 0.43],
  [1.77, 0.08, 0.43, 0.105],
  [3.06, 1.08, 0.15, 0.31],
];
export const boxes = walls.concat(obstacles);
// Breadth-first search on a 12 cm lattice with clearance for the rover body.
const cell = 0.12;
type Node = Point & { parent?: Node; depth: number };
function search() {
  const queue: Node[] = [{ x: 13, y: 11, depth: 0 }];
  const seen = new Set(["13,11"]);
  for (const n of queue) {
    if (n.x === 21 && n.y === 4) {
      const path: Point[] = [];
      for (let q: Node | undefined = n; q; q = q.parent)
        path.unshift({ x: q.x * cell, y: q.y * cell });
      return { queue, path, depth: n.depth };
    }
    for (const [dx, dy] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      const x = n.x + dx,
        y = n.y + dy,
        id = x + "," + y;
      if (seen.has(id)) continue;
      seen.add(id);
      if (
        boxes.some(
          ([a, b, w, h]) =>
            Math.hypot(
              Math.max(0, a - x * cell, x * cell - a - w),
              Math.max(0, b - y * cell, y * cell - b - h),
            ) <
            radius + 0.009,
        )
      )
        continue;
      queue.push({ x, y, depth: n.depth + 1, parent: n });
    }
  }
  throw Error("Package unreachable");
}
export const { queue, path, depth } = search();
const turn = Math.PI / 2;
const curl = 0.88,
  arc = 0.56;
const start = pose(
  0.72 - (arc * Math.sin(curl)) / curl,
  0.86 + (arc * (1 - Math.cos(curl))) / curl,
);
const approach: Command[] = [
  [106, 179, arc, -curl],
  [182, 210, 0, curl],
  [209, 253, 0.27],
  [288, 350, -0.43],
  [352, 393, 0.394],
  [393, 421, -0.19],
  [421, 444, 0.102],
  [444, 461, -0.047],
  [461, 480, 0.021],
  [483, 500, 0, -0.69],
  [504, 527, 0, 0.69],
  [529, 563, 0, turn],
  [562, 610, 0.46],
  [610, 636, 0, -turn],
  [634, 706, 0.72],
];
// Convert straight runs along the computed route to wheel commands.
function follow(): Command[] {
  let theta = 0,
    frame = 842;
  const commands: Command[] = [];
  for (let i = 1; i < path.length; i++) {
    const dx = path[i].x - path[i - 1].x,
      dy = path[i].y - path[i - 1].y;
    const angle = Math.atan2(dy, dx);
    if (angle !== theta) {
      commands.push([frame, frame + 20, 0, angle - theta]);
      frame += 20;
      theta = angle;
    }
    const prev = commands.at(-1);
    if (prev && prev[2] > 0) {
      prev[1] += 7;
      prev[2] += cell;
    } else commands.push([frame, frame + 7, cell]);
    frame += 7;
  }
  return commands;
}
const deliver: Command[] = [
  [991, 1006, 0.08],
  [1011, 1033, -0.08],
  [1116, 1155, 0, turn],
  [1155, 1205, 0.48],
  [1229, 1254, -0.13],
];
export const track = simulate(
  start,
  [...approach, ...follow(), ...deliver],
  1320,
);
export const belief = simulate(track[634], [[634, 706, 0.72, -0.94]], 750);
