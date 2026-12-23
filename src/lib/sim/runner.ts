import { type Vec2 } from "@/lib/math/vec";
import { type Pose } from "./diffdrive";
import { type Obstacle, type World, compileWorld, room } from "./world";
import { type RoverFrame, type RoverNoise, type RoverParams, DEFAULT_ROVER, Rover } from "./rover";
import { type Rng, createRng } from "./rng";
import { clearanceAt, insideSolid, packWorld } from "./sensors";
import { cellOf, findPath, gridFromWorld, inflate, isBlocked, purePursuit, pursuitTwist } from "./grid";

/** Running the rover without a screen: one run, many runs at once, and random rooms to run them in. */

/** The robot's program: called once per step, before the robot moves. It reads sensors and calls `setWheels` or `setTwist`. `t` and `dt` are in seconds. */
export type Controller = (robot: Rover, t: number, dt: number) => void;

export type SimulateOptions = {
  /** Longest the run may last, s. */
  duration: number;
  /** Time step, s. Defaults to 1/60. */
  dt?: number;
  /** Changes to the reference rover. */
  params?: Partial<RoverParams>;
  /** Imperfections: slip, sensor noise and so on. */
  noise?: RoverNoise;
  /** Seed for the rover's random numbers. Defaults to 1. */
  seed?: number;
  /** Keep one frame every this many steps. Defaults to 1 (every step). 0 keeps only the last frame. The first and last frames are always kept. */
  sampleEvery?: number;
  /** Checked after every step; the run ends when it returns true. By default a run ends once every goal in the world has been reached. */
  stopWhen?: (robot: Rover, t: number) => boolean;
  /** Decides whether the run counts as a success. By default: the world has at least one goal and every goal was reached. */
  success?: (robot: Rover) => boolean;
};

export type RunResult = {
  /** Recorded frames, oldest first. */
  frames: RoverFrame[];
  /** Ids of the goals reached. */
  reached: string[];
  /** Number of steps the rover spent pressed against something. */
  collisions: number;
  /** How long the run lasted, s. */
  time: number;
  success: boolean;
  /** Where the rover ended up. */
  pose: Pose;
  /** Distance driven, m. */
  distance: number;
};

/**
 * Run one rover in a world from start to finish, as fast as the computer allows, and report what happened.
 * The same world, controller and options always give the same result.
 */
export function simulate(world: World, controller: Controller, options: SimulateOptions): RunResult {
  const { duration, dt = 1 / 60, params, noise, seed = 1, sampleEvery = 1, stopWhen, success } = options;
  const rover = new Rover(world, params, noise, seed);
  const goals = world.goals ?? [];
  const allReached = (): boolean => goals.length > 0 && goals.every((g) => rover.reached.has(g.id));
  const every = Math.max(0, Math.floor(sampleEvery));
  const steps = dt > 0 ? Math.max(0, Math.ceil(duration / dt - 1e-9)) : 0;
  const frames: RoverFrame[] = [];
  if (every > 0) frames.push(rover.frame());
  let recorded = every > 0;
  for (let i = 1; i <= steps; i++) {
    controller(rover, rover.time, dt);
    rover.step(dt);
    recorded = every > 0 && i % every === 0;
    if (recorded) frames.push(rover.frame());
    if (stopWhen ? stopWhen(rover, rover.time) : allReached()) break;
  }
  if (!recorded) frames.push(rover.frame());
  return {
    frames,
    reached: [...rover.reached],
    collisions: rover.collisions,
    time: rover.time,
    success: success ? success(rover) : allReached(),
    pose: { ...rover.pose },
    distance: rover.odometer,
  };
}

/** What one copy in a fleet does differently. Anything left out stays as the fleet was given it. */
export type FleetVariation = {
  world?: World;
  controller?: Controller;
  params?: Partial<RoverParams>;
  noise?: RoverNoise;
};

