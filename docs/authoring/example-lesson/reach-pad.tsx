"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { Slider } from "@/components/ui/slider";
import { useGate } from "@/components/lesson";
import { Readout, Readouts, RoverGlyph, Stage, StageBadge, Trail, World, WorldScene, useConst, useFrame, useRedraw } from "@/components/stage";
import { type Vec2, fmt } from "@/lib/math/vec";
import { Rover, type World as SimWorld, room, wheelsToTwist } from "@/lib/sim";

const WORLD: SimWorld = {
  bounds: room(3.2, 2),
  obstacles: [{ kind: "rect", x: 0.1, y: -0.25, w: 0.3, h: 0.9 }],
  goals: [{ id: "pad", x: 1.1, y: 0.45, r: 0.2, label: "Pad" }],
  start: { x: -1.1, y: -0.5, theta: 0 },
};

/** Steer the rover around a crate and onto the pad using only the two wheel speeds. */
export function ReachPad() {
  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(0);
  const rover = useConst(() => new Rover(WORLD, { motorTau: 0.12 }));
  const trail = useConst<Vec2[]>(() => []);
  const redraw = useRedraw();
  const gate = useGate({ hint: "Drive the rover onto the pad to continue." });
  const reached = rover.reached.has("pad");

  useFrame((dt) => {
    rover.setWheels(left, right);
    rover.step(dt);
    const last = trail[trail.length - 1];
    if (!last || Math.hypot(last.x - rover.pose.x, last.y - rover.pose.y) > 0.015) {
      trail.push({ x: rover.pose.x, y: rover.pose.y });
      if (trail.length > 600) trail.shift();
    }
    redraw();
  });

  useEffect(() => {
    if (reached) gate.pass();
  }, [reached, gate]);

  const reset = () => {
    rover.pose = { ...WORLD.start };
    rover.left = 0;
    rover.right = 0;
    rover.reached.clear();
    trail.length = 0;
    setLeft(0);
    setRight(0);
  };

  const { v, w } = wheelsToTwist(rover.left, rover.right, rover.params.wheelBase);

  return (
    <Stage
      aspect={16 / 9}
      onReset={reset}
      readouts={
        <Readouts>
          <Readout label="Forward speed" value={fmt(v, 2)} unit="m/s" />
          <Readout label="Turn rate" value={fmt(w, 2)} unit="rad/s" />
        </Readouts>
      }
      controls={
        <>
          <Slider label="Left wheel" value={left} onChange={setLeft} min={-1} max={1} step={0.05} origin={0} tone="orange" format={(x) => `${Math.round(x * 100)}%`} />
          <Slider label="Right wheel" value={right} onChange={setRight} min={-1} max={1} step={0.05} origin={0} tone="orange" format={(x) => `${Math.round(x * 100)}%`} />
        </>
      }
    >
      <World view={{ x: [-1.6, 1.6], y: [-1, 1] }} grid={0.1} scaleBar={false} label="A rover, a crate in the way, and a round pad to reach.">
        <WorldScene world={WORLD} reached={rover.reached} />
        <Trail points={trail} />
        <RoverGlyph pose={rover.pose} bumper={rover.bumper} wheelSpeeds={{ left: rover.left, right: rover.right }} />
      </World>
      {reached && (
        <StageBadge tone="green">
          <Check className="size-4" strokeWidth={2.5} /> On the pad
        </StageBadge>
      )}
    </Stage>
  );
}
