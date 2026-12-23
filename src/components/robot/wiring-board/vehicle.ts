import { type Vec2, angleDiff } from "@/lib/math/vec";
import { type Pose } from "@/lib/sim/diffdrive";
import { Rover, type RoverParams } from "@/lib/sim/rover";
import { type Light, lightSensors } from "@/lib/sim/sensors";
import { type World, room } from "@/lib/sim/world";

/**
 * Braitenberg vehicles: two light sensors wired straight to two motors. No React in here, so the same rules run
 * in the widget, in tests and in a headless check of a lesson's scene.
 *
 * "2" vehicles speed a motor up in the light, "3" vehicles slow it down. "a" wires each sensor to the wheel on its
 * own side, "b" crosses the wires.
 */
export type VehicleId = "2a" | "2b" | "3a" | "3b";

export const VEHICLES: VehicleId[] = ["2a", "2b", "3a", "3b"];

export type Wiring = {
  /** The left sensor drives the right motor and the right sensor the left. */
  crossed: boolean;
  /** More light makes the motor slower. */
  slower: boolean;
};

export function wiringOf(vehicle: VehicleId): Wiring {
  return { crossed: vehicle.endsWith("b"), slower: vehicle.startsWith("3") };
}

export function vehicleOf(wiring: Wiring): VehicleId {
  return `${wiring.slower ? "3" : "2"}${wiring.crossed ? "b" : "a"}` as VehicleId;
}

/** A lamp is a real object on the floor: this is its radius, m. */
export const LAMP_RADIUS = 0.045;
/** Reading of a lamp from 1 m away, unless a lamp says otherwise. */
export const LAMP_INTENSITY = 0.2;

/**
 * A motor does not turn on a command of 0.1 or less: 0.6 V of the 6 V supply, the dead zone lesson 2.1 measures.
 * It is what lets a "slower in the light" vehicle come to rest: its command bottoms out at 0.6 − 0.5 × 1 = 0.1.
 */
export const DEAD_ZONE = 0.1;

/**
 * A "faster in the light" motor still gets this command in the dark, so the vehicle idles along at 0.1 m/s.
 * At 0.1 it would sit in the dead zone: a vehicle that had turned its eyes away from the lamp would stop where it
 * stood, a third of a metre into its escape, and one that started a metre from the lamp would hardly move at all.
 */
export const IDLE = 0.2;

/** What one sensor's reading asks of the motor it is wired to, as a fraction of full speed. */
export function motorCommand(slower: boolean, reading: number): number {
  return slower ? 0.6 - 0.5 * reading : IDLE + 0.5 * reading;
}

/** Motor commands for a pair of readings (left, right), each a fraction of full speed. */
export function commandsFor(vehicle: VehicleId, readings: readonly number[]): { left: number; right: number } {
  const { crossed, slower } = wiringOf(vehicle);
  const fromLeft = motorCommand(slower, readings[0]);
  const fromRight = motorCommand(slower, readings[1]);
  return crossed ? { left: fromRight, right: fromLeft } : { left: fromLeft, right: fromRight };
}

/** The command a motor acts on: nothing at all inside the dead zone. */
export function drive(command: number): number {
  return command <= DEAD_ZONE + 1e-9 ? 0 : command;
}

export type Floor = { width: number; height: number };

/** The walled floor as a simulation world. Lamps are not in it: they can move, so contact with them is checked each step. */
export function floorWorld(floor: Floor, start: Pose): World {
  return { bounds: room(floor.width, floor.height), obstacles: [], start };
}

/** The vehicle is the course's rover with its motors' quick lag. Stated here so a change of the rover's defaults does not move a lesson's numbers. */
export const VEHICLE_PARAMS: Partial<RoverParams> = { motorTau: 0.03 };

export type Ending = "lamp" | "wall" | "stopped" | "dark" | "time";

export type VehicleState = {
  /** Sensor readings, left then right, 0 to 1. */
  readings: [number, number];
  /** Motor commands, as fractions of full speed. */
  commands: { left: number; right: number };
  /** Index of the lamp the vehicle is pressed against, or -1. */
  touching: number;
  /** Seconds spent, in a row, against a lamp, against a wall, at rest, and with both sensors reading next to nothing. */
  lampTime: number;
  wallTime: number;
  restTime: number;
  darkTime: number;
  /** Seconds at rest, far from every lamp, held there by two lamps together. */
  stuckTime: number;
  /** Signed turning so far, rad: positive is toward the brightest lamp. */
  turnedToward: number;
  /** Fastest the vehicle has gone, m/s. */
  topSpeed: number;
  /** Why the run ended, once it has. */
  ending: Ending | null;
};