export type FleetOptions = SimulateOptions & {
  /**
   * Small build differences between copies, each given as a std-dev. `wheelBias` gives every copy its own constant mismatch
   * between its two wheels (0.01 = about 1%). `maxWheelSpeed` gives every copy its own top speed (0.05 = about 5% either way).
   */
  jitter?: { wheelBias?: number; maxWheelSpeed?: number };
  /** Called once per copy with its number and its own random source. Return whatever that copy should do differently: a new world, a fresh controller, other params or noise. */
  vary?: (i: number, rng: Rng) => FleetVariation | void;
};

export type FleetSummary = {
  count: number;
  /** Number of runs that succeeded, and the same as a fraction 0..1. */
  successes: number;
  successRate: number;
  /** Average final position, m. */
  meanFinal: Vec2;
  /** Typical distance of a final position from that average, m. Zero means every copy ended in the same place. */
  spread: number;
  /** Average length of a run, s. */
  meanTime: number;
  /** Number of runs in which the rover touched something. */
  collided: number;
};

export type FleetResult = { runs: RunResult[]; summary: FleetSummary };

/**
 * Run `count` copies of the same experiment. Copy i uses seed `seed + i`, so each has its own luck, and the whole fleet is
 * repeatable. A controller that remembers things between steps must not be shared: hand each copy a fresh one from `vary`.
 */
export function fleet(count: number, world: World, controller: Controller, options: FleetOptions): FleetResult {
  const { jitter, vary, ...base } = options;
  const seed = base.seed ?? 1;
  const runs: RunResult[] = [];
  for (let i = 0; i < Math.max(0, Math.floor(count)); i++) {
    // A separate random stream for the copy's build differences, so it does not echo the rover's own noise.
    const rng = createRng(Math.imul(seed + i, 0x9e3779b1) ^ 0x5bd1e995);
    let params = base.params;
    let noise = base.noise;
    if (jitter?.wheelBias) noise = { ...noise, wheelBias: (noise?.wheelBias ?? 0) + rng.gauss(jitter.wheelBias) };
    if (jitter?.maxWheelSpeed) {
      const top = params?.maxWheelSpeed ?? DEFAULT_ROVER.maxWheelSpeed;
      params = { ...params, maxWheelSpeed: top * Math.max(0.05, 1 + rng.gauss(jitter.maxWheelSpeed)) };
    }
    const change = vary?.(i, rng) || {};
    runs.push(
      simulate(change.world ?? world, change.controller ?? controller, {
        ...base,
        seed: seed + i,
        params: { ...params, ...change.params },
        noise: { ...noise, ...change.noise },
      }),
    );
  }
  const n = runs.length;
  let x = 0;
  let y = 0;
  let time = 0;
  for (const r of runs) {
    x += r.pose.x;
    y += r.pose.y;
    time += r.time;
  }
  const meanFinal = { x: n ? x / n : 0, y: n ? y / n : 0 };
  let squares = 0;
  for (const r of runs) squares += (r.pose.x - meanFinal.x) ** 2 + (r.pose.y - meanFinal.y) ** 2;
  const successes = runs.filter((r) => r.success).length;
  return {
    runs,
    summary: {
      count: n,
      successes,
      successRate: n ? successes / n : 0,
      meanFinal,
      spread: n ? Math.sqrt(squares / n) : 0,
      meanTime: n ? time / n : 0,
      collided: runs.filter((r) => r.collisions > 0).length,
    },
  };
}

/**
 * A controller that drives along a list of way-points (m) with pure pursuit and stops at the end. `lookahead` is in m,
 * `speed` in m/s, `maxTurn` in rad/s. It starts over whenever a run starts (t = 0), so one follower can serve a whole fleet.
 */
export function pathFollower(path: Vec2[], options: { lookahead?: number; speed?: number; maxTurn?: number } = {}): Controller {
  const { lookahead = 0.15, speed = 0.3, maxTurn = 3 } = options;
  let from = 0;
  return (robot, t) => {
    if (t === 0) from = 0;
    const pursuit = purePursuit(robot.pose, path, lookahead, { from });
    from = pursuit.progress;
    const { v, w } = pursuitTwist(pursuit, speed, maxTurn);
    robot.setTwist(v, w);
  };
}

