/**
 * The rooms the course's lessons name (docs/curriculum/widgets.md, section 6), as rover scenes.
 * Pure data. Everything is in metres with the room centred on the origin, +x right, +y up, angles in radians.
 *
 * The reference rover's body radius is 9 cm, so its front is 9 cm ahead of its start point.
 *
 * Rooms are table-top arenas, about two metres across. The rover is 18 cm wide, and it is the thing the learner
 * watches: in a room much wider than this it is a speck on a phone. Where a lesson needs a long room, `view`
 * shows only the part where things happen.
 */
import { type Route, makeRoute, reverseRoute } from "@/lib/learn/route";
import { type Building, CARGO, type Goal, type Obstacle, REALISTIC, type Station, type Track, type World, boxOnLine, raceA, raceB, room, packageSpot, stationGoals, stationLoop, stoolLegs, testLoop } from "@/lib/sim";
import { MAP_CELL } from "./lesson-map";
import type { RoverScene, SceneItem } from "./types";

const FRONT = 0.09;

/** Lesson 1.1. A crate between the rover and a pad. */
const firstRoom: RoverScene = {
  kind: "rover",
  title: "First room",
  world: {
    bounds: room(2, 1.25),
    obstacles: [{ kind: "rect", x: 0.05, y: -0.12, w: 0.22, h: 0.55, label: "Crate" }],
    goals: [{ id: "pad", x: 0.68, y: 0.3, r: 0.15, label: "Pad" }],
    start: { x: -0.7, y: -0.32, theta: 0 },
  },
  // A real ultrasonic sensor hears a cone, not a line: without it the rover looks past the crate's corner and clips it.
  rover: { rangeBeam: 0.21 },
};

/** Lesson 1.2. A wall to get round and a dark patch of floor to find, for driving by numbers alone. */
const darkRoom: RoverScene = {
  kind: "rover",
  title: "Dark room",
  world: {
    bounds: room(2.4, 1.6),
    obstacles: [{ kind: "wall", a: { x: -0.25, y: -0.8 }, b: { x: -0.25, y: 0.25 } }],
    // One short, fat stroke of tape: a rounded patch of dark floor 36 cm by 28 cm, centred on (0.85, 0.45).
    tapes: [{ points: [{ x: 0.81, y: 0.45 }, { x: 0.89, y: 0.45 }], width: 0.28 }],
    start: { x: -0.9, y: -0.5, theta: 0 },
  },
  rover: { rangeBeam: 0.21 },
};

/** Lessons 1.4 and 2.1. A bare strip with three small pads ahead of the rover. */
const padStrip: RoverScene = {
  kind: "rover",
  title: "Pad strip",
  world: {
    bounds: room(3.0, 1.2),
    obstacles: [],
    goals: [
      { id: "A", x: -0.5, y: 0, r: 0.05, label: "A" },
      { id: "B", x: -0.25, y: 0, r: 0.05, label: "B" },
      { id: "C", x: -0.4, y: 0, r: 0.05, label: "C" },
    ],
    start: { x: -1.0, y: 0, theta: 0 },
  },
  // A close-up of the stretch the pads are on: the walls are out of the picture.
  view: { x: [-1.3, 0.1], y: [-0.32, 0.32] },
};

/** A wall across the corridor whose near face is `gap` metres from the rover's front. */
function wallCorridor(gap: number): RoverScene {
  const startX = -1.6;
  return {
    kind: "rover",
    title: "Wall corridor",
    world: {
      bounds: room(4.0, 1.0),
      obstacles: [{ kind: "rect", x: startX + FRONT + gap + 0.05, y: 0, w: 0.1, h: 1.0, label: "Wall" }],
      start: { x: startX, y: 0, theta: 0 },
    },
    // The corridor runs on past the wall; the picture stops just behind the farthest one.
    view: { x: [-2, 0.6], y: [-0.5, 0.5] },
    noise: { range: 0.005 },
  };
}

/** A box that starts 1.16 m from the rover's front and slides toward it at `speed` m/s for 7 s. */
function slidingBox(speed: number): RoverScene {
  const startX = -0.8;
  const box: Obstacle = {
    kind: "rect",
    x: startX + FRONT + 1.16 + 0.15,
    y: 0,
    w: 0.3,
    h: 0.6,
    label: "Box",
    motion: { keys: [[0, 0, 0], [7, -speed * 7, 0]] },
  };
  return {
    kind: "rover",
    title: "Sliding box",
    world: { bounds: room(3, 1.2), obstacles: [box], start: { x: startX, y: 0, theta: 0 } },
    view: { x: [-1.15, 0.85], y: [-0.6, 0.6] },
  };
}

