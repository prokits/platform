/**
 * The scene library: every named level a code lab can run in.
 * Pure data and geometry, shared by the worker (physics) and the UI (drawing).
 *
 * Reference rover: 9 cm body radius, 14 cm wheel base, 0.5 m/s at full command, 2 m range sensor.
 * Everything is in metres, +x right, +y up.
 */
import type { Vec2 } from "@/lib/math/vec";
import { type Behaviour, CARGO, DEFAULT_ROVER, OPEN_CLEARANCE, type Obstacle, OpenFloor, PAYLOAD, type Pose, REALISTIC, type RoverNoise, type RoverParams, TRACK_SEEDS, type World, compileWorld, discCollides, dropAt, insideSolid, packWorld, room, standing, streamFor, trackWorld, vacuumRoom, worldAt, building } from "@/lib/sim";
import { BENCH_ARM, ITEMS, contacts } from "@/lib/sim/bench-arm";
import { benchOf } from "./arm-bench";
import { COURSE_SCENES, COURSE_SCENE_SUMMARIES, SHELF, buildingScene, trackScene, vacuumScene } from "./course-scenes";
import { MAP_CELL } from "./lesson-map";
import { type AppearingBox, type ArmScene, type BenchScene, type CheckSpec, DEFAULT_SEED, type LabKind, type LabVariant, type LabWorld, type MotorScene, type NoiseInput, type ProgramKind, type PythonScene, type RoverInput, type RoverScene, type Scene, type SceneInput, type SceneView, isBench } from "./types";

const PI = Math.PI;

/** Points along a circular arc, for building tape paths. */
function arc(cx: number, cy: number, r: number, from: number, to: number, steps = 10): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    out.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return out;
}

/** A closed rounded rectangle, counter-clockwise, starting on the bottom edge. */
function roundedLoop(halfW: number, halfH: number, r: number): Vec2[] {
  return [
    ...arc(halfW - r, -halfH + r, r, -PI / 2, 0),
    ...arc(halfW - r, halfH - r, r, 0, PI / 2),
    ...arc(-halfW + r, halfH - r, r, PI / 2, PI),
    ...arc(-halfW + r, -halfH + r, r, PI, (3 * PI) / 2),
  ];
}

/** An S-bend: flat, a smooth climb of 2·amp over 2·half metres, flat again. */
function sBend(x0: number, x1: number, half: number, amp: number): Vec2[] {
  const out: Vec2[] = [{ x: x0, y: -amp }];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const x = -half + (2 * half * i) / steps;
    out.push({ x, y: amp * Math.sin((PI * x) / (2 * half)) });
  }
  out.push({ x: x1, y: amp });
  return out;
}

const wall = (ax: number, ay: number, bx: number, by: number): Obstacle => ({ kind: "wall", a: { x: ax, y: ay }, b: { x: bx, y: by } });

/* -------------------------------------------------------------------------- */
/*  Rover                                                                     */
/* -------------------------------------------------------------------------- */

const openFloor: RoverScene = {
  kind: "rover",
  title: "Open floor",
  world: {
    bounds: room(3.2, 2),
    obstacles: [],
    start: { x: -0.6, y: -0.5, theta: 0 },
  },
};

const corridor: RoverScene = {
  kind: "rover",
  title: "Corridor",
  world: {
    bounds: room(3.6, 1.6),
    // Two solid blocks leave a 60 cm wide passage down the middle.
    obstacles: [
      { kind: "rect", x: 0, y: 0.55, w: 3.6, h: 0.5 },
      { kind: "rect", x: 0, y: -0.55, w: 3.6, h: 0.5 },
    ],
    goals: [{ id: "end", x: 1.45, y: 0, r: 0.2, label: "End" }],
    start: { x: -1.5, y: 0, theta: 0 },
  },
};

const wallStop: RoverScene = {
  kind: "rover",
  title: "Wall stop",
  world: {
    bounds: room(3.2, 1.6),
    // The wall's face is at x = 1.2. The stop zone puts the rover's nose 30 cm short of it.
    obstacles: [{ kind: "rect", x: 1.3, y: 0, w: 0.2, h: 1.2, label: "Wall" }],
    goals: [{ id: "stop", x: 0.81, y: 0, r: 0.08, label: "Stop here" }],
    start: { x: -1.25, y: 0, theta: 0 },
  },
};

const squareCourse: RoverScene = {
  kind: "rover",
  title: "Square course",
  world: {
    bounds: room(2.4, 2.4),
    obstacles: [{ kind: "rect", x: 0, y: 0, w: 0.4, h: 0.4 }],
    goals: [
      { id: "a", x: -0.6, y: -0.6, r: 0.14, label: "A" },
      { id: "b", x: 0.6, y: -0.6, r: 0.14, label: "B" },
      { id: "c", x: 0.6, y: 0.6, r: 0.14, label: "C" },
      { id: "d", x: -0.6, y: 0.6, r: 0.14, label: "D" },
    ],
    start: { x: -0.6, y: -0.6, theta: 0 },
  },
};

const slalom: RoverScene = {
  kind: "rover",
  title: "Slalom",
  world: {
    bounds: room(3.6, 1.8),
    obstacles: [
      { kind: "circle", x: -0.75, y: 0, r: 0.07 },
      { kind: "circle", x: 0, y: 0, r: 0.07 },
      { kind: "circle", x: 0.75, y: 0, r: 0.07 },
    ],
    goals: [
      { id: "gate-1", x: -0.75, y: 0.4, r: 0.16, label: "1" },
      { id: "gate-2", x: 0, y: -0.4, r: 0.16, label: "2" },
      { id: "gate-3", x: 0.75, y: 0.4, r: 0.16, label: "3" },
      { id: "finish", x: 1.45, y: 0, r: 0.18, label: "Finish" },
    ],
    start: { x: -1.45, y: 0, theta: 0 },
  },
};

