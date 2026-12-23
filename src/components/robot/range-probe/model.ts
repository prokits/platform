import { type Vec2, clamp } from "@/lib/math/vec";
import { type CompiledWorld, type Obstacle, castRay, compileWorld } from "@/lib/sim";

/**
 * What a distance sensor makes of a few things set out on a table, with no React in it.
 *
 * Two sensors look along +x from the same spot. The sonar sends a cone of sound, 15° each side, and hears only
 * what bounces straight back: a flat surface answers while it is within about 20° of square-on, a round post
 * always has a spot that faces the sensor, and a cushion swallows the sound. The laser is one thin beam that sees
 * whatever it lands on, except glass, which it passes through. The rules are those of `ultrasonic()` in the
 * simulator, kept per object here so the page can say which object answered.
 */

export type ProbeKind = "wall" | "post" | "glass" | "cushion" | "doorway";
export type Spot = "angled-wall" | "glass" | "cushion" | "thin-post" | "too-close";

/** One object on the table. `angle` turns a wall or a pane away from square-on to the sensor, rad. */
export type Thing = { id: string; kind: ProbeKind; x: number; y: number; angle: number };

/** The longest and shortest distances either sensor reports, m: the course rover's sensor, not the bare module's 4 m. */
export const RANGE_MAX = 2;
export const RANGE_MIN = 0.02;
/** Speed of sound in air at 20 °C, m/s. */
export const SOUND = 343;
export const HALF_CONE = (15 * Math.PI) / 180;
const MAX_INCIDENCE = (5 * Math.PI) / 180;
const RAYS = 31;

/** The table, m. The sensor looks from left to right along y = 0. */
export const TABLE = { minX: -0.4, maxX: 2.3, minY: -0.75, maxY: 0.75 };

export const WALL_LENGTH = 1.2;
export const GLASS_LENGTH = 0.4;
export const CUSHION = { deep: 0.22, wide: 0.3 };
/** A chair leg: 24 mm across. */
export const POST_RADIUS = 0.012;
/** The doorway: the clear gap between its posts' centres, the posts, and how far behind it the room's back wall is. */
export const DOOR = { gap: 0.5, post: 0.02, room: 0.45 };

type Material = "hard" | "glass" | "soft";
const MATERIAL: Record<ProbeKind, Material> = { wall: "hard", post: "hard", glass: "glass", cushion: "soft", doorway: "hard" };

/** What became of one ray of the sound cone. */
export type RayFate = "returned" | "bounced" | "absorbed" | "missed";
export type ProbeRay = {
  /** Direction, rad. */
  angle: number;
  /** How far it went before it met something, m (the maximum range when it met nothing). */
  distance: number;
  point: Vec2;
  /** Index of the thing it met, or -1. */
  thing: number;
  fate: RayFate;
  /** The direction the sound left the surface in, rad. */
  bounce: number;
};

export type Reading = {
  /** False when nothing came back: the sensor then reports its maximum. */
  echo: boolean;
  /** What the sensor reports, m. */
  distance: number;
  /** Index of the thing that answered, or -1. */
  thing: number;
  point: Vec2 | null;
};

export type Probe = {
  /** The sound cone, from its right edge to its left. */
  rays: ProbeRay[];
  sonar: Reading;
  laser: Reading;
  /** The nearest thing of any kind inside the cone: what a perfect sensor would report. */
  nearest: { distance: number; thing: number };
  /** The nearest thing of any kind on the laser's line. */
  ahead: { distance: number; thing: number };
  /** Blind spots on show right now. */
  spots: Spot[];
};

/** Milliseconds for sound to reach something `distance` metres away and come back. */
export const echoMs = (distance: number): number => ((2 * distance) / SOUND) * 1000;

const FAR = { minX: -100, maxX: 100, minY: -100, maxY: 100 };