/** Lessons 2.4 and 3.1. A 50 cm doorway three metres ahead, and a right wheel that runs 1% fast. */
const doorway: RoverScene = {
  kind: "rover",
  title: "Doorway",
  world: {
    bounds: room(5, 2),
    obstacles: [
      { kind: "wall", a: { x: 1.0, y: -1.0 }, b: { x: 1.0, y: -0.25 } },
      { kind: "wall", a: { x: 1.0, y: 0.25 }, b: { x: 1.0, y: 1.0 } },
    ],
    goals: [{ id: "through", x: 1.6, y: 0, r: 0.3 }],
    start: { x: -2.0, y: 0, theta: 0 },
  },
  noise: { wheelBias: 0.01 },
};

/* -------------------------------------------------------------------------- */
/*  Chapter 4: sensing                                                        */
/* -------------------------------------------------------------------------- */

/** Chapter 4's distance sensor: sound, heard twenty times a second. A wall met at a slant sends no echo back. */
const SONAR = { rangeModel: "sonar", rangeRate: 20 } as const;

/** Lessons 3.5 and 4.1. A long corridor and a right wheel that runs 1% fast: forward(4) touches the left wall after 2.9 m. */
const encoderCorridor: RoverScene = {
  kind: "rover",
  title: "Long corridor",
  world: {
    bounds: room(4.4, 0.8),
    obstacles: [],
    goals: [{ id: "end", x: 2.0, y: 0, r: 0.1, label: "End" }],
    start: { x: -2.0, y: 0, theta: 0 },
  },
  noise: { wheelBias: 0.01 },
};

/** Lesson 4.2. A wall whose near face is exactly 1.00 m from the rover's front, to read over and over. */
const wall1m: RoverScene = {
  kind: "rover",
  title: "Wall at 1 m",
  world: {
    bounds: room(2.0, 1.0),
    obstacles: [{ kind: "rect", x: 0.54, y: 0, w: 0.1, h: 1.0, label: "Wall" }],
    start: { x: -0.6, y: 0, theta: 0 },
  },
  rover: SONAR,
  noise: { range: 0.01 },
};

/** Lessons 4.2, 4.3 and 4.6. The wall corridor with the wall 1.5 m ahead and a sensor that now and then says something wild. */
const outlierCorridor: RoverScene = {
  ...wallCorridor(1.5),
  title: "Glitchy corridor",
  view: { x: [-1.75, 0.15], y: [-0.5, 0.5] },
  // About one reading in thirty is a false short one, and one in thirty hears nothing at all.
  rover: { ...SONAR, rangeOutliers: { short: 0.03, dropout: 0.03 } },
  noise: { range: 0.01 },
};

/** The inner wall of the scan room at x = 0.5, with a doorway from y = -0.05 to 0.45. */
const DOOR_WALL: Obstacle[] = [
  { kind: "rect", x: 0.5, y: -0.425, w: 0.06, h: 0.75 },
  { kind: "rect", x: 0.5, y: 0.625, w: 0.06, h: 0.35 },
];

/** Lesson 4.4. A room cut in two by a wall with a doorway, seen by a 36-reading scanner. The rover faces up the screen, the doorway to its right. */
const scanRoom: RoverScene = {
  kind: "rover",
  title: "Scan room",
  world: {
    bounds: room(2.2, 1.6),
    obstacles: DOOR_WALL,
    start: { x: -0.4, y: 0.2, theta: Math.PI / 2 },
  },
  rover: SONAR,
  scanner: 36,
  noise: { range: 0.01 },
};

/** Lesson 4.4. The scan room with a pane of glass in the doorway, the rover facing it: sound comes back off the glass, the scanner's light goes through. */
const glassDoor: RoverScene = {
  ...scanRoom,
  title: "Glass door",
  world: {
    ...scanRoom.world,
    obstacles: [...DOOR_WALL, { kind: "rect", x: 0.5, y: 0.2, w: 0.02, h: 0.5, glass: true, label: "Glass" }],
    start: { x: -0.4, y: 0.2, theta: 0 },
  },
};

/**
 * Lessons 7.3 and 7.5. A room with a sofa, a cabinet and a post, laid out so that no two places look alike to a
 * scanner: a nearly symmetric room lets a particle filter settle on the mirror image of the true pose.
 */