export function freshState(): VehicleState {
  return { readings: [0, 0], commands: { left: 0, right: 0 }, touching: -1, lampTime: 0, wallTime: 0, restTime: 0, darkTime: 0, stuckTime: 0, turnedToward: 0, topSpeed: 0, ending: null };
}

export type RunRules = {
  vehicle: VehicleId;
  lamps: Light[];
  /** Stop the run at a lamp, at a wall, at rest or after `maxTime`. Off for a board whose lamps can be dragged, where the vehicle stays alive. */
  endings: boolean;
  maxTime: number;
  /** For "stuck between": how far from every lamp the vehicle must be, m. */
  farFrom: number;
  /** For "stuck between": both wheels must be slower than this fraction of full speed. */
  stillBelow: number;
};

/** A wheel slower than this counts as stopped, m/s. */
const STILL = 0.005;
/** Both sensors under this reading: the vehicle is in the dark, or has its back to every lamp, which is the same thing to it. */
const DARK = 0.02;
/** A "faster in the light" vehicle that has idled in the dark this long has nothing more to show, s. */
const DARK_TIME = 1.5;
/** Faster than this at its quickest and the vehicle "raced", m/s. Idling in the dark is 0.1 m/s. */
const RACED = 0.2;

/** Bearing of the lamp that matters most to the vehicle, rad: positive is to its left. Null with no lamps in view. */
function brightestBearing(pose: Pose, lamps: Light[]): number | null {
  let best: number | null = null;
  let strength = 0;
  for (const lamp of lamps) {
    const d2 = (lamp.x - pose.x) ** 2 + (lamp.y - pose.y) ** 2;
    const s = lamp.intensity / Math.max(d2, 1e-6);
    if (s > strength) {
      strength = s;
      best = angleDiff(Math.atan2(lamp.y - pose.y, lamp.x - pose.x), pose.theta);
    }
  }
  return best;
}

/** Sense and act: read the two sensors and set the two motors. Call before each step of the rover. */
export function senseAndAct(rover: Rover, state: VehicleState, rules: RunRules): void {
  const [left, right] = lightSensors(rover.pose, rules.lamps);
  state.readings = [left, right];
  state.commands = commandsFor(rules.vehicle, state.readings);
  rover.setWheels(drive(state.commands.left), drive(state.commands.right));
}

/**
 * True when two lamps together hold the vehicle still: each eye is lit mostly by a different lamp, and no lamp
 * could hold it there alone. Resting in front of one lamp with another somewhere in the room does not count.
 */
export function heldBetween(pose: Pose, lamps: Light[], vehicle: VehicleId): boolean {
  if (lamps.length < 2) return false;
  let leftBest = -1;
  let rightBest = -1;
  let leftMax = 0;
  let rightMax = 0;
  for (let i = 0; i < lamps.length; i++) {
    const [left, right] = lightSensors(pose, [lamps[i]], undefined, Infinity);
    const alone = commandsFor(vehicle, [Math.min(1, left), Math.min(1, right)]);
    if (drive(alone.left) === 0 && drive(alone.right) === 0) return false;
    if (left > leftMax) {
      leftMax = left;
      leftBest = i;
    }
    if (right > rightMax) {
      rightMax = right;
      rightBest = i;
    }
  }
  return leftBest >= 0 && rightBest >= 0 && leftBest !== rightBest;
}

/**
 * After each step of the rover: keep it out of the lamps, and keep score of what it is doing.
 * `before` is the pose before the step, `dt` the step in seconds.
 */