function obstaclesOf(thing: Thing): Obstacle[] {
  const { x, y, angle } = thing;
  // A wall square-on to the sensor runs up the table; turning it by `angle` turns that line counter-clockwise.
  const along = { x: -Math.sin(angle), y: Math.cos(angle) };
  const span = (length: number): Obstacle => ({
    kind: "wall",
    a: { x: x - (along.x * length) / 2, y: y - (along.y * length) / 2 },
    b: { x: x + (along.x * length) / 2, y: y + (along.y * length) / 2 },
  });
  switch (thing.kind) {
    case "wall":
      return [span(WALL_LENGTH)];
    case "glass":
      return [span(GLASS_LENGTH)];
    case "post":
      return [{ kind: "circle", x, y, r: POST_RADIUS }];
    case "cushion":
      return [{ kind: "rect", x, y, w: CUSHION.deep, h: CUSHION.wide }];
    case "doorway": {
      const half = DOOR.gap / 2;
      return [
        { kind: "wall", a: { x, y: y + half }, b: { x, y: y + 3 } },
        { kind: "wall", a: { x, y: y - half }, b: { x, y: y - 3 } },
        // The door posts are round, so each always has a spot that faces the sensor.
        { kind: "circle", x, y: y + half, r: DOOR.post },
        { kind: "circle", x, y: y - half, r: DOOR.post },
        { kind: "wall", a: { x: x + DOOR.room, y: y - 3 }, b: { x: x + DOOR.room, y: y + 3 } },
      ];
    }
  }
}

const compile = (thing: Thing): CompiledWorld => compileWorld({ bounds: FAR, walled: false, obstacles: obstaclesOf(thing), start: { x: 0, y: 0, theta: 0 } });

type Met = { distance: number; point: Vec2; thing: number; incidence: number; bounce: number };

/** The first thing a ray meets among the compiled things, skipping those `skip` names. */
function meet(worlds: CompiledWorld[], things: Thing[], origin: Vec2, angle: number, skip?: Material): Met {
  let best: Met = { distance: RANGE_MAX, point: { x: origin.x + RANGE_MAX * Math.cos(angle), y: origin.y + RANGE_MAX * Math.sin(angle) }, thing: -1, incidence: 0, bounce: angle };
  for (let i = 0; i < worlds.length; i++) {
    if (skip && MATERIAL[things[i].kind] === skip) continue;
    const h = castRay(worlds[i], origin, angle, best.distance);
    if (h.hit && h.distance < best.distance) best = { distance: h.distance, point: h.point, thing: i, incidence: h.incidence, bounce: h.bounce };
  }
  return best;
}

/** Read both sensors from `sensor`, looking along +x. */
export function probe(things: Thing[], sensor: Vec2): Probe {
  const worlds = things.map(compile);
  const step = (2 * HALF_CONE) / (RAYS - 1);

  // Aim the nearest ray of the fan at the middle of every round thing inside the cone, so a thin post is not lost
  // between two rays. No ray moves by more than half a step.
  const aimed = new Array<number>(RAYS).fill(NaN);
  const reach = new Array<number>(RAYS).fill(Infinity);
  for (const cw of worlds) {
    for (const c of cw.circles) {
      const d = Math.hypot(c.x - sensor.x, c.y - sensor.y);
      if (d <= c.r || d - c.r >= RANGE_MAX || c.x <= sensor.x) continue;
      const bearing = Math.atan2(c.y - sensor.y, c.x - sensor.x);
      if (Math.abs(bearing) > HALF_CONE) continue;
      const i = Math.round((bearing + HALF_CONE) / step);
      if (d < reach[i]) {
        reach[i] = d;
        aimed[i] = bearing;
      }
    }
  }

  const rays: ProbeRay[] = [];
  let heard: ProbeRay | null = null;
  let nearest = { distance: RANGE_MAX, thing: -1 };
  for (let i = 0; i < RAYS; i++) {
    const angle = Number.isNaN(aimed[i]) ? -HALF_CONE + step * i : aimed[i];
    const m = meet(worlds, things, sensor, angle);
    let fate: RayFate = "missed";
    if (m.thing >= 0) {
      // The half-step allowance stops an echo slipping between two neighbouring rays.
      if (MATERIAL[things[m.thing].kind] === "soft") fate = "absorbed";
      else fate = m.incidence <= MAX_INCIDENCE + step / 2 ? "returned" : "bounced";
      if (m.distance < nearest.distance) nearest = { distance: m.distance, thing: m.thing };
    }
    const ray: ProbeRay = { angle, distance: m.distance, point: m.point, thing: m.thing, fate, bounce: m.bounce };
    rays.push(ray);
    if (fate === "returned" && (heard === null || ray.distance < heard.distance)) heard = ray;
  }
  const sonar: Reading = heard
    ? { echo: true, distance: clamp(heard.distance, RANGE_MIN, RANGE_MAX), thing: heard.thing, point: heard.point }
    : { echo: false, distance: RANGE_MAX, thing: -1, point: null };

  // The laser: one beam, and glass is not there for it.
  const beam = meet(worlds, things, sensor, 0, "glass");
  const laser: Reading =
    beam.thing >= 0 ? { echo: true, distance: clamp(beam.distance, RANGE_MIN, RANGE_MAX), thing: beam.thing, point: beam.point } : { echo: false, distance: RANGE_MAX, thing: -1, point: null };
  const front = meet(worlds, things, sensor, 0);
  const ahead = { distance: front.distance, thing: front.thing };

  const kind = (index: number): ProbeKind | null => (index >= 0 ? things[index].kind : null);
  const spots: Spot[] = [];
  if (nearest.thing >= 0 && nearest.distance < RANGE_MIN) spots.push("too-close");
  else {
    if (!sonar.echo && kind(nearest.thing) === "wall") spots.push("angled-wall");
    if (kind(ahead.thing) === "glass") spots.push("glass");
    if (kind(ahead.thing) === "cushion") spots.push("cushion");
    if (sonar.echo && kind(sonar.thing) === "post" && laser.thing !== sonar.thing) spots.push("thin-post");
  }
  return { rays, sonar, laser, nearest, ahead, spots };
}