const particleRoom: RoverScene = {
  kind: "rover",
  title: "Living room",
  world: {
    bounds: room(2.4, 2.0),
    obstacles: [
      { kind: "rect", x: 0.5, y: 0.7, w: 0.8, h: 0.3, label: "Sofa" },
      { kind: "rect", x: -0.95, y: -0.3, w: 0.3, h: 0.5, label: "Cabinet" },
      { kind: "circle", x: 0.45, y: -0.45, r: 0.06, label: "Post" },
    ],
    start: { x: -0.6, y: -0.6, theta: 0.524 },
  },
  scanner: 36,
  noise: { range: 0.01 },
};

/**
 * What `shelf: true` puts in the flat (lesson 8.5's last errand, and chapter 11): the package on the bookshelf's bottom
 * shelf, 4 cm across as the arm of chapters 9 and 11 picks it, and the place to park beside it, in the bay. Parked there
 * the rover's side is 12 cm from the package's middle.
 */
export const SHELF: { on: string; item: SceneItem; goal: Goal } = {
  on: "Bookshelf",
  item: { id: "package", x: 0.64, y: -0.3, size: 0.04, label: "Package" },
  goal: { id: "shelf", x: 0.85, y: -0.3, r: 0.08, label: "Shelf", noun: "spot" },
};

/**
 * Chapter 8 (and 7.6, with a random start). A flat with a bookshelf that walls off a bay, a cabinet, a table and a
 * pillar; the dock is in the bay. Sizes are chosen so that 10 cm cells fall on the bookshelf's top edge: laid over
 * this room, a 26 × 22 grid has 80 blocked cells (widgets.md S25), and the rover starts in the middle of cell (3, 2).
 */
const planFlat: RoverScene = {
  kind: "rover",
  title: "The flat",
  world: {
    bounds: room(2.6, 2.2),
    obstacles: [
      { kind: "rect", x: 0.55, y: -0.3, w: 0.25, h: 1.6, label: "Bookshelf" },
      { kind: "rect", x: -1.1, y: -0.65, w: 0.3, h: 0.5, label: "Cabinet" },
      { kind: "circle", x: -0.65, y: 0.45, r: 0.025 },
      { kind: "circle", x: -0.25, y: 0.45, r: 0.025 },
      { kind: "circle", x: -0.65, y: 0.8, r: 0.025 },
      { kind: "circle", x: -0.25, y: 0.8, r: 0.025, label: "Table" },
      { kind: "circle", x: -0.2, y: -0.55, r: 0.07, label: "Pillar" },
    ],
    goals: [{ id: "dock", x: 1.0, y: -0.75, r: 0.08, label: "Dock", noun: "dock" }],
    start: { x: -0.95, y: 0.85, theta: -1.571 },
  },
  map: { cell: MAP_CELL },
  scanner: 36,
  noise: { range: 0.01 },
};

/**
 * Lesson 7.6. The same flat, with the rover set down at random. `world.start` only holds the place of the start drawn
 * from each run's seed.
 */
const lostFlat: RoverScene = {
  ...planFlat,
  world: { ...planFlat.world, start: { x: -0.95, y: 0.2, theta: 0 } },
  randomStart: true,
};

/** Lesson 4.4. One box 0.6 m from the rover at this bearing (degrees), one face square to it, and a safe spot 0.5 m away on the far side. */
function oneBox(bearing: number): RoverScene {
  const a = (bearing * Math.PI) / 180;
  const at = (distance: number) => ({ x: Number((distance * Math.cos(a)).toFixed(2)), y: Number((distance * Math.sin(a)).toFixed(2)) });
  return {
    kind: "rover",
    title: "One box",
    world: {
      bounds: room(2.0, 2.0),
      obstacles: [{ kind: "rect", ...at(0.6), w: 0.3, h: 0.3, angle: a, label: "Box" }],
      goals: [{ id: "safe", ...at(-0.5), r: 0.15, label: "Safe" }],
      start: { x: 0, y: 0, theta: 0 },
    },
    rover: SONAR,
    scanner: 36,
    noise: { range: 0.01 },
  };
}

/** Lessons 4.5, 5.2 and 5.5. A wall 1.31 m ahead and a dock to stop in: the rover's centre is in it when its front is 0.25 to 0.35 m from the wall. */
const dockWall: RoverScene = {
  kind: "rover",
  title: "Dock",
  world: {
    bounds: room(2.4, 1.0),
    obstacles: [{ kind: "rect", x: 0.65, y: 0, w: 0.1, h: 1.0, label: "Wall" }],
    goals: [{ id: "dock", x: 0.21, y: 0, r: 0.05, label: "Dock" }],
    start: { x: -0.8, y: 0, theta: 0 },
  },
  rover: SONAR,
  noise: { range: 0.01 },
};