export function afterStep(rover: Rover, state: VehicleState, rules: RunRules, before: Pose, dt: number): void {
  const reach = rover.params.bodyRadius + LAMP_RADIUS;
  state.touching = -1;
  for (let i = 0; i < rules.lamps.length; i++) {
    const lamp = rules.lamps[i];
    if (Math.hypot(rover.pose.x - lamp.x, rover.pose.y - lamp.y) < reach) {
      // Blocked, like a wall: it may still pivot, but it does not pass through.
      rover.pose = { x: before.x, y: before.y, theta: rover.pose.theta };
      state.touching = i;
      break;
    }
  }

  const bearing = brightestBearing(before, rules.lamps);
  if (bearing !== null && Math.abs(bearing) > 0.03) state.turnedToward += angleDiff(rover.pose.theta, before.theta) * Math.sign(bearing);
  state.topSpeed = Math.max(state.topSpeed, (rover.left + rover.right) / 2);

  const still = Math.abs(rover.left) < STILL && Math.abs(rover.right) < STILL;
  state.lampTime = state.touching >= 0 ? state.lampTime + dt : 0;
  state.wallTime = rover.bumper ? state.wallTime + dt : 0;
  state.restTime = still ? state.restTime + dt : 0;
  state.darkTime = state.readings[0] < DARK && state.readings[1] < DARK ? state.darkTime + dt : 0;

  const far = rules.lamps.every((lamp) => Math.hypot(rover.pose.x - lamp.x, rover.pose.y - lamp.y) > rules.farFrom);
  const slow = rules.stillBelow * rover.params.maxWheelSpeed;
  const stuck = Math.abs(rover.left) < slow && Math.abs(rover.right) < slow && far && state.touching < 0 && heldBetween(rover.pose, rules.lamps, rules.vehicle);
  state.stuckTime = stuck ? state.stuckTime + dt : 0;

  if (rules.endings && state.ending === null) {
    if (state.lampTime >= 0.4) state.ending = "lamp";
    else if (state.wallTime >= 0.6) state.ending = "wall";
    else if (state.restTime >= 1) state.ending = "stopped";
    else if (!wiringOf(rules.vehicle).slower && state.darkTime >= DARK_TIME) state.ending = "dark";
    else if (rover.time >= rules.maxTime) state.ending = "time";
  }
}

/** Which way the vehicle has turned so far, judged against the brightest lamp. Null until it has clearly turned. */
export function turnOf(state: VehicleState): "toward" | "away" | null {
  if (Math.abs(state.turnedToward) < 0.12) return null;
  return state.turnedToward > 0 ? "toward" : "away";
}

/** One line on what a vehicle did, built from what was measured in its run. */
export function describeRun(vehicle: VehicleId, state: VehicleState): string {
  const turn = turnOf(state);
  const first = turn === "toward" ? "Turned toward the lamp" : turn === "away" ? "Turned away from the lamp" : "Drove straight";
  const { slower } = wiringOf(vehicle);
  if (state.ending === "lamp") return `${first}, ${slower ? "crept up and touched it" : "sped up and rammed it"}`;
  if (slower) {
    if (state.ending === "stopped") return turn === "toward" ? `${first}, slowed and stopped facing it` : `${first}, slowed and came to rest`;
    return turn === "away" ? `${first}, picked up speed and wandered off` : `${first} and slowed down`;
  }
  const left = state.topSpeed >= RACED ? "raced off" : "moved off";
  if (state.ending === "dark") return `${first}, ${left} and slowed to a crawl with the lamp behind it`;
  return turn === "toward" ? `${first} and sped up` : `${first} and ${left}`;
}

export type RunConfig = {
  vehicle: VehicleId;
  lamps: Light[];
  start: Pose;
  floor?: Floor;
  maxTime?: number;
  endings?: boolean;
  farFrom?: number;
};

export type RunRecord = { state: VehicleState; pose: Pose; time: number; path: Vec2[]; stuckBest: number };

/** Run a vehicle with no drawing, in steps of 0.01 s: for tests, and to check a lesson's scene before it is written. */
export function simulateVehicle(config: RunConfig, dt = 0.01): RunRecord {
  const floor = config.floor ?? { width: 3, height: 2 };
  const rules: RunRules = { vehicle: config.vehicle, lamps: config.lamps, endings: config.endings ?? true, maxTime: config.maxTime ?? 20, farFrom: config.farFrom ?? 0.3, stillBelow: 0.05 };
  const rover = new Rover(floorWorld(floor, config.start), VEHICLE_PARAMS);
  const state = freshState();
  const path: Vec2[] = [{ x: rover.pose.x, y: rover.pose.y }];
  let stuckBest = 0;
  while (state.ending === null && rover.time < rules.maxTime - 1e-9) {
    const before = { ...rover.pose };
    senseAndAct(rover, state, rules);
    rover.step(dt);
    afterStep(rover, state, rules, before, dt);
    stuckBest = Math.max(stuckBest, state.stuckTime);
    if (Math.round(rover.time / dt) % 10 === 0) path.push({ x: rover.pose.x, y: rover.pose.y });
  }
  return { state, pose: { ...rover.pose }, time: rover.time, path, stuckBest };
}