const lineLoop: RoverScene = {
  kind: "rover",
  title: "Line loop",
  world: {
    bounds: room(3.2, 2.2),
    obstacles: [],
    tapes: [{ points: roundedLoop(1.05, 0.65, 0.4), width: 0.03, closed: true }],
    // The finish sits just behind the start, so the only honest way into it is all the way round.
    goals: [
      { id: "halfway", x: 0, y: 0.65, r: 0.15, label: "Halfway" },
      { id: "finish", x: -0.55, y: -0.65, r: 0.12, label: "Finish" },
    ],
    start: { x: -0.2, y: -0.65, theta: 0 },
  },
};

const lineSCurve: RoverScene = {
  kind: "rover",
  title: "Line S-curve",
  world: {
    bounds: room(3.4, 2),
    obstacles: [],
    tapes: [{ points: sBend(-1.45, 1.45, 0.7, 0.5), width: 0.03 }],
    goals: [{ id: "finish", x: 1.35, y: 0.5, r: 0.15, label: "Finish" }],
    start: { x: -1.35, y: -0.5, theta: 0 },
  },
};

/**
 * A 5 × 3 grid of 50 cm cells. The way through:
 * east, north, north, east, south, south, east, north, east, north.
 * Three dead ends keep a wall-follower honest.
 */
const mazeSimple: RoverScene = {
  kind: "rover",
  title: "Simple maze",
  scanner: 36,
  world: {
    bounds: { minX: -1.25, maxX: 1.25, minY: -0.75, maxY: 0.75 },
    obstacles: [
      wall(-0.25, -0.75, -0.25, 0.25),
      wall(-0.75, -0.25, -0.75, 0.75),
      wall(0.25, -0.25, 0.25, 0.75),
      wall(0.25, 0.25, 0.75, 0.25),
      wall(0.75, -0.25, 1.25, -0.25),
    ],
    goals: [{ id: "exit", x: 1, y: 0.5, r: 0.15, label: "Exit" }],
    start: { x: -1, y: -0.5, theta: 0 },
  },
};

const parking: RoverScene = {
  kind: "rover",
  title: "Parking",
  world: {
    bounds: room(3.2, 2),
    // Parked vehicles along the top wall. The free bay is 42 cm wide, between x = -0.01 and x = 0.41.
    obstacles: [
      { kind: "rect", x: -0.82, y: 0.72, w: 0.26, h: 0.44 },
      { kind: "rect", x: -0.14, y: 0.72, w: 0.26, h: 0.44 },
      { kind: "rect", x: 0.54, y: 0.72, w: 0.26, h: 0.44 },
      { kind: "rect", x: 1.22, y: 0.72, w: 0.26, h: 0.44 },
    ],
    goals: [{ id: "bay", x: 0.2, y: 0.72, r: 0.1, label: "Bay" }],
    start: { x: -1.2, y: -0.2, theta: 0 },
  },
};

const obstacleField: RoverScene = {
  kind: "rover",
  title: "Obstacle field",
  scanner: 36,
  world: {
    bounds: room(3.6, 2.2),
    obstacles: [
      { kind: "circle", x: -0.7, y: 0.05, r: 0.18 },
      { kind: "rect", x: 0, y: -0.45, w: 0.35, h: 0.35, angle: 0.4 },
      { kind: "circle", x: 0.1, y: 0.5, r: 0.15 },
      { kind: "rect", x: 0.8, y: 0.15, w: 0.3, h: 0.5, angle: -0.3 },
      { kind: "circle", x: -0.3, y: -0.75, r: 0.12 },
      { kind: "circle", x: 0.9, y: -0.6, r: 0.14 },
      { kind: "rect", x: -0.9, y: 0.7, w: 0.4, h: 0.2, angle: 0.2 },
    ],
    goals: [{ id: "goal", x: 1.5, y: 0, r: 0.18, label: "Goal" }],
    start: { x: -1.5, y: 0, theta: 0 },
  },
};

/* -------------------------------------------------------------------------- */
/*  Arm: chapter 9's bench, seen from the side                                */
/* -------------------------------------------------------------------------- */

/** The whole bench: the table from end to end, and as high as the hand goes. */
const WHOLE_BENCH: SceneView = { x: [-0.47, 0.47], y: [-0.17, 0.37] };

const armBench: BenchScene = { kind: "arm", bench: "arm-bench", title: "Arm bench", view: WHOLE_BENCH };

const sortingBench: BenchScene = { kind: "arm", bench: "sorting-bench", title: "Sorting bench", feed: { seed: 1 }, view: WHOLE_BENCH };

/* -------------------------------------------------------------------------- */
/*  Arm: an older two-link arm seen from above, working on a table top        */
/* -------------------------------------------------------------------------- */

const ARM = {
  links: [0.3, 0.25],
  limits: [
    [-0.35, PI + 0.35],
    [-2.6, 2.6],
  ] as [number, number][],
  // Folded, tip near (0.03, 0.38).
  start: [2.2, -1.6],
  view: { x: [-0.62, 0.62], y: [-0.14, 0.62] } as { x: [number, number]; y: [number, number] },
};

