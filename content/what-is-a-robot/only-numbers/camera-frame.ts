/**
 * One frame from a small black-and-white camera on the rover, looking across the dark room at the dark patch.
 * It is rendered from the room's own geometry, so the picture is of the room the learner has just driven:
 * the white mat with its printed dots, the dark patch of floor, and the navy rim in the corner behind it.
 *
 * No React here. `renderCameraFrame()` returns the brightness of every pixel, 0 (black) to 255 (white),
 * row by row from the top-left. Those are the numbers the lesson prints, so nothing on screen is made up.
 */
import { createRng } from "@/lib/sim";

export const FRAME_WIDTH = 640;
export const FRAME_HEIGHT = 480;

/** The dark room (src/lib/python/course-scenes.ts), in metres. */
const ROOM = { minX: -1.2, maxX: 1.2, minY: -0.8, maxY: 0.8 };
/** The dark patch is one fat stroke of tape: every point within PATCH.r of the segment a-b. */
const PATCH = { ax: 0.81, bx: 0.89, y: 0.45, r: 0.14 };

/** Where the camera is: on the rover, 15 cm above the floor, tipped down a little, facing the patch. */
const CAMERA = { x: 0.48, y: 0.12, z: 0.15, yaw: 0.725, pitch: -0.33, halfWidth: Math.tan((62 * Math.PI) / 360) };

/** The one light: above, and toward the top of the room as the learner sees it from overhead. */
const LIGHT = normalize([0, 0.45, 1]);

type Vec3 = [number, number, number];
type Block = { min: Vec3; max: Vec3; shade: number };

const RIM = 0.05;
const RIM_HEIGHT = 0.07;
const NAVY = 0.42;

/** The rim round the mat and the wall panel inside it, as upright blocks. */
const BLOCKS: Block[] = [
  { min: [ROOM.maxX, ROOM.minY - RIM, 0], max: [ROOM.maxX + RIM, ROOM.maxY + RIM, RIM_HEIGHT], shade: NAVY },
  { min: [ROOM.minX - RIM, ROOM.minY - RIM, 0], max: [ROOM.minX, ROOM.maxY + RIM, RIM_HEIGHT], shade: NAVY },
  { min: [ROOM.minX, ROOM.maxY, 0], max: [ROOM.maxX, ROOM.maxY + RIM, RIM_HEIGHT], shade: NAVY },
  { min: [ROOM.minX, ROOM.minY - RIM, 0], max: [ROOM.maxX, ROOM.minY, RIM_HEIGHT], shade: NAVY },
  { min: [-0.265, ROOM.minY, 0], max: [-0.235, 0.25, 0.12], shade: NAVY },
];

function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / length, v[1] / length, v[2] / length];
}

/** Where a ray enters a block, and through which face: the distance along the ray and the face's normal. */
function enter(block: Block, o: Vec3, d: Vec3): { t: number; axis: number; sign: number } | null {
  let near = -Infinity;
  let far = Infinity;
  let axis = 0;
  let sign = 0;
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-12) {
      if (o[k] < block.min[k] || o[k] > block.max[k]) return null;
      continue;
    }
    const a = (block.min[k] - o[k]) / d[k];
    const b = (block.max[k] - o[k]) / d[k];
    const first = Math.min(a, b);
    if (first > near) {
      near = first;
      axis = k;
      sign = d[k] > 0 ? -1 : 1;
    }
    far = Math.min(far, Math.max(a, b));
    if (near > far) return null;
  }
  return near > 1e-6 ? { t: near, axis, sign } : null;
}

function shadowed(point: Vec3): boolean {
  for (const block of BLOCKS) {
    // The light has no sideways lean, so a block can only shade floor that lies in line with it.
    if (point[0] < block.min[0] || point[0] > block.max[0]) continue;
    if (enter(block, point, LIGHT)) return true;
  }
  return false;
}

/** Light bounced back off the rest of the room: weak, and from the camera's side, so two walls in shade still differ. */
const FILL = normalize([-0.7, -0.25, 0.4]);

/** How bright a surface is: a little light from everywhere, the rest from the one lamp. */
function lit(shade: number, normal: Vec3, inShadow: boolean): number {
  const facing = normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2];
  const fill = normal[0] * FILL[0] + normal[1] * FILL[1] + normal[2] * FILL[2];
  return shade * (0.36 + 0.12 * Math.max(0, fill) + (inShadow ? 0 : 0.56 * Math.max(0, facing)));
}

/** The floor at (x, y): mat, printed dot, or dark patch. Returns how much light it sends back, 0 to 1. */
function floorShade(x: number, y: number): number {
  const along = Math.min(PATCH.bx, Math.max(PATCH.ax, x));
  if (Math.hypot(x - along, y - PATCH.y) < PATCH.r) return 0.11;
  // A dot every 10 cm, a bolder one every 50 cm.
  const gx = Math.round(x * 10);
  const gy = Math.round(y * 10);
  const bold = gx % 5 === 0 && gy % 5 === 0;
  if (Math.hypot(x - gx / 10, y - gy / 10) < (bold ? 0.0055 : 0.0035)) return bold ? 0.62 : 0.74;
  return 0.97;
}