/** Lessons 4.5, 5.1 and 5.2. A box 1.0 m ahead that waits 4 s, comes 0.6 m toward the rover over 4 s, goes back over 4 s, and starts again. */
const movingBox: RoverScene = {
  kind: "rover",
  title: "Moving box",
  world: {
    bounds: room(2.4, 1.0),
    obstacles: [{ kind: "rect", x: 0.44, y: 0, w: 0.3, h: 0.5, label: "Box", motion: { keys: [[0, 0, 0], [4, 0, 0], [8, -0.6, 0], [12, 0, 0]], loop: true } }],
    start: { x: -0.8, y: 0, theta: 0 },
  },
  rover: SONAR,
  noise: { range: 0.01 },
};

/**
 * Lesson 5.1. The moving box with a busier script: it comes 0.45 m toward the rover, waits, goes back past where it
 * started, waits, and comes home, every 14 s. Holding a gap behind it by hand takes pushing both ways.
 */
const pushedBox: RoverScene = {
  kind: "rover",
  title: "Pushed box",
  world: {
    bounds: room(2.4, 1.0),
    obstacles: [
      {
        kind: "rect",
        x: 0.44,
        y: 0,
        w: 0.3,
        h: 0.5,
        label: "Box",
        motion: { keys: [[0, 0, 0], [2, 0, 0], [5, -0.45, 0], [7, -0.45, 0], [10, 0.15, 0], [12, 0.15, 0], [14, 0, 0]], loop: true },
      },
    ],
    start: { x: -0.8, y: 0, theta: 0 },
  },
  rover: SONAR,
  noise: { range: 0.01 },
};

/** Lesson 4.6. A wall slanting across the far end, about 50° to the rover's path and 1.1 m ahead along it: the sound glances off. */
const angledWall: RoverScene = {
  kind: "rover",
  title: "Slanted wall",
  world: {
    bounds: room(2.0, 1.2),
    obstacles: [{ kind: "wall", a: { x: 0.0, y: -0.6 }, b: { x: 1.0, y: 0.6 } }],
    start: { x: -0.7, y: 0, theta: 0 },
  },
  rover: SONAR,
};

/** Lesson 4.6. The rover starts facing down the screen, with a pad to the left on the screen: its own left is the other way. */
const facingDown: RoverScene = {
  kind: "rover",
  title: "Facing down",
  world: {
    bounds: room(2.0, 2.0),
    obstacles: [],
    goals: [{ id: "pad", x: -0.6, y: 0.5, r: 0.1, label: "Pad" }],
    start: { x: 0, y: 0.5, theta: -Math.PI / 2 },
  },
};

/**
 * Scenes by name. Where a lesson runs "the same room, three ways", the plain name is the middle one and the
 * others carry a suffix: the wall 1.0, 1.4 or 1.8 m ahead; the box closing at 0.12, 0.15 or 0.18 m/s.
 */
/* -------------------------------------------------------------------------- */
/*  Chapter 5: tape tracks                                                    */
/* -------------------------------------------------------------------------- */

/**
 * A track from `src/lib/sim/tracks.ts` as a lab scene. `cargo` puts the full crate on the rover (lessons 5.7 and 5.8).
 * The scene carries the track's own numbers (`track`), so the lab can count laps on it and read its par.
 */
/* -------------------------------------------------------------------------- */
/*  Chapter 6: deciding what to do                                            */
/* -------------------------------------------------------------------------- */

/**
 * Chapter 6's rover: the standard one, with the front sensor of chapter 5 (20 readings a second, each off by about
 * 1 cm) hearing the cone of `first-room`, 12° either side of straight ahead. The cone is what the chapter's traps
 * depend on: wide enough to catch a corner a little off the nose, narrow enough to look between two stool legs.
 * The scanner gives 36 readings with the same noise.
 */
const DECIDING = { rover: { rangeBeam: 0.21, rangeRate: 20 }, scanner: 36, noise: { range: 0.01 } } as const;

/** Lesson 6.2. An empty room to clean the edges of, with four checkpoints that make "once round the room" a check. */
const edgeRoom: RoverScene = {
  kind: "rover",
  title: "Edge room",
  world: {
    bounds: room(2.0, 1.4),
    obstacles: [],
    goals: [
      { id: "right", x: 0.8, y: 0, r: 0.15, label: "Right", faint: true },
      { id: "top", x: 0, y: 0.5, r: 0.15, label: "Top", faint: true },
      { id: "left", x: -0.8, y: 0, r: 0.15, label: "Left", faint: true },
      { id: "home", x: -0.5, y: -0.5, r: 0.15, label: "Home", faint: true },
    ],
    // 0.20 m from the bottom wall, facing along it.
    start: { x: -0.5, y: -0.5, theta: 0 },
  },
  ...DECIDING,
};