const reachTargets: ArmScene = {
  kind: "arm",
  title: "Reach the targets",
  ...ARM,
  objects: [],
  zones: [],
  targets: [
    { id: "t1", x: 0.35, y: 0.25, r: 0.025, label: "1" },
    { id: "t2", x: -0.2, y: 0.42, r: 0.025, label: "2" },
    { id: "t3", x: -0.38, y: 0.12, r: 0.025, label: "3" },
  ],
};

const pickAndPlace: ArmScene = {
  kind: "arm",
  title: "Pick and place",
  ...ARM,
  objects: [{ id: "block", x: 0.3, y: 0.3, r: 0.03, label: "Block", tone: "blue" }],
  zones: [{ id: "tray", x: -0.32, y: 0.28, r: 0.075, label: "Tray" }],
  targets: [],
};

/* -------------------------------------------------------------------------- */
/*  Motor                                                                     */
/* -------------------------------------------------------------------------- */

const positionStep: MotorScene = {
  kind: "motor",
  title: "Position step",
  mode: "position",
  params: { gain: 2.2, tau: 0.25, maxInput: 12, deadband: 0, load: 0 },
  target: 2,
  tolerance: 0.05,
  duration: 4,
};

const speedStep: MotorScene = {
  kind: "motor",
  title: "Speed step",
  mode: "speed",
  params: { gain: 2.2, tau: 0.25, maxInput: 12, deadband: 0, load: 0 },
  target: 12,
  tolerance: 0.5,
  duration: 3,
};

const armWithGravity: MotorScene = {
  kind: "motor",
  title: "Lifting a weight",
  mode: "position",
  // A constant load of 2 V worth of torque: a proportional controller alone settles short of the target.
  params: { gain: 2.2, tau: 0.25, maxInput: 12, deadband: 0, load: 2 },
  target: 1.5,
  tolerance: 0.03,
  duration: 5,
  visual: "weight",
};

/**
 * Lessons 5.5 and 5.6. The package lift of chapter 2 as a motor to control: the motor winds a cord onto a 2 cm
 * spool, so the platform rises 2 cm for each radian, and the lab says its angle as a height in centimetres. The
 * driver gives 6 V at most. The mark is 10 cm up (5 rad), and within 2 mm of it counts as there.
 */
const liftEmpty: MotorScene = {
  kind: "motor",
  title: "The lift",
  mode: "position",
  params: { gain: 2.2, tau: 0.25, maxInput: 6, deadband: 0, load: 0 },
  target: 5,
  targetLabel: "10 cm shelf",
  tolerance: 0.1,
  duration: 3,
  visual: "spool",
  shown: { name: "height", unit: "cm", scale: 2 },
};

/** The same lift with the package on it: a load that pulls down all the time, as much as 1.5 V of the motor's effort. */
const liftPackage: MotorScene = {
  ...liftEmpty,
  title: "The lift, with the package",
  params: { ...liftEmpty.params, load: 1.5 },
  duration: 4,
};

/* -------------------------------------------------------------------------- */
/*  Registry                                                                  */
/* -------------------------------------------------------------------------- */

export const SCENES = {
  "open-floor": openFloor,
  corridor,
  "wall-stop": wallStop,
  "square-course": squareCourse,
  slalom,
  "line-loop": lineLoop,
  "line-s-curve": lineSCurve,
  "maze-simple": mazeSimple,
  parking,
  "obstacle-field": obstacleField,
  "arm-bench": armBench,
  "sorting-bench": sortingBench,
  "reach-targets": reachTargets,
  "pick-and-place": pickAndPlace,
  "position-step": positionStep,
  "speed-step": speedStep,
  "arm-with-gravity": armWithGravity,
  "lift-empty": liftEmpty,
  "lift-package": liftPackage,
  // The rooms the course's lessons name: see course-scenes.ts.
  ...COURSE_SCENES,
} satisfies Record<string, Scene>;

export type SceneName = keyof typeof SCENES;

export const SCENE_NAMES = Object.keys(SCENES) as SceneName[];

/** One line about each scene, for the playground's picker and the authoring docs. */
export const SCENE_SUMMARIES: Record<SceneName, string> = {
  "open-floor": "An empty room, 3.2 m by 2 m. Nothing to hit but the walls.",
  corridor: "A straight passage 60 cm wide, with a goal at the far end.",
  "wall-stop": "A wall straight ahead, and a small circle to stop in, 30 cm short of it.",
  "square-course": "Four corners, 1.2 m apart, round a pillar. The rover starts on corner A.",
  slalom: "Three posts in a row. Weave through the gates on alternate sides.",
  "line-loop": "A loop of dark tape. The finish is just behind the start, so the way in is all the way round.",
  "line-s-curve": "Dark tape that swings through an S-bend to a finish circle.",
  "maze-simple": "A small maze of 50 cm cells with three dead ends. This rover has a 360° scanner.",
  parking: "A row of parked vehicles along the far wall, with one free bay 42 cm wide.",
  "obstacle-field": "Scattered boxes and posts between the rover and a goal. This rover has a 360° scanner.",
  "arm-bench": "A two-link arm beside a table, seen from the side, with a gripper that hangs straight down.",
  "sorting-bench": "The same arm, with a feeder that brings boxes and cans to a pad on the right, and a red, a blue and a yellow bin on the left.",
  "reach-targets": "An older two-link arm on a table top, seen from above, with three points to touch.",
  "pick-and-place": "The arm seen from above, with a block to pick up and a tray to put it in.",
  "position-step": "A motor with nothing on its shaft. Turn it to 2 rad and hold it there.",
  "speed-step": "The same motor. Bring it to 12 rad/s and hold that speed.",
  "arm-with-gravity": "The motor lifts a weight that pulls back all the time. Hold 1.5 rad.",
  "lift-empty": "The package lift: a motor winds a platform up beside a ruler, 2 cm for each radian, with 6 V at most. Raise it to the 10 cm shelf.",
  "lift-package": "The same lift with the package on it, which pulls down as hard as 1.5 V of the motor's effort.",
  ...COURSE_SCENE_SUMMARIES,
};

