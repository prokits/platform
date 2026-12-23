"use client";

import { useEffect, useRef } from "react";
import { Dot, Handle, Line, Ray, RoverGlyph, Stage, Trail, World, WorldScene, useConst, useFrame, useRedraw, useReducedMotion } from "@/components/stage";
import { type Vec2, clamp, deg, dist, fmt } from "@/lib/math/vec";
import { Rover, compileWorld, discCollides } from "@/lib/sim";
import { ARENA, ARRIVE, GAIN, LOOK, RAYS, TOUR, createHeroDriver } from "./hero-drive";

/**
 * The landing page's robot. It steers toward a target with one line of feedback and swerves around
 * what its distance sensors see. Drag the target, or click the floor, to send it somewhere.
 */
export function HeroRover() {
  const rover = useConst(() => new Rover(ARENA, { motorTau: 0.1 }));
  const cw = useConst(() => compileWorld(ARENA));
  const trail = useConst<Vec2[]>(() => []);
  const target = useRef<Vec2>({ ...TOUR[0] });
  const tour = useRef({ on: true, index: 0, wait: 0 });
  const driver = useConst(createHeroDriver);
  const live = useRef({ error: 0, v: 0, w: 0, distance: 0, scan: [LOOK, LOOK, LOOK] as number[] });
  const reduced = useReducedMotion();
  const redraw = useRedraw();

  // With reduced motion the robot waits for the visitor instead of touring by itself.
  useEffect(() => {
    if (reduced) tour.current.on = false;
  }, [reduced]);

  const setTarget = (p: Vec2, byVisitor = true) => {
    const b = ARENA.bounds;
    const q = { x: clamp(p.x, b.minX + 0.14, b.maxX - 0.14), y: clamp(p.y, b.minY + 0.14, b.maxY - 0.14) };
    // A target inside an obstacle can never be reached: keep the last good one.
    if (discCollides(cw, q, rover.params.bodyRadius + 0.03)) return;
    target.current = q;
    if (byVisitor) tour.current.on = false;
    redraw();
  };

  useFrame((dt) => {
    const reading = driver.step(rover, target.current, dt);
    const { distance } = reading;

    const last = trail[trail.length - 1];
    if (!last || dist(last, rover.pose) > 0.02) {
      trail.push({ x: rover.pose.x, y: rover.pose.y });
      if (trail.length > 520) trail.shift();
    }

    const t = tour.current;
    if (t.on && distance <= ARRIVE) {
      t.wait += dt;
      if (t.wait > 0.9) {
        t.wait = 0;
        t.index = (t.index + 1) % TOUR.length;
        target.current = { ...TOUR[t.index] };
      }
    }

    live.current = reading;
    redraw();
  });

  const reset = () => {
    rover.pose = { ...ARENA.start };
    rover.left = 0;
    rover.right = 0;
    trail.length = 0;
    driver.reset();
    target.current = { ...TOUR[0] };
    tour.current = { on: !reduced, index: 0, wait: 0 };
    redraw();
  };

  const { error, v, w, distance, scan } = live.current;
  const arrived = distance <= ARRIVE;
  const pose = rover.pose;

  return (
    <Stage
      aspect={16 / 10}
      aspectMobile={16 / 10}
      title="A rover, running now"
      onReset={reset}
      controlColumns={1}
      controls={
        <div className="scroll-quiet -my-0.5 overflow-x-auto font-mono text-[0.8125rem] leading-[1.9] sm:text-[0.875rem]">
          <p className="whitespace-nowrap text-ink-2">
            <span className="text-ink">error</span> = angle_to(target) - robot.heading()
            <span className="tabular ml-4 rounded-full bg-violet-soft px-2.5 py-1 font-sans text-xs font-bold text-violet">{fmt(deg(error), 0)}°</span>
          </p>
          <p className="whitespace-nowrap text-ink-2">
            robot.drive(<span className="tabular font-semibold text-orange">{fmt(v, 2)}</span>, {GAIN} * <span className="text-ink">error</span>)
            <span className="tabular ml-4 rounded-full bg-orange-soft px-2.5 py-1 font-sans text-xs font-bold text-orange">
              turn {fmt(w, 2)} rad/s
            </span>
          </p>
        </div>
      }
    >
      <World
        view={{ x: [-1.2, 1.2], y: [-0.75, 0.75] }}
        grid={false}
        scaleBar={false}
        padding={0}
        cursor="crosshair"
        onPointer={(p, phase) => {
          if (phase === "down" || phase === "move") setTarget(p);
        }}
        label="A small two-wheeled robot drives across a room toward a target, steering around two obstacles. Move the target to send it somewhere else."
      >
        {/* The stage's frame is the wall, so the room outline is not drawn a second time. */}
        <WorldScene world={ARENA} noBounds grid={0.1} />
        <Trail points={trail} tone="accent" width={3} />
        {!arrived && <Line a={pose} b={target.current} tone="accent" width={2} dashed opacity={0.45} />}
        {RAYS.map((ringIndex, i) => (
          <Ray
            key={ringIndex}
            from={pose}
            angle={pose.theta + (ringIndex / 36) * Math.PI * 2}
            length={scan[i]}
            hit={scan[i] < LOOK - 1e-3}
            tone="cyan"
            opacity={scan[i] < LOOK - 1e-3 ? 0.95 : 0.35}
          />
        ))}
        <RoverGlyph pose={pose} bumper={rover.bumper} />
        <Dot at={target.current} r={15} tone="accent" opacity={0.16} />
        <Handle at={target.current} onDrag={(p) => setTarget(p)} label="Target the robot drives to" tone="accent" r={8} hint step={0.05} />
      </World>
    </Stage>
  );
}