/** Lesson 6.3. A stool straight ahead: the range cone passes between its two near legs, and the rover does not. */
const stoolRoom: RoverScene = {
  kind: "rover",
  title: "Stool room",
  world: {
    bounds: room(2.0, 1.6),
    obstacles: stoolLegs(0.3, 0),
    start: { x: -0.5, y: 0, theta: 0 },
  },
  ...DECIDING,
};

/**
 * Lesson 6.3. The rover starts in the gap above a box, where a bump-and-turn wander repeats itself: the first heading
 * its turn finds clear looks past the box's top-right corner, and its body clips that corner.
 *
 * The plan (widgets.md, section 6) starts the rover at (-0.62, 0.63). From there this simulator's rover turns a
 * tenth of a radian further before it drives (the reading it turns on is up to 0.05 s old, and the turn runs one
 * more pass), clears the corner by under a centimetre and leaves: stuck in 2 seeds of 20. Starting 4 cm to the
 * right and 5 cm lower, it is stuck in 17 of 20, and the lesson's timeout frees it in 20 of 20.
 */
const pocketRoom: RoverScene = {
  kind: "rover",
  title: "Pocket room",
  world: {
    bounds: room(2.0, 1.6),
    obstacles: [{ kind: "rect", x: -0.57, y: 0.14, w: 0.26, h: 0.66, label: "Box" }],
    start: { x: -0.58, y: 0.58, theta: 2.5 },
  },
  ...DECIDING,
};

/** Lesson 6.4. Nothing in the way: a wander that escapes here has a bug. */
const openRoom: RoverScene = {
  kind: "rover",
  title: "Open room",
  world: {
    bounds: room(2.4, 2.0),
    obstacles: [],
    start: { x: -0.85, y: -0.65, theta: 0.5 },
  },
  ...DECIDING,
};

/** Lesson 6.5's practice room: a box near a wall, two stools, and the top of a staircase along the left wall. The rover starts on its dock. */
const vacuumPractice: RoverScene = {
  kind: "rover",
  title: "Practice room",
  world: {
    bounds: room(2.6, 2.0),
    obstacles: [{ kind: "rect", x: 0.84, y: 0, w: 0.32, h: 0.7, label: "Box" }, ...stoolLegs(-0.27, 0.58), ...stoolLegs(0.18, 0.26)],
    // x from -1.3 to -1.0, y from 0.18 to 0.78.
    drops: [{ x: -1.15, y: 0.48, w: 0.3, h: 0.6, label: "Stairs" }],
    goals: [{ id: "dock", x: -0.95, y: -0.65, r: 0.06, label: "Dock", noun: "dock" }],
    start: { x: -0.95, y: -0.65, theta: 0.5 },
  },
  ...DECIDING,
};

/** A room for the robot vacuum, from the generator (`vacuumRoom` in src/lib/sim/rooms.ts), with chapter 6's rover in it. */
export function vacuumScene(title: string, world: World): RoverScene {
  return { kind: "rover", title, world, ...DECIDING };
}

/** Lessons 7.1 and 7.2. The open room with a dock under the rover's start. */
const dockRoom: RoverScene = {
  ...openRoom,
  title: "Dock room",
  world: { ...openRoom.world, goals: [{ id: "dock", x: -0.85, y: -0.65, r: 0.06, label: "Dock", noun: "dock" }] },
};

export function trackScene(title: string, track: Track, cargo = false): RoverScene {
  const numbers = { centre: track.centre, along: track.along, length: track.length, ...(track.par !== undefined ? { par: track.par } : {}) };
  return { kind: "rover", title, world: track.world, show: { range: false }, track: numbers, ...(cargo ? { rover: CARGO } : {}) };
}

/**
 * Chapter 10's corridors: the middle line of each, in driving order from the start (widgets.md S30). The `-clockwise`
 * twins are the same rooms with the rover facing the other way, and the same line driven backwards.
 */
const LOOP_ROUTE = makeRoute({ x: 0, y: -0.5, theta: 0 }, [{ straight: 0.6 }, { left: 0.2 }, { straight: 0.6 }, { left: 0.2 }, { straight: 1.2 }, { left: 0.2 }, { straight: 0.6 }, { left: 0.2 }, { straight: 0.6 }]);
const L_ROUTE = makeRoute({ x: 0, y: -0.7, theta: 0 }, [
  { straight: 0.8 },
  { left: 0.2 },
  { straight: 0.5 },
  { left: 0.2 },
  { straight: 0.4 },
  { right: 0.2 },
  { straight: 0.1 },
  { left: 0.2 },
  { straight: 0.8 },
  { left: 0.2 },
  { straight: 1.0 },
  { left: 0.2 },
  { straight: 0.8 },
]);