const DEFAULT_SCENE: Record<LabKind, SceneName> = {
  rover: "open-floor",
  arm: "arm-bench",
  motor: "position-step",
};

export function sceneNamesFor(kind: LabKind): SceneName[] {
  return SCENE_NAMES.filter((name) => SCENES[name].kind === kind);
}

const WORLD_KEYS = ["bounds", "walled", "obstacles", "tapes", "goals", "drops", "start"] as const;

export class SceneError extends Error {}

/**
 * Turn what the author wrote into a complete scene.
 * Throws a SceneError with a message meant for the author when the input cannot work.
 * `from`, when given, is what an object without `base` changes (a variant changes its lab's scene); otherwise that
 * is the plainest preset of the kind.
 */
/** Tracks made from a seed, kept: making one runs the reference follower round it to find its par. */
/**
 * Pool seeds on which a follower with no D term meets par at some gain (kp 3.5 to 5, by 3% to 5% over the
 * reference's first lap). A race is won by taming the weave, so its tracks are not drawn from these.
 */
const P_ONLY_MEETS_PAR: readonly number[] = [3, 8, 16, 20, 23, 30];

/** The seeds a race draws its tracks from: the course's pool of generated tracks, less those a P-only follower can pass. */
export const RACE_SEEDS: readonly number[] = TRACK_SEEDS.filter((seed) => !P_ONLY_MEETS_PAR.includes(seed));

const generated = new Map<number, RoverScene | null>();

/**
 * The scene of a generated track, by name: "track-12" is the track `trackWorld(12)` makes, with the cargo rover on
 * it and its par worked out. Null for a name that is not one, or a seed that makes no track.
 */
export function generatedTrack(name: string): RoverScene | null {
  const match = /^track-(\d{1,9})$/.exec(name);
  if (!match) return null;
  const seed = Number(match[1]);
  if (!generated.has(seed)) {
    const track = trackWorld(seed);
    generated.set(seed, track ? { ...trackScene(`Race track ${seed}`, track, true), track: { ...trackScene("", track).track!, seed } } : null);
  }
  return generated.get(seed) ?? null;
}

/**
 * The seeds a robot-vacuum project draws its rooms from (lesson 6.5). Of the rooms `vacuumRoom` makes from seeds 1
 * to 80, these are the 55 on which the lesson's reference vacuum covers 80% of the floor within 600 s, is never
 * stuck for 20 s and never falls, five times out of five: with the lab's own random numbers and with seeds 1 to 4.
 * A room the reference passes only some of the time is one a good program can lose by luck, so it is left out.
 * `scripts/test-deciding.mjs --pool` runs the reference through every one of them.
 */
export const ROOM_SEEDS: readonly number[] = [
  3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 16, 18, 20, 21, 22, 23, 25, 26, 27, 28, 29, 30, 32, 33, 34, 35, 38, 39, 40, 41, 44, 45, 47, 48, 50, 51, 52, 57, 59, 60, 61, 62, 64, 66, 68, 69, 72,
  73, 75, 76, 77, 78, 79, 80,
];

const rooms = new Map<number, RoverScene | null>();

/**
 * The scene of a generated room, by name: "vacuum-room-12" is the room `vacuumRoom(12)` makes, with chapter 6's
 * rover in it. Null for a name that is not one, or a seed that makes no room.
 */
export function generatedRoom(name: string): RoverScene | null {
  const match = /^vacuum-room-(\d{1,9})$/.exec(name);
  if (!match) return null;
  const seed = Number(match[1]);
  if (!rooms.has(seed)) {
    const world = vacuumRoom(seed);
    rooms.set(seed, world ? vacuumScene(`Generated room ${seed}`, world) : null);
  }
  return rooms.get(seed) ?? null;
}

const buildings = new Map<number, RoverScene | null>();

/**
 * The scene of a generated building, by name: "building-12" is the building `building(12)` makes, with chapter 11's
 * delivery rover in it. Null for a name that is not one, or a seed that makes no building.
 */
export function generatedBuilding(name: string): RoverScene | null {
  const match = /^building-(\d{1,9})$/.exec(name);
  if (!match) return null;
  const seed = Number(match[1]);
  if (!buildings.has(seed)) {
    const made = building(seed);
    buildings.set(seed, made ? buildingScene(seed, made) : null);
  }
  return buildings.get(seed) ?? null;
}

/** A lab with no robot has nowhere to be: this stands where other labs have a scene. */
const NUMBERS: PythonScene = { kind: "python", title: "Console" };