/** The brightness one ray brings back, 0 to 1. */
function trace(o: Vec3, d: Vec3): number {
  let best = Infinity;
  let value = 0.7 + 0.1 * Math.max(0, d[2]); // the plain backdrop behind the arena
  for (const block of BLOCKS) {
    const hit = enter(block, o, d);
    if (!hit || hit.t >= best) continue;
    best = hit.t;
    const normal: Vec3 = [0, 0, 0];
    normal[hit.axis] = hit.sign;
    value = lit(block.shade, normal, false);
  }
  if (d[2] < 0) {
    const t = -o[2] / d[2];
    const x = o[0] + d[0] * t;
    const y = o[1] + d[1] * t;
    if (t < best && x > ROOM.minX && x < ROOM.maxX && y > ROOM.minY && y < ROOM.maxY) {
      value = lit(floorShade(x, y), [0, 0, 1], shadowed([x, y, 1e-4]));
    }
  }
  return value;
}

let cached: Uint8ClampedArray | null = null;

/** Rays across one pixel where something changes inside it: an edge is the average of what lies either side. */
const FINE = 4;

/** Brightness of every pixel of the frame, 0 to 255, row by row from the top-left. Worked out once, then kept. */
export function renderCameraFrame(): Uint8ClampedArray {
  if (cached) return cached;
  const { x, y, z, yaw, pitch, halfWidth } = CAMERA;
  const forward: Vec3 = [Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch)];
  const right: Vec3 = [Math.sin(yaw), -Math.cos(yaw), 0];
  const up: Vec3 = [-Math.cos(yaw) * Math.sin(pitch), -Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch)];
  const origin: Vec3 = [x, y, z];
  const halfHeight = (halfWidth * FRAME_HEIGHT) / FRAME_WIDTH;
  /** What the camera sees through the point (col, row) of the frame, both in pixels and not only whole ones. */
  const look = (col: number, row: number): number => {
    const u = ((col / FRAME_WIDTH) * 2 - 1) * halfWidth;
    const v = (1 - (row / FRAME_HEIGHT) * 2) * halfHeight;
    return trace(origin, normalize([forward[0] + u * right[0] + v * up[0], forward[1] + u * right[1] + v * up[1], forward[2] + u * right[2] + v * up[2]]));
  };

  // One ray through the middle of every pixel first.
  const rough = new Float32Array(FRAME_WIDTH * FRAME_HEIGHT);
  for (let row = 0; row < FRAME_HEIGHT; row++) {
    for (let col = 0; col < FRAME_WIDTH; col++) rough[row * FRAME_WIDTH + col] = look(col + 0.5, row + 0.5);
  }

  // Every sensor has a little noise: the same patch of floor never reads quite the same twice.
  const noise = createRng(41);
  const pixels = new Uint8ClampedArray(FRAME_WIDTH * FRAME_HEIGHT);
  for (let row = 0; row < FRAME_HEIGHT; row++) {
    for (let col = 0; col < FRAME_WIDTH; col++) {
      const here = rough[row * FRAME_WIDTH + col];
      // Where a pixel differs from a neighbour there is an edge near it, and it gets many rays instead of one.
      let edge = false;
      for (let dy = -1; dy <= 1 && !edge; dy++) {
        for (let dx = -1; dx <= 1 && !edge; dx++) {
          const c = Math.min(FRAME_WIDTH - 1, Math.max(0, col + dx));
          const r = Math.min(FRAME_HEIGHT - 1, Math.max(0, row + dy));
          edge = Math.abs(rough[r * FRAME_WIDTH + c] - here) > 0.02;
        }
      }
      let value = here;
      if (edge) {
        value = 0;
        for (let sy = 0; sy < FINE; sy++) for (let sx = 0; sx < FINE; sx++) value += look(col + (sx + 0.5) / FINE, row + (sy + 0.5) / FINE);
        value /= FINE * FINE;
      }
      // A lens is dimmer toward its corners.
      const dx = (col + 0.5) / FRAME_WIDTH - 0.5;
      const dy = ((row + 0.5) / FRAME_HEIGHT - 0.5) * (FRAME_HEIGHT / FRAME_WIDTH);
      const vignette = 1 - 0.55 * (dx * dx + dy * dy);
      pixels[row * FRAME_WIDTH + col] = Math.round(value * vignette * 255 + noise.gauss(2.2));
    }
  }
  cached = pixels;
  return pixels;
}

/**
 * The block of pixels the lesson zooms into: 16 across and 12 down, on the near edge of the dark patch.
 * Its top six rows are the patch, the seventh is the edge itself, and the bottom five are bare mat.
 */
export const CLOSE_UP = { col: 270, row: 288, cols: 16, rows: 12 };
