"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFrame, useRedraw } from "@/components/stage";
import type { Vec2 } from "@/lib/math/vec";
import { type Controller, type RoverFrame, type RoverNoise, type RoverParams, type World, Rover } from "@/lib/sim";

/**
 * The simulator's time step, s. Fixed, so the same program always gives the same run on every screen.
 * It is the same step the code lab uses (SIM_DT in src/lib/python/types.ts), so a rule run here and the
 * same rule written in Python give the same numbers.
 */
export const SIM_DT = 0.01;

/** Trail points are dropped once the rover has moved this far, m. */
const TRAIL_SPACING = 0.015;
const TRAIL_LIMIT = 1200;
/** One frame is recorded every this many steps (20 per second). */
const RECORD_EVERY = 5;
const RECORD_LIMIT = 20 * 600;

export type RoverSimOptions = {
  /** The room. Keep it in a module constant (or useMemo): a new object restarts the simulation. */
  world: World;
  /** Changes to the reference rover. */
  params?: Partial<RoverParams>;
  /** Imperfections: slip, sensor noise and so on. */
  noise?: RoverNoise;
  /** Seed for the rover's random numbers. */
  seed?: number;
  /** The robot's program: called before every step with the robot, the time and the step length in seconds. */
  controller?: Controller;
  /** Set false to freeze time. Defaults to true. */
  running?: boolean;
  /** Simulated seconds per real second. Defaults to 1. */
  speed?: number;
  /** Called after every step: check a goal, count hits, end a run. */
  onStep?: (rover: Rover) => void;
  /** Keep a frame 20 times a second in `frames`, for plots and replays. */
  record?: boolean;
};

export type RoverSim = {
  /** The live robot. `reset()` and a change of world, params, noise or seed replace it with a new one. */
  rover: Rover;
  world: World;
  /** Where the rover has been, oldest first. */
  trail: Vec2[];
  /** Recorded frames, oldest first. Empty unless `record` is set. */
  frames: RoverFrame[];
  /** Put a fresh rover at the start. */
  reset: () => void;
  /** Counts resets. Use it as an effect dependency to clear your own state with the rover's. */
  epoch: number;
};

type Session = { key: string; world: World; rover: Rover; trail: Vec2[]; frames: RoverFrame[] };

function build(key: string, world: World, params?: Partial<RoverParams>, noise?: RoverNoise, seed?: number): Session {
  return { key, world, rover: new Rover(world, params, noise, seed), trail: [], frames: [] };
}

/**
 * A rover living in a room, stepped in real time while its <Stage> is on screen.
 *
 *   const sim = useRoverSim({ world: ROOM, controller: (robot) => robot.setWheels(0.5, 0.5) });
 *   <RoverRoom sim={sim} label="A rover in an empty room." />
 *
 * Time advances in fixed steps of 1/100 s whatever the display's frame rate, so outcomes that a lesson
 * quotes ("it stops 8 cm short") are the same for everyone.
 */
export function useRoverSim(options: RoverSimOptions): RoverSim {
  const { world, params, noise, seed, running = true, speed = 1, record = false } = options;
  const [epoch, setEpoch] = useState(0);
  const key = `${JSON.stringify(params ?? null)}|${JSON.stringify(noise ?? null)}|${seed ?? ""}|${epoch}`;
  const [session, setSession] = useState<Session>(() => build(key, world, params, noise, seed));

  // A different room, rover or seed means a new run. Deriving it here keeps the first paint correct.
  let live = session;
  if (session.key !== key || session.world !== world) {
    live = build(key, world, params, noise, seed);
    setSession(live);
  }

  const redraw = useRedraw();
  const carry = useRef(0);
  const callbacks = useRef({ controller: options.controller, onStep: options.onStep });
  useEffect(() => {
    callbacks.current = { controller: options.controller, onStep: options.onStep };
  });
  useEffect(() => {
    carry.current = 0;
  }, [live]);

  useFrame((dt) => {
    const { rover, trail, frames } = live;
    carry.current += dt * speed;
    let budget = Math.max(12, Math.ceil(speed * 8));
    while (carry.current >= SIM_DT && budget > 0) {
      carry.current -= SIM_DT;
      budget -= 1;
      callbacks.current.controller?.(rover, rover.time, SIM_DT);
      rover.step(SIM_DT);
      if (record && Math.round(rover.time / SIM_DT) % RECORD_EVERY === 0) {
        frames.push(rover.frame());
        if (frames.length > RECORD_LIMIT) frames.shift();
      }
      callbacks.current.onStep?.(rover);
    }
    // Fallen behind (a slow device, a long stall): drop the backlog instead of racing to catch up.
    if (budget === 0) carry.current = 0;

    const last = trail[trail.length - 1];
    if (!last || Math.hypot(last.x - rover.pose.x, last.y - rover.pose.y) > TRAIL_SPACING) {
      trail.push({ x: rover.pose.x, y: rover.pose.y });
      if (trail.length > TRAIL_LIMIT) trail.shift();
    }
    redraw();
  }, running);

  const reset = useCallback(() => setEpoch((n) => n + 1), []);

  return { rover: live.rover, world: live.world, trail: live.trail, frames: live.frames, reset, epoch };
}