export function resolveScene(kind: ProgramKind, input: SceneInput | undefined, from?: Scene): Scene {
  if (kind === "python") {
    if (input !== undefined) throw new SceneError('A lab with kind="python" has no robot, so it has no `scene`. Leave it out.');
    return NUMBERS;
  }
  if (input === undefined) return from ?? SCENES[DEFAULT_SCENE[kind]];
  if (typeof input === "string") {
    const preset = (SCENES as Record<string, Scene>)[input] ?? generatedTrack(input) ?? generatedRoom(input) ?? generatedBuilding(input);
    if (!preset) throw new SceneError(`There is no scene called "${input}". The ${kind} scenes are: ${sceneNamesFor(kind).join(", ")}.`);
    if (preset.kind !== kind) throw new SceneError(`The scene "${input}" is a ${preset.kind} scene, but this lab's kind is "${kind}".`);
    return preset;
  }
  if (kind !== "rover" && ((input as { start?: unknown }).start === "random" || ["pickup", "appear", "shelf", "map"].some((key) => (input as Record<string, unknown>)[key] !== undefined))) {
    throw new SceneError('start: "random", pickup, appear, shelf and map are about a rover\'s room. This lab has none.');
  }
  const { base, ...rest } = input as { base?: string } & Record<string, unknown>;
  const start = base === undefined && from ? from : resolveScene(kind, base ?? DEFAULT_SCENE[kind]);
  // A scene built from nothing but a few goals should not inherit a preset's name. One built on a named scene keeps it.
  const untitled = base === undefined && !from && (rest as { title?: string }).title === undefined;
  if (start.kind === "rover") {
    const { appear, shelf, map, ...overrides } = rest as Partial<Omit<RoverScene, "rover" | "map">> &
      Partial<World> & { world?: Partial<World>; rover?: RoverInput; appear?: AppearingBox | AppearingBox[]; shelf?: boolean; map?: boolean | { cell: number } };
    const world: World = { ...start.world, ...(overrides.world ?? {}) };
    const scene: Record<string, unknown> = { ...start };
    let named: RoverInput | undefined;
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined || key === "world") continue;
      if (key === "start") {
        if (typeof value === "string" && value !== "random") throw new SceneError(`start is a pose, { x, y, theta }, or "random". It is "${value}".`);
        if (value === "random") scene.randomStart = true;
        else {
          delete scene.randomStart;
          world.start = value as World["start"];
        }
      } else if ((WORLD_KEYS as readonly string[]).includes(key)) (world as Record<string, unknown>)[key] = value;
      else if (key === "rover") {
        // An object replaces what the scene had, as it always did. A rover with a name goes on top of it.
        if (typeof value !== "string") scene.rover = value;
        else named = value as RoverInput;
      }
      else if (key === "noise") scene.noise = noiseOf(value as NoiseInput);
      else scene[key] = value;
    }
    if (untitled) scene.title = "Custom scene";
    if (map !== undefined) withMap(scene, map);
    if (shelf !== undefined) withShelf(scene, world, shelf);
    if (appear !== undefined) world.obstacles = [...standing(world).obstacles, ...appearing(appear, world)];
    // A start and a pickup drawn at random stand somewhere from the first: the run's own seed moves them (`placed`).
    const made = drawn(withRover({ ...(scene as RoverScene), kind: "rover", world }, named), DEFAULT_SEED);
    checkStart(made);
    return made;
  }
  if (isBench(start)) return benchScene(start, rest);
  const merged = { ...start, ...rest, kind: start.kind } as Scene;
  if (untitled) merged.title = "Custom scene";
  if (merged.kind === "motor" && merged.shown !== undefined) {
    const { name, unit, scale } = merged.shown;
    if (typeof name !== "string" || !/^[a-z][a-z0-9_]*$/i.test(name) || typeof unit !== "string" || !(scale > 0)) {
      throw new SceneError('`shown` says the motor\'s angle another way and needs all three parts: a name in one word, a unit, and a scale above zero, as in { name: "height", unit: "cm", scale: 2 }.');
    }
    if (["angle", "speed", "input"].includes(name)) throw new SceneError(`\`shown\` cannot be called "${name}": the motor already has a signal of that name.`);
    if (merged.mode !== "position") throw new SceneError('`shown` says the angle another way, so it needs a scene with mode: "position".');
  }
  if (merged.kind === "arm" && !isBench(merged)) {
    if (merged.links.length !== merged.start.length || merged.links.length !== merged.limits.length) {
      throw new SceneError("An arm scene needs one start angle and one [min, max] limit for every link.");
    }
  }
  return merged;
}

/** What a lesson may change on a bench, by name. */
const BENCH_KEYS = ["title", "start", "pad", "items", "holding", "feed", "view"] as const;
const pair = (value: unknown): value is [number, number] => Array.isArray(value) && value.length === 2 && value.every((one) => typeof one === "number" && Number.isFinite(one));
const KINDS = Object.keys(ITEMS).join(", ");
const COLOURS = ["red", "blue", "yellow"];