export const CORRIDOR_ROUTES = {
  "corridor-loop": LOOP_ROUTE,
  "corridor-loop-clockwise": reverseRoute(LOOP_ROUTE),
  "corridor-l": L_ROUTE,
  "corridor-l-clockwise": reverseRoute(L_ROUTE),
} satisfies Record<string, Route>;

/** Lessons 10.2, 10.3 and 10.5. A corridor 0.4 m wide round a block. */
function corridorLoop(route: Route): RoverScene {
  return {
    kind: "rover",
    title: "Corridor loop",
    world: { bounds: room(2.0, 1.4), obstacles: [{ kind: "rect", x: 0, y: 0, w: 1.2, h: 0.6, label: "Block" }], start: route.start },
    scanner: 36,
    noise: { range: 0.01 },
  };
}

/** Lesson 10.6. A corridor 0.4 m wide round an L-shaped block, with a filler block in the top-right corner that makes one bend go the other way. */
function corridorL(route: Route): RoverScene {
  return {
    kind: "rover",
    title: "L corridor",
    world: {
      bounds: room(2.4, 1.8),
      obstacles: [
        { kind: "rect", x: 0, y: -0.25, w: 1.6, h: 0.5, label: "Block" },
        { kind: "rect", x: -0.4, y: 0.25, w: 0.8, h: 0.5 },
        { kind: "rect", x: 0.8, y: 0.65, w: 0.8, h: 0.5 },
      ],
      start: route.start,
    },
    scanner: 36,
    noise: { range: 0.01 },
  };
}

/* -------------------------------------------------------------------------- */
/*  Chapter 11: fetch and deliver                                             */
/* -------------------------------------------------------------------------- */

/** The package where the arm finds it: on the shelf, across from the dock spot. */
function packageOn(stations: readonly Station[]): SceneItem[] {
  const shelf = stations.find((one) => one.id === "shelf");
  return shelf ? [{ ...SHELF.item, ...packageSpot(shelf) }] : [];
}

/**
 * The delivery rover: chapter 8's map and scanner, chapter 9's arm, and the wheels of a real rover. Which of the three
 * realistic rovers it is goes by the building's number, so a building is always driven by the same one. Its gyro drifts
 * a third as much as theirs: over a minute's errand theirs would put the arm a centimetre further out.
 */
function delivering(rover: number) {
  return { map: { cell: MAP_CELL }, scanner: 36, arm: true, noise: { ...REALISTIC[rover % REALISTIC.length].noise, gyroDrift: 0.0001, range: 0.01 } } as const;
}

/**
 * Lesson 11.1. The flat of chapter 8 with chapter 9's arm on the rover. The shelf's dock is where `shelf: true` has the
 * rover park. Two things have moved: the bookshelf ends 0.4 m short of the bottom wall, so that the bay has a way
 * out at both ends, and a drop table stands where the pillar was. The rover drives down the bay, stops at the shelf, goes
 * on out at the bottom and along the wall to the table, and comes to both docks facing their way.
 */
const PRACTICE_STATIONS: Station[] = [
  { id: "shelf", dock: { x: 0.85, y: -0.3, theta: -Math.PI / 2 } },
  { id: "table", dock: { x: -0.25, y: -0.85, theta: Math.PI } },
];
const deliveryPractice: RoverScene = {
  ...planFlat,
  title: "Practice flat",
  world: {
    ...planFlat.world,
    obstacles: [
      { kind: "rect", x: 0.55, y: -0.1, w: 0.25, h: 1.2, label: "Bookshelf" },
      ...planFlat.world.obstacles.filter(({ label }) => label !== "Bookshelf" && label !== "Pillar"),
      { kind: "rect", x: -0.25, y: -0.55, w: 0.4, h: 0.25, label: "Drop table" },
    ],
    goals: stationGoals(PRACTICE_STATIONS),
  },
  stations: PRACTICE_STATIONS,
  items: packageOn(PRACTICE_STATIONS),
  decor: {
    rooms: [{ x: 0, y: 0, w: 2.6, h: 2.2, tint: "sand" }],
    rugs: [{ x: -0.62, y: -0.05, w: 0.5, h: 0.4, tint: "sky" }],
  },
  ...delivering(0),
};

/** A building from the generator (`building` in src/lib/sim/buildings.ts), with the delivery rover in it. */
export function buildingScene(seed: number, { world, stations, decor }: Building): RoverScene {
  return { kind: "rover", title: `Building ${seed}`, world, stations, decor, items: packageOn(stations), ...delivering(seed) };
}

