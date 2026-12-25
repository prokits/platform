"use client";

import { useEffect, useState } from "react";
import { Slider } from "@/components/ui/slider";
import { useGate } from "@/components/lesson";
import { Readout, Readouts, RoverGlyph, Stage, Trail, World, WorldScene, useConst, useFrame, useRedraw } from "@/components/stage";
import { type Vec2, fmt } from "@/lib/math/vec";
import { Rover, type World as SimWorld, room, wheelsToTwist } from "@/lib/sim";

const WORLD: SimWorld = {
  bounds: room(2, 1.25),
  obstacles: [{ kind: "rect", x: 0.05, y: -0.12, w: 0.22, h: 0.55 }],
  goals: [{ id: "pad", x: 0.68, y: 0.3, r: 0.15, label: "Pad" }],
  start: { x: -0.7, y: -0.32, theta: 0 },
};

/**
 * What changes from frame to frame lives in a class of its own, with methods that change it. The lint rules do not let a
 * component write to a value it got from a hook, and a method keeps everything a reset has to undo in one place.
 */
class Drive {
  readonly rover = new Rover(WORLD, { motorTau: 0.12 });
  readonly trail: Vec2[] = [];

  step(dt: number, left: number, right: number) {
    const { rover, trail } = this;
    rover.setWheels(left, right);
    rover.step(dt);
    const last = trail[trail.length - 1];
    if (last && Math.hypot(last.x - rover.pose.x, last.y - rover.pose.y) <= 0.015) return;
    trail.push({ x: rover.pose.x, y: rover.pose.y });
    if (trail.length > 600) trail.shift();
  }

  restart() {
    const { rover, trail } = this;
    rover.pose = { ...WORLD.start };
    rover.left = 0;
    rover.right = 0;
    rover.reached.clear();
    trail.length = 0;
  }
}

/** Steer the rover around a crate and onto the pad using only the two wheel speeds. */
export function ReachPad() {
  const [left, setLeft] = useState(0);
  const [right, setRight] = useState(0);
  const drive = useConst(() => new Drive());
  const { rover, trail } = drive;
  const redraw = useRedraw();
  const gate = useGate({ hint: "Drive the rover onto the pad to continue." });
  const reached = rover.reached.has("pad");

  useFrame((dt) => {
    drive.step(dt, left, right);
    redraw();
  });

  useEffect(() => {
    if (reached) gate.pass();
  }, [reached, gate]);

  const reset = () => {
    drive.restart();
    setLeft(0);
    setRight(0);
  };

  const { v, w } = wheelsToTwist(rover.left, rover.right, rover.params.wheelBase);

  return (
    <Stage
      aspect={16 / 10}
      title="Reach the pad"
      status={reached ? { tone: "green", text: "On the pad" } : null}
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
      <World view={{ x: [-1, 1], y: [-0.625, 0.625] }} grid={false} scaleBar={false} label="A rover, a crate in the way, and a round pad to reach.">
        <WorldScene world={WORLD} reached={rover.reached} />
        <Trail points={trail} tone="accent" width={3} />
        <RoverGlyph pose={rover.pose} bumper={rover.bumper} wheelSpeeds={{ left: rover.left, right: rover.right }} />
      </World>
    </Stage>
  );
}