/** A bench with a lesson's changes on it. Whatever could not stand there is a mistake in the lesson, said where the lab would be. */
function benchScene(start: BenchScene, changes: Record<string, unknown>): BenchScene {
  const odd = Object.keys(changes).find((key) => changes[key] !== undefined && !(BENCH_KEYS as readonly string[]).includes(key));
  if (odd) throw new SceneError(`The arm bench has no "${odd}". A lesson can set ${BENCH_KEYS.slice(0, -1).join(", ")} and view on it.${["links", "limits", "objects", "zones", "targets"].includes(odd) ? ' That belongs to the arm seen from above: base: "reach-targets".' : ""}`);
  const scene: BenchScene = { ...start };
  for (const key of BENCH_KEYS) if (changes[key] !== undefined) (scene as Record<string, unknown>)[key] = changes[key];

  const { table, limits } = BENCH_ARM;
  if (scene.start !== undefined) {
    if (!pair(scene.start)) throw new SceneError("The bench's start is two joint angles in radians, the shoulder's and the elbow's: start: [1.571, -1.571].");
    scene.start.forEach((angle, i) => {
      const [low, high] = limits[i];
      if (angle < low - 1e-9 || angle > high + 1e-9) throw new SceneError(`The arm cannot start with its ${i === 0 ? "shoulder" : "elbow"} at ${angle}: it turns from ${low.toFixed(2)} to ${high.toFixed(2)} rad.`);
    });
  }
  if (scene.pad !== undefined && !pair(scene.pad)) throw new SceneError("The bench's pad is where the hand should go, in metres from the shoulder: pad: [0.2, 0.15].");
  if (scene.items !== undefined) {
    if (!Array.isArray(scene.items)) throw new SceneError('The bench\'s items are a list, each with a kind and an x: items: [{ kind: "box", colour: "red", x: 0.23 }].');
    for (const item of scene.items) {
      if (!ITEMS[item?.kind]) throw new SceneError(`There is no item called "${String(item?.kind)}". The items are ${KINDS}.`);
      if (item.colour !== undefined && !COLOURS.includes(item.colour)) throw new SceneError(`An item is ${COLOURS.slice(0, -1).join(", ")} or yellow, not "${String(item.colour)}".`);
      const half = ITEMS[item.kind].width / 2;
      if (typeof item.x !== "number" || item.x - half < table.minX || item.x + half > table.maxX) throw new SceneError(`The ${item.kind} needs an x on the table, from ${table.minX + half} to ${table.maxX - half}. It is ${String(item.x)}.`);
    }
  }
  if (scene.holding !== undefined) {
    if (!ITEMS[scene.holding]) throw new SceneError(`The arm cannot hold a "${String(scene.holding)}". The items are ${KINDS}.`);
    if (ITEMS[scene.holding].fixed) throw new SceneError(`The ${scene.holding} is fixed to the table, so the arm cannot start with it in its fingers.`);
  }
  if (scene.feed !== undefined) {
    if (scene.bench !== "sorting-bench") throw new SceneError('Only "sorting-bench" has a feeder. Leave `feed` out, or start from base: "sorting-bench".');
    const { seed, count = 10, bottle } = scene.feed ?? {};
    if (!Number.isInteger(seed)) throw new SceneError("A feed needs a seed, a whole number that decides which items come: feed: { seed: 1 }.");
    if (!Number.isInteger(count) || count < 1 || count > 40) throw new SceneError("A feed brings from 1 to 40 items: feed: { seed: 1, count: 10 }.");
    if (bottle !== undefined && (!Number.isInteger(bottle) || bottle < 1 || bottle > count)) throw new SceneError(`bottle says which of the ${count} items is the bottle, counting from 1.`);
  }
  if (!pair(scene.view?.x) || !pair(scene.view?.y) || !(scene.view.x[1] > scene.view.x[0]) || !(scene.view.y[1] > scene.view.y[0])) throw new SceneError("view is the part of the bench to show, in metres: view: { x: [-0.1, 0.45], y: [-0.17, 0.37] }.");
  const bench = benchOf(scene);
  const touching = contacts(bench, bench.start, scene.holding ?? "open")[0];
  if (touching) throw new SceneError(`The arm starts with its ${touching.part === "held item" ? scene.holding : touching.part} touching ${touching.with}. Move its start, or what is in its way.`);
  return scene;
}

/** `map: true` gives the program a map of the room in cells of 10 cm, `{ cell: 0.05 }` one in cells of that size, `false` none. */
function withMap(scene: Record<string, unknown>, map: boolean | { cell: number }): void {
  if (map === false) {
    delete scene.map;
    return;
  }
  const cell = map === true ? MAP_CELL : map?.cell;
  if (!(typeof cell === "number" && cell >= 0.02 && cell <= 1)) throw new SceneError("A scene's map is true, or { cell: 0.1 } with the size of a cell in metres, from 0.02 to 1.");
  scene.map = { cell };
}

/** The package on the flat's bookshelf and the goal beside it, put there or taken away. */
function withShelf(scene: Record<string, unknown>, world: World, shelf: boolean): void {
  const goals = (world.goals ?? []).filter((goal) => goal.id !== SHELF.goal.id);
  const items = ((scene.items as RoverScene["items"]) ?? []).filter((item) => item.id !== SHELF.item.id);
  if (shelf && !world.obstacles.some((o) => o.label === SHELF.on)) throw new SceneError("shelf: true puts the package on the bookshelf of `plan-flat`, and this scene has no bookshelf.");
  world.goals = shelf ? [...goals, SHELF.goal] : goals;
  if (shelf || items.length > 0) scene.items = shelf ? [...items, SHELF.item] : items;
  else delete scene.items;
}

/** Boxes that somebody puts down while the program runs, as obstacles that are not there until then. */
function appearing(input: AppearingBox | AppearingBox[], world: World): Obstacle[] {
  const b = world.bounds;
  return (Array.isArray(input) ? input : [input]).map((box) => {
    const { at, x, y, w, h } = box ?? {};
    if (![at, x, y, w, h].every((value) => typeof value === "number" && Number.isFinite(value)) || at < 0 || !(w > 0 && h > 0)) {
      throw new SceneError("A box that appears needs a time in seconds, 0 or more, its middle and its size in metres: appear: { at: 3, x: -0.25, y: 0.25, w: 0.2, h: 0.2 }.");
    }
    if (x - w / 2 < b.minX - 1e-9 || x + w / 2 > b.maxX + 1e-9 || y - h / 2 < b.minY - 1e-9 || y + h / 2 > b.maxY + 1e-9) throw new SceneError(`The box that appears at (${x}, ${y}) does not fit inside the room (x from ${b.minX} to ${b.maxX}, y from ${b.minY} to ${b.maxY}).`);
    return { kind: "rect", x, y, w, h, label: "Box", appears: at };
  });
}