export const COURSE_SCENES = {
  "first-room": firstRoom,
  "dark-room": darkRoom,
  "pad-strip": padStrip,
  "wall-corridor": wallCorridor(1.4),
  "wall-corridor-near": wallCorridor(1.0),
  "wall-corridor-far": wallCorridor(1.8),
  "sliding-box": slidingBox(0.15),
  "sliding-box-slow": slidingBox(0.12),
  "sliding-box-fast": slidingBox(0.18),
  doorway,
  "encoder-corridor": encoderCorridor,
  "wall-1m": wall1m,
  "outlier-corridor": outlierCorridor,
  "scan-room": scanRoom,
  "glass-door": glassDoor,
  "one-box": oneBox(40),
  "one-box-160": oneBox(160),
  "one-box-290": oneBox(290),
  "dock-wall": dockWall,
  "moving-box": movingBox,
  "pushed-box": pushedBox,
  "angled-wall": angledWall,
  "facing-down": facingDown,
  "test-loop": trackScene("Test loop", testLoop()),
  "test-loop-clockwise": trackScene("Test loop", testLoop("clockwise")),
  "test-loop-cargo": trackScene("Test loop", testLoop(), true),
  "test-loop-cargo-clockwise": trackScene("Test loop", testLoop("clockwise"), true),
  "station-loop": trackScene("Station loop", stationLoop()),
  "particle-room": particleRoom,
  "plan-flat": planFlat,
  "lost-flat": lostFlat,
  "race-a": trackScene("Race A", raceA(), true),
  "race-b": trackScene("Race B", raceB(), true),
  "box-on-line": trackScene("Box on the line", boxOnLine(), true),
  "edge-room": edgeRoom,
  "stool-room": stoolRoom,
  "pocket-room": pocketRoom,
  "open-room": openRoom,
  "vacuum-practice": vacuumPractice,
  "dock-room": dockRoom,
  "corridor-loop": corridorLoop(CORRIDOR_ROUTES["corridor-loop"]),
  "corridor-loop-clockwise": corridorLoop(CORRIDOR_ROUTES["corridor-loop-clockwise"]),
  "corridor-l": corridorL(CORRIDOR_ROUTES["corridor-l"]),
  "corridor-l-clockwise": corridorL(CORRIDOR_ROUTES["corridor-l-clockwise"]),
  "delivery-practice": deliveryPractice,
} satisfies Record<string, RoverScene>;

/** One line about each, for the authoring docs and scene pickers. */
export type CourseSceneName = keyof typeof COURSE_SCENES;

