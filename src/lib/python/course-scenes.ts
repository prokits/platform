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
import { type Obstacle, room } from "@/lib/sim";
import type { RoverScene } from "./types";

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

/**
 * Scenes by name. Where a lesson runs "the same room, three ways", the plain name is the middle one and the
 * others carry a suffix: the wall 1.0, 1.4 or 1.8 m ahead; the box closing at 0.12, 0.15 or 0.18 m/s.
 */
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
};