/** The scene with what it leaves to chance drawn from a seed: where the rover starts, and where it is set down after a pickup. */
function drawn(scene: RoverScene, seed: number): RoverScene {
  let made = scene;
  const place = (world: World, purpose: string, what: string): Pose => {
    const pose = new OpenFloor(world).pose(streamFor(seed, purpose));
    if (!pose) throw new SceneError(`${what} on open floor, ${OPEN_CLEARANCE} m from anything, and this room has none.`);
    return pose;
  };
  if (made.randomStart) made = { ...made, world: { ...made.world, start: place(worldAt(made.world, 0), "start", 'start: "random" sets the rover down') } };
  const pickup = made.pickup;
  if (pickup) {
    if (!(typeof pickup.at === "number" && pickup.at >= 0)) throw new SceneError("A pickup needs a time in seconds, 0 or more: { at: 30 }.");
    const then = worldAt(made.world, pickup.at);
    if (!pickup.to || pickup.random) made = { ...made, pickup: { at: pickup.at, to: place(then, "pickup", "A pickup sets the rover down"), random: true } };
    else if (!new OpenFloor(then, roverParams(made).bodyRadius).isOpen(pickup.to.x, pickup.to.y)) {
      throw new SceneError(`The pickup sets the rover down at (${pickup.to.x}, ${pickup.to.y}), where its body overlaps a wall, an obstacle or a drop.`);
    }
  }
  return made;
}

/**
 * A world with its random start and pickup drawn from its own seed. Everything that makes worlds comes through here,
 * so the page and the worker agree on where the rover is before a run, and the same seed is the same place everywhere.
 */
export function placed(world: LabWorld): LabWorld {
  const { scene } = world;
  if (scene.kind !== "rover" || (!scene.randomStart && !scene.pickup)) return world;
  return { ...world, scene: drawn(scene, world.seed ?? DEFAULT_SEED) };
}

/**
 * A scene an author has put together has to be one the rover can stand in: over floor, clear of everything solid
 * and inside the room. Anything else is a mistake in the lesson, said in plain words where the lab would be.
 */
function checkStart(scene: RoverScene): void {
  const { world } = scene;
  const { x, y } = world.start;
  const at = `(${x}, ${y})`;
  for (const drop of world.drops ?? []) {
    if (!(drop.w > 0 && drop.h > 0)) throw new SceneError("A drop needs a width and a height above zero: { x, y, w, h }, with x and y its centre.");
  }
  const drop = dropAt(world, world.start);
  if (drop) throw new SceneError(`The rover starts at ${at}, which is over the drop${drop.label ? ` "${drop.label}"` : ""}: it would fall before the program ran. Move the start or the drop.`);
  const b = world.bounds;
  if (x < b.minX || x > b.maxX || y < b.minY || y > b.maxY) throw new SceneError(`The rover starts at ${at}, which is outside the room (x from ${b.minX} to ${b.maxX}, y from ${b.minY} to ${b.maxY}).`);
  // Half a centimetre of overlap is a rover parked against something, which a lesson may want. More is a rover inside it.
  const radius = roverParams(scene).bodyRadius;
  // As it stands when the program starts: a box that comes later may well come down where the rover was.
  const solid = compileWorld(worldAt(world, 0));
  if (discCollides(solid, world.start, radius - 0.005) || insideSolid(packWorld(solid), x, y)) {
    throw new SceneError(`The rover starts at ${at}, where its body (radius ${radius} m) overlaps a wall or an obstacle. Move the start, or what is in its way.`);
  }
}

/**
 * A lab's scene with the lab's own rover on it: changes to the reference rover on top of the scene's, "cargo" for the
 * rover with a full crate, or "arm" for the rover with chapter 9's arm. Left out, the scene as it is.
 */
export function withRover<S extends Scene>(scene: S, rover: RoverInput | undefined): S {
  if (rover === undefined) return scene;
  if (scene.kind !== "rover") throw new SceneError("rover only means something in a rover lab.");
  if (rover === "arm") {
    if (!scene.stations?.length) throw new SceneError('rover="arm" needs a scene with stations for the arm to work at: "delivery-practice", or a building such as "building-1".');
    return { ...scene, arm: true };
  }
  if (typeof rover === "string" && rover !== "cargo") throw new SceneError(`There is no rover called "${String(rover)}". rover is a set of changes to the reference rover, "cargo" or "arm".`);
  return { ...scene, rover: { ...(scene.rover ?? {}), ...(rover === "cargo" ? CARGO : rover) } };
}

const NOISES = new Map(REALISTIC.map((one, i) => [`realistic-${i + 1}`, one.noise]));

/** Imperfections with a name looked up. Throws a SceneError for a name there is none of. */
export function noiseOf(noise: NoiseInput | undefined): RoverNoise | undefined {
  if (typeof noise !== "string") return noise;
  const found = NOISES.get(noise);
  if (!found) throw new SceneError(`There is no rover called "${noise}". noise is a set of numbers, { wheelBias: 0.006 }, or one of ${[...NOISES.keys()].map((name) => `"${name}"`).join(", ")}.`);
  return found;
}

/** Two sets of imperfections as one, the second on top. A name that does not exist is handed back, for whoever resolves it to say so. */
export function mixNoise(under: NoiseInput | undefined, over: NoiseInput): NoiseInput {
  for (const one of [under, over]) if (typeof one === "string" && !NOISES.has(one)) return one;
  return { ...noiseOf(under), ...noiseOf(over) };
}