export const COURSE_SCENE_SUMMARIES: Record<CourseSceneName, string> = {
  "first-room": "A 2 m by 1.25 m arena with a crate between the rover and a round pad. The range sensor hears a 24° cone.",
  "dark-room": "A 2.4 m by 1.6 m arena with a wall to get round and a dark patch of floor, about 35 cm across, to find.",
  "pad-strip": "A bare strip with three 5 cm pads: A is 0.5 m ahead of the rover, C 0.6 m, B 0.75 m.",
  "wall-corridor": "A corridor with a wall across it 1.4 m ahead of the rover's front. Range readings carry 5 mm of noise.",
  "wall-corridor-near": "The wall corridor with the wall 1.0 m ahead.",
  "wall-corridor-far": "The wall corridor with the wall 1.8 m ahead.",
  "sliding-box": "A box 1.16 m ahead that slides toward the rover at 0.15 m/s for 7 s, then stops.",
  "sliding-box-slow": "The sliding box at 0.12 m/s.",
  "sliding-box-fast": "The sliding box at 0.18 m/s.",
  doorway: "A 5 m room with a 0.5 m doorway 3 m ahead. The rover's right wheel runs 1% fast.",
  "encoder-corridor": "A 4.4 m by 0.8 m corridor with a pad 4 m ahead. The right wheel runs 1% fast, so a straight run drifts into the left wall after 2.9 m.",
  "wall-1m": "A wall exactly 1.00 m from the rover's front. The sonar gives 20 readings a second, each off by about 1 cm.",
  "outlier-corridor": "The wall corridor with the wall 1.5 m ahead and a sonar that glitches: about 1 reading in 30 is a false short one, 1 in 30 hears nothing.",
  "scan-room": "A room cut in two by a wall with a 0.5 m doorway. The rover faces up the screen with the doorway to its right, and has a 36-reading scanner.",
  "glass-door": "The scan room with glass in the doorway and the rover facing it: the sonar reads 0.80 m, the scanner sees through to 1.50 m.",
  "one-box": "A 2 m room with one box 0.6 m from the rover at 40° and a safe spot 0.5 m away on the far side. 36-reading scanner.",
  "one-box-160": "One box, at 160°.",
  "one-box-290": "One box, at 290°.",
  "dock-wall": "A wall 1.31 m ahead and a 5 cm dock to stop in, 0.25 to 0.35 m short of it. Sonar, 20 readings a second.",
  "moving-box": "A box 1.0 m ahead that waits 4 s, comes 0.6 m toward the rover over 4 s, goes back, and repeats.",
  "pushed-box": "A box 1.0 m ahead that comes 0.45 m toward the rover, waits, goes 0.15 m past where it started, waits, and comes home, every 14 s.",
  "angled-wall": "A wall slanting across the far end, 1.1 m ahead. The sonar's sound glances off it, so it reads the maximum.",
  "facing-down": "The rover starts facing down the screen, with a pad to the left on the screen.",
  "test-loop": "A closed loop of 4 cm tape, a rounded rectangle 1.6 by 1.0 m with 30 cm corners, 4.69 m round. The rover starts on the bottom straight, heading anticlockwise.",
  "test-loop-clockwise": "The test loop, with the rover starting the other way round.",
  "test-loop-cargo": "The test loop with the cargo rover: a full crate on board, and motors ten times slower to respond.",
  "test-loop-cargo-clockwise": "The test loop, clockwise, with the cargo rover.",
  "station-loop": "The test loop with four stripes across the tape, a quarter of a lap (1.17 m) apart, the first at the start.",
  "particle-room": "A 2.4 by 2.0 m room with a sofa, a cabinet and a post, and a 36-reading scanner. No two places in it look alike.",
  "plan-flat": "A 2.6 by 2.2 m flat: a bookshelf walls off a bay with the dock in it; a cabinet, a table's four legs and a pillar stand in the rest. The rover starts in the top-left corner, facing down the screen, with a 36-reading scanner, and the program is given a map of 10 cm cells. `shelf: true` adds a package on the bookshelf's bottom shelf and the goal `shelf` beside it.",
  "race-a": "The line race's first practice track: a rounded rectangle 2.2 by 1.6 m, 7.08 m round. Cargo rover. Par 17.7 s.",
  "race-b": "The second practice track: 7.76 m, with a bay of 25 cm curves both ways pushed into its top side. Cargo rover. Par 20.4 s.",
  "box-on-line": "The test loop with a box across the tape on the top straight, and marks `east` and `west` on its faces. Cargo rover.",
  "edge-room": "An empty 2.0 by 1.4 m room. The rover starts 0.20 m from the bottom wall, facing along it. Checkpoints `right`, `top`, `left` and `home` mark one lap of the walls. 36-reading scanner.",
  "stool-room": "A 2.0 by 1.6 m room with a stool 0.8 m ahead: four thin legs 15 cm apart, which the range sensor looks between and the 18 cm rover does not fit between.",
  "pocket-room": "A 2.0 by 1.6 m room with a box near the left wall. The rover starts in the 0.33 m gap above the box, facing up and to the left.",
  "open-room": "An empty 2.4 by 2.0 m room. The rover starts near the bottom-left corner, facing up and to the right.",
  "vacuum-practice": "A 2.6 by 2.0 m room with a box near the right wall, two stools, and the top of a staircase (a drop) along the left wall. The rover starts on its dock, bottom left.",
  "lost-flat": "The flat of `plan-flat`, with the rover set down at random on open floor, facing anywhere: another place for each seed. The dock `dock` is in the bay behind the bookshelf.",
  "dock-room": "The open room with a 6 cm dock `dock` under the rover's start.",
  "corridor-loop": "A 2.0 by 1.4 m room with a block 1.2 by 0.6 m in its middle: a corridor 0.4 m wide all the way round. Its middle line is 4.86 m long. The rover starts on the bottom straight, heading anticlockwise. 36-reading scanner.",
  "corridor-loop-clockwise": "The corridor loop, with the rover starting the other way round.",
  "corridor-l": "A 2.4 by 1.8 m room with an L-shaped block and a filled corner: a corridor 0.4 m wide and 6.29 m round, with one right-hand bend among the left-hand ones. 36-reading scanner.",
  "corridor-l-clockwise": "The L corridor, with the rover starting the other way round.",
  "delivery-practice": "The flat of `plan-flat` with two stations: the bookshelf with the package on it, and a drop table in the open floor beside it. The rover carries chapter 9's arm and drives like a real one. `building-<number>`, such as `building-12`, is a building from the generator with the same rover in it.",
};
