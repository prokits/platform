"use client";

import { useEffect, useRef } from "react";
import { Dot, Handle, Line, Ray, RoverGlyph, Stage, Trail, World, WorldScene, useConst, useFrame, useRedraw, useReducedMotion } from "@/components/stage";
import { type Vec2, angleDiff, angleOf, clamp, deg, dist, fmt, sub } from "@/lib/math/vec";
import { Rover, type World as SimWorld, compileWorld, discCollides, room } from "@/lib/sim";

const ARENA: SimWorld = {
  bounds: room(3.2, 2),
  obstacles: [
    { kind: "circle", x: -0.3, y: 0.28, r: 0.17 },
    { kind: "rect", x: 0.72, y: -0.3, w: 0.44, h: 0.3, angle: 0.35 },
  ],
  start: { x: -1.25, y: -0.6, theta: 0.4 },
};

/** Where the target goes by itself until the visitor takes over. All are in open floor. */
const TOUR: Vec2[] = [
  { x: 1.2, y: 0.55 },
  { x: 0.15, y: -0.7 },
  { x: -1.15, y: 0.6 },
  { x: 1.25, y: -0.72 },
  { x: -0.9, y: -0.55 },
];

const CRUISE = 0.36; // m/s
const GAIN = 2.4; // turn rate per radian of heading error
const ARRIVE = 0.07; // m
const RAYS = [0, 1, 11] as const; // straight ahead, 30° left, 30° right, out of a ring of 12
const LOOK = 0.55; // m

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
  const swerve = useRef({ side: 0, hold: 0 });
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
    const pose = rover.pose;
    const to = sub(target.current, pose);
    const distance = Math.hypot(to.x, to.y);
    const error = angleDiff(angleOf(to), pose.theta);
    const ring = rover.scan(12, LOOK);
    const [front, left, right] = RAYS.map((i) => ring[i]);

    let v = 0;
    let w = 0;
    if (distance > ARRIVE) {
      // Feedback: turn in proportion to how far off the heading is. Slow down when facing the wrong way.
      w = GAIN * error;
      v = Math.min(CRUISE, 1.4 * distance + 0.05) * Math.max(0, Math.cos(error)) ** 2;

      // Reflex: if something is close ahead and it is not the target, swerve to the clearer side and keep to it briefly.
      const nearest = Math.min(front, left * 1.25, right * 1.25);
      const blocked = nearest < 0.4 && distance > nearest;
      const s = swerve.current;
      if (blocked) {
        if (s.hold <= 0) s.side = left > right ? 1 : -1;
        s.hold = 0.7;
      }
      if (s.hold > 0) {
        s.hold -= dt;
        const urgency = clamp((0.42 - nearest) / 0.3, 0.25, 1);
        w = s.side * 3.2 * urgency + (blocked ? 0 : 0.4 * w);
        v *= clamp((nearest - 0.12) / 0.3, 0.3, 1);
      }
      w = clamp(w, -3.6, 3.6);
    }
    rover.setTwist(v, w);
    rover.step(dt);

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

    live.current = { error, v, w, distance, scan: [front, left, right] };
    redraw();
  });

  const reset = () => {
    rover.pose = { ...ARENA.start };
    rover.left = 0;
    rover.right = 0;
    trail.length = 0;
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
        view={{ x: [-1.6, 1.6], y: [-1, 1] }}
        grid={0.2}
        scaleBar={false}
        padding={0}
        cursor="crosshair"
        onPointer={(p, phase) => {
          if (phase === "down" || phase === "move") setTarget(p);
        }}
        label="A small two-wheeled robot drives across a room toward a target, steering around two obstacles. Move the target to send it somewhere else."
      >
        {/* The stage's frame is the wall, so the room outline is not drawn a second time. */}
        <WorldScene world={ARENA} noBounds />
        <Trail points={trail} tone="ink-4" width={2.5} />
        {!arrived && <Line a={pose} b={target.current} tone="accent" width={2} dashed opacity={0.45} />}
        {RAYS.map((ringIndex, i) => (
          <Ray
            key={ringIndex}
            from={pose}
            angle={pose.theta + (ringIndex / 12) * Math.PI * 2}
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
