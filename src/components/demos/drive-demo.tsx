"use client";

import { useState } from "react";
import { Slider } from "@/components/ui/slider";
import { Disc, Dot, Line, Readout, Readouts, RoverGlyph, Stage, Trail, World, WorldScene, useConst, useFrame, useRedraw } from "@/components/stage";
import { type Vec2, fmt } from "@/lib/math/vec";
import { Rover, type World as SimWorld, room, turningCentre, wheelsToTwist } from "@/lib/sim";

const WORLD: SimWorld = {
  bounds: room(3.2, 2),
  obstacles: [],
  start: { x: -0.9, y: -0.35, theta: 0.5 },
};

/**
 * Reference widget: two sliders set the wheel speeds of a differential-drive rover.
 * Shows the pattern every simulation widget follows: a mutable sim object, stepped in useFrame, redrawn each frame.
 */
export function DriveDemo({ caption }: { caption?: string }) {
  const [left, setLeft] = useState(0.55);
  const [right, setRight] = useState(0.8);
  const rover = useConst(() => new Rover(WORLD, { motorTau: 0.12 }));
  const trail = useConst<Vec2[]>(() => []);
  const redraw = useRedraw();

  useFrame((dt) => {
    rover.setWheels(left, right);
    rover.step(dt);
    const last = trail[trail.length - 1];
    if (!last || Math.hypot(last.x - rover.pose.x, last.y - rover.pose.y) > 0.015) {
      trail.push({ x: rover.pose.x, y: rover.pose.y });
      if (trail.length > 420) trail.shift();
    }
    redraw();
  });

  const reset = () => {
    rover.pose = { ...WORLD.start };
    rover.left = 0;
    rover.right = 0;
    trail.length = 0;
    redraw();
  };

  const { v, w } = wheelsToTwist(rover.left, rover.right, rover.params.wheelBase);
  const centre = turningCentre(rover.pose, rover.left, rover.right, rover.params.wheelBase);
  const radius = Math.abs(w) > 1e-3 ? Math.abs(v / w) : Infinity;
  const showCentre = centre !== null && radius < 4 && radius > 0.02;

  return (
    <Stage
      aspect={16 / 9}
      title="Two wheels"
      onReset={reset}
      caption={caption}
      readouts={
        <Readouts>
          <Readout label="Forward speed" value={fmt(v, 2)} unit="m/s" />
          <Readout label="Turn rate" value={fmt(w, 2)} unit="rad/s" />
          <Readout label="Turn radius" value={Number.isFinite(radius) ? fmt(radius, 2) : "∞"} unit="m" tone="violet" />
        </Readouts>
      }
      controls={
        <>
          <Slider label="Left wheel" value={left} onChange={setLeft} min={-1} max={1} step={0.05} origin={0} tone="orange" format={(x) => `${Math.round(x * 100)}%`} />
          <Slider label="Right wheel" value={right} onChange={setRight} min={-1} max={1} step={0.05} origin={0} tone="orange" format={(x) => `${Math.round(x * 100)}%`} />
        </>
      }
    >
      <World view={{ x: [-1.6, 1.6], y: [-1, 1] }} grid={false} scaleBar={false} label="A two-wheeled robot driving in a room. Its path curves toward the slower wheel.">
        <WorldScene world={WORLD} />
        <Trail points={trail} tone="accent" width={3} />
        {showCentre && centre && (
          <>
            <Disc at={centre} radius={radius} tone="violet" dashed opacity={0.55} />
            <Line a={centre} b={rover.pose} tone="violet" width={1.5} dashed opacity={0.7} />
            <Dot at={centre} tone="violet" r={4} />
          </>
        )}
        <RoverGlyph pose={rover.pose} bumper={rover.bumper} wheelSpeeds={{ left: rover.left, right: rover.right }} />
      </World>
    </Stage>
  );
}
