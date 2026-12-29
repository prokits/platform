"use client";

import { type ReactNode, useEffect } from "react";
import { Dot, Handle, Line, Ray, RoverGlyph, Stage, Trail, World, WorldScene, useConst, useFrame, useRedraw, useReducedMotion } from "@/components/stage";
import { cn } from "@/lib/cn";
import { type Vec2, deg, fmt } from "@/lib/math/vec";
import { ARENA, ARRIVE, GAIN, LOOK, RAYS, createHeroScene } from "./hero-drive";

/**
 * The landing page's robot. It steers toward a target with one line of feedback and swerves around
 * what its distance sensors see. Drag the target, or click the floor, to send it somewhere.
 */
export function HeroRover() {
  // The scene changes every frame, like any simulation object here, and a redraw shows it.
  const scene = useConst(createHeroScene);
  const reduced = useReducedMotion();
  const redraw = useRedraw();

  // With reduced motion the robot waits for the visitor instead of touring by itself.
  useEffect(() => {
    if (reduced) scene.endTour();
  }, [reduced, scene]);

  const setTarget = (p: Vec2) => {
    scene.aim(p);
    redraw();
  };

  useFrame((dt) => {
    scene.step(dt);
    redraw();
  });

  const reset = () => {
    scene.reset(!reduced);
    redraw();
  };

  const { rover, trail, target } = scene;
  const { error, v, w, distance, scan } = scene.reading;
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
        <div>
          {/* On a phone the values sit in a row under the two lines, so that the code fits without scrolling. */}
          <div className="-my-0.5 flex flex-wrap items-center gap-x-2 font-mono text-[clamp(0.6875rem,3.15vw,0.8125rem)] leading-[1.9] text-ink-2 sm:grid sm:grid-cols-[max-content_1fr] sm:gap-x-4 sm:text-[0.875rem]">
          <p className="w-full sm:w-auto">
            <span className="text-ink">error</span> = angle_to(target) - robot.heading()
          </p>
          <Value className="min-w-[5.25rem] bg-violet-soft text-violet sm:min-w-0">
            <span className="sm:hidden">error </span>
            {fmt(deg(error), 0)}°
          </Value>
          <p className="w-full sm:w-auto">
            robot.drive(<span className="tabular font-semibold text-orange">{fmt(v, 2)}</span>, {GAIN} * <span className="text-ink">error</span>)
          </p>
          <Value className="bg-orange-soft text-orange">turn {fmt(w, 2)} rad/s</Value>
          </div>
          <p className="mt-2.5 text-[0.9375rem] leading-snug text-ink-2 text-pretty lg:min-h-[2.2rem]">Drag the blue dot, or click the floor, to send it somewhere else.</p>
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
        {!arrived && <Line a={pose} b={target} tone="accent" width={2} dashed opacity={0.45} />}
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
        <Dot at={target} r={15} tone="accent" opacity={0.16} />
        <Handle at={target} onDrag={(p) => setTarget(p)} label="Target the robot drives to" tone="accent" r={8} hint step={0.05} />
      </World>
    </Stage>
  );
}

function Value({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className={cn("tabular order-1 mt-2 justify-self-start text-center rounded-full px-2.5 py-1 font-sans text-xs font-bold leading-normal sm:order-none sm:mt-0", className)}>
      {children}
    </span>
  );
}