/** How far a thing reaches toward the sensor from its centre, m, so it can be stopped at the sensor's face. */
function nearSide(thing: Thing): number {
  switch (thing.kind) {
    case "wall":
      return (Math.abs(Math.sin(thing.angle)) * WALL_LENGTH) / 2;
    case "glass":
      return (Math.abs(Math.sin(thing.angle)) * GLASS_LENGTH) / 2;
    case "cushion":
      return CUSHION.deep / 2;
    case "post":
      return POST_RADIUS;
    case "doorway":
      return DOOR.post;
  }
}

/** Keep a dragged thing on the table and in front of the sensor's face. It may come to within 5 mm, closer than either sensor can measure. */
export function keepOnTable(thing: Thing, sensorX: number): Thing {
  const tall = thing.kind === "wall" ? 0 : thing.kind === "glass" ? GLASS_LENGTH / 2 : thing.kind === "cushion" ? CUSHION.wide / 2 : 0.03;
  // A thing off to the side of the sensor may pass it; one in front of it stops at its face.
  // "To the side" leaves room for the rover the sensor rides on, which is 0.09 m to each side of the beam.
  const inFront = Math.abs(thing.y) < tall + 0.1 || thing.kind === "wall";
  const minX = inFront ? sensorX + nearSide(thing) + 0.005 : TABLE.minX + 0.1;
  return {
    ...thing,
    x: clamp(thing.x, minX, TABLE.maxX - 0.08),
    y: thing.kind === "wall" || thing.kind === "doorway" ? 0 : clamp(thing.y, TABLE.minY + tall + 0.03, TABLE.maxY - tall - 0.03),
  };
}

/** Where the objects start: one alone sits straight ahead; several start with a wall at the back and the rest set to the sides, out of the beam. */
export function setOut(kinds: ProbeKind[], distance: number, wallAngle = 0): Thing[] {
  const list = kinds.length > 0 ? kinds : (["wall"] as ProbeKind[]);
  if (list.includes("doorway")) return [{ id: "doorway", kind: "doorway", x: TABLE.maxX - DOOR.room, y: 0, angle: 0 }];
  if (list.length === 1) return [{ id: list[0], kind: list[0], x: distance, y: 0, angle: list[0] === "wall" || list[0] === "glass" ? wallAngle : 0 }];
  const side: Record<Exclude<ProbeKind, "wall" | "doorway">, Vec2> = { glass: { x: 0.95, y: 0.5 }, cushion: { x: 0.95, y: -0.5 }, post: { x: 0.5, y: 0.36 } };
  return list.map((kind, i) => {
    const id = `${kind}-${i}`;
    if (kind === "wall") return { id, kind, x: Math.max(distance, 1.6), y: 0, angle: wallAngle };
    const at = side[kind as keyof typeof side];
    return { id, kind, x: at.x, y: at.y, angle: 0 };
  });
}

/**
 * The first whole degree away from square-on at which the sonar stops hearing thing `index`, a wall, when it is
 * turned the way `sign` says. Null when the echo never goes within 89°.
 */
export function echoLostAt(things: Thing[], index: number, sensor: Vec2, sign: 1 | -1 = 1): number | null {
  for (let degrees = 1; degrees < 90; degrees++) {
    const turned = things.map((t, i) => (i === index ? { ...t, angle: (sign * degrees * Math.PI) / 180 } : t));
    if (!probe(turned, sensor).sonar.echo) return degrees;
  }
  return null;
}