const PILOTS: readonly Behaviour["type"][] = ["wander", "follow-line", "timed", "stop-at", "hold-distance"];

/** A scene with the lesson driving: a built-in behaviour has the wheels while the program senses and plots. */
export function withAutopilot(scene: Scene, autopilot: Behaviour | undefined): Scene {
  if (autopilot === undefined) return scene;
  if (scene.kind !== "rover") throw new SceneError("autopilot drives a rover, so it only means something in a rover lab.");
  if (!PILOTS.includes(autopilot.type)) throw new SceneError(`autopilot is one of the built-in behaviours (${PILOTS.join(", ")}), not "${String(autopilot.type)}".`);
  if (autopilot.type === "wander") {
    const { speed, near, clear, turn, backOff } = autopilot;
    if (!(speed > 0 && near > 0 && clear >= near)) throw new SceneError('A wandering autopilot needs a speed (m/s) and two distances (m), with clear no smaller than near: { type: "wander", speed: 0.3, near: 0.3, clear: 0.45 }.');
    if (turn !== undefined && !["left", "right", "random"].includes(turn)) throw new SceneError(`A wander turns "left", "right" or "random", not "${String(turn)}".`);
    if (backOff !== undefined && !(backOff >= 0)) throw new SceneError("backOff is how long the rover backs away after a bump, in seconds, 0 or more.");
  }
  return { ...scene, autopilot };
}

/** The part of a scene its picture shows, m. A motor and a program about numbers have none. */
export function viewOf(scene: RoverScene | ArmScene | BenchScene): SceneView {
  return scene.kind === "rover" ? roverView(scene) : scene.view;
}

/** The region a rover scene shows when it does not say. */
export function roverView(scene: RoverScene): { x: [number, number]; y: [number, number] } {
  if (scene.view) return scene.view;
  const b = scene.world.bounds;
  return { x: [b.minX, b.maxX], y: [b.minY, b.maxY] };
}

/** What the rover in a scene is like: the reference rover, the package if it carries one, then the scene's own changes. */
export function roverParams(scene: RoverScene): RoverParams {
  return { ...DEFAULT_ROVER, ...(scene.payload ? PAYLOAD : {}), ...(scene.rover ?? {}) };
}

/** A lab with no robot can only be judged on what its program printed and what it left in its variables. */
export function checkNumbers(checks: readonly CheckSpec[] | undefined, who = "This lab"): void {
  const odd = (checks ?? []).find((check) => check.type !== "console" && check.type !== "expr");
  if (odd) throw new SceneError(`${who} has a check of type "${odd.type}", and a lab with kind="python" has no robot to judge. It can have \`console\` and \`expr\` checks.`);
}

/**
 * The worlds a lab runs its program in: its own scene, or one for each variant.
 * A variant starts from the lab's scene and noise and changes what it names.
 */
export function resolveWorlds(kind: ProgramKind, scene: Scene, variants: LabVariant[] | undefined, noiseInput?: NoiseInput): LabWorld[] {
  const noise = noiseOf(noiseInput);
  if (!variants || variants.length === 0) return [placed({ label: "", scene, noise })];
  const seen = new Set<string>();
  return variants.map((variant, i) => {
    const call = typeof variant.call === "string" && variant.call.trim() ? variant.call.trim() : undefined;
    if (call?.includes("\n")) throw new SceneError(`The call of variant ${i + 1} must be one line of Python, such as "turn(90)".`);
    // A case that only differs by its call can be named by it.
    const label = typeof variant.label === "string" && variant.label.trim() ? variant.label.trim() : (call ?? "");
    if (!label) throw new SceneError(`Variant ${i + 1} needs a label, such as "Wall at 1.0 m".`);
    if (seen.has(label)) throw new SceneError(`Two variants are both called "${label}". Give each its own label.`);
    seen.add(label);
    let world = resolveScene(kind, variant.scene, scene);
    const roverOnly = variant.rover !== undefined || variant.payload !== undefined || variant.noise !== undefined || variant.knock !== undefined;
    if (world.kind === "rover") {
      if (variant.rover !== undefined || variant.payload !== undefined) {
        world = { ...withRover(world, variant.rover), payload: variant.payload ?? world.payload };
      }
      if (variant.knock !== undefined) {
        const { t, angle } = variant.knock;
        if (!(typeof t === "number" && t >= 0) || typeof angle !== "number" || !Number.isFinite(angle)) throw new SceneError(`The knock of variant "${label}" needs a time in seconds, 0 or more, and an angle in radians: { t: 4, angle: 0.35 }.`);
        world = { ...world, knock: variant.knock };
      }
    } else if (roverOnly) {
      throw new SceneError(`The variant "${label}" sets rover, payload, noise or knock. Only rover labs have those.`);
    }
    if (kind === "python") checkNumbers(variant.checks, `The variant "${label}"`);
    if (variant.checks !== undefined && !Array.isArray(variant.checks)) throw new SceneError(`The checks of variant "${label}" must be a list. An empty list plays the case without judging it.`);
    if (variant.maxTime !== undefined && !(variant.maxTime > 0)) throw new SceneError(`The maxTime of variant "${label}" must be a number of seconds, more than 0.`);
    const mixed = noise || variant.noise ? { ...noise, ...noiseOf(variant.noise) } : undefined;
    return placed({
      label,
      scene: world,
      noise: mixed,
      seed: variant.seed,
      call,
      ...(variant.checks !== undefined ? { checks: variant.checks } : {}),
      ...(variant.maxTime !== undefined ? { maxTime: variant.maxTime } : {}),
    });
  });
}