export type RandomRoomOptions = {
  /** Size of the room, m. Defaults to 3 by 2. */
  width?: number;
  height?: number;
  /** Number of obstacles (boxes and posts). Defaults to 5. */
  obstacles?: number;
  /** Add a goal and make sure the rover can reach it. Defaults to true. */
  goal?: boolean;
  /** How far the rover's centre can stay from everything solid along the guaranteed route, m. Defaults to the body radius plus 4 cm. */
  clearance?: number;
  /** Radius of the goal, m. Defaults to 0.15. */
  goalRadius?: number;
};

/**
 * A random room: boxes and posts, a start pose and (by default) a goal with id "goal". Every room it returns can be solved:
 * a route from start to goal is checked with A* on a 5 cm grid with the obstacles grown by `clearance`, and a room with no
 * route is thrown away and drawn again. The same `rng` state always gives the same room.
 */
export function randomRoom(rng: Rng, options: RandomRoomOptions = {}): World {
  const { width = 3, height = 2, obstacles: count = 5, goal = true, clearance = DEFAULT_ROVER.bodyRadius + 0.04, goalRadius = 0.15 } = options;
  const bounds = room(width, height);
  const size = Math.min(width, height);
  const cell = 0.05;
  const apart = 0.4 * Math.hypot(width, height);

  for (let attempt = 0; attempt < 200; attempt++) {
    const obstacles: Obstacle[] = [];
    for (let i = 0; i < Math.max(0, Math.floor(count)); i++) {
      const x = rng.range(bounds.minX + 0.1 * size, bounds.maxX - 0.1 * size);
      const y = rng.range(bounds.minY + 0.1 * size, bounds.maxY - 0.1 * size);
      if (rng.next() < 0.3) {
        obstacles.push({ kind: "circle", x, y, r: rng.range(0.05, 0.12) * size });
      } else {
        const turned = rng.next() < 0.35;
        obstacles.push({ kind: "rect", x, y, w: rng.range(0.1, 0.3) * size, h: rng.range(0.1, 0.3) * size, angle: turned ? rng.range(0, Math.PI) : 0 });
      }
    }
    const world: World = { bounds, obstacles, goals: [], start: { x: 0, y: 0, theta: 0 } };
    const rw = packWorld(compileWorld(world));
    // A spot the rover could stand on: on the floor, and far enough from everything.
    const freeSpot = (): Vec2 | null => {
      for (let tries = 0; tries < 60; tries++) {
        const x = rng.range(bounds.minX, bounds.maxX);
        const y = rng.range(bounds.minY, bounds.maxY);
        if (!insideSolid(rw, x, y) && clearanceAt(rw, x, y) >= clearance + cell) return { x, y };
      }
      return null;
    };
    const start = freeSpot();
    if (!start) continue;
    world.start = { x: start.x, y: start.y, theta: rng.range(-Math.PI, Math.PI) };
    if (!goal) return world;

    let target: Vec2 | null = null;
    for (let tries = 0; tries < 20 && !target; tries++) {
      const spot = freeSpot();
      if (spot && Math.hypot(spot.x - start.x, spot.y - start.y) >= apart) target = spot;
    }
    if (!target) continue;
    const grid = inflate(gridFromWorld(world, cell), clearance);
    const from = cellOf(grid, start);
    const to = cellOf(grid, target);
    if (isBlocked(grid, from.col, from.row) || isBlocked(grid, to.col, to.row)) continue;
    if (!findPath(grid, from, to, { diagonal: true })) continue;
    world.goals = [{ id: "goal", x: target.x, y: target.y, r: goalRadius, label: "Goal" }];
    return world;
  }
  // Practically unreachable: an empty room is always solvable.
  return {
    bounds,
    obstacles: [],
    goals: goal ? [{ id: "goal", x: bounds.maxX - width / 4, y: 0, r: goalRadius, label: "Goal" }] : [],
    start: { x: bounds.minX + width / 4, y: 0, theta: 0 },
  };
}
