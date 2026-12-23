"use client";

import { useState } from "react";
import { useOnScreen } from "@/components/robot";
import { Dot, Readout, Readouts, RoverGlyph, Stage, World, WorldScene, useConst, useFrame, useRedraw } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { fmt } from "@/lib/math/vec";
import { type World as SimWorld, room } from "@/lib/sim";
import { PulsedRover, rateLabel, surge } from "./pwm-model";

/** Switching rates on offer, Hz. */
const RATES = [1, 2, 3, 5, 7, 10, 15, 20, 30, 50, 70, 100, 150, 200];
const START = -0.9;
/** How far a run goes, m. */
const RUN = 1.8;
/** A mark is printed on the floor this often, s. Even marks mean even speed. */
const MARK_EVERY = 0.13;

const FLOOR: SimWorld = { bounds: room(2.2, 0.7), obstacles: [], start: { x: START, y: 0, theta: 0 } };

/** One run along the floor: the rover's motion and the marks it has left behind. */
class Run {
  rover = new PulsedRover();
  marks: number[] = [];

  restart(): void {
    this.rover.restart();
    this.marks = [];
  }

  /** Advance by `dt` seconds at 50% duty. True once the rover has reached the far end. */
  advance(rate: number, dt: number): boolean {
    const until = this.rover.time + dt;
    while (this.rover.time < until - 1e-9 && this.rover.distance < RUN) {
      const next = (this.marks.length + 1) * MARK_EVERY;
      this.rover.advance({ duty: 0.5, rate }, Math.min(until, next) - this.rover.time);
      if (this.rover.time >= next - 1e-9) this.marks.push(this.rover.distance);
    }
    return this.rover.distance >= RUN;
  }
}

/**
 * A rover driven at 50% by pulses, at a switching rate the learner picks. Slow pulses make it surge: the marks
 * it leaves at even moments bunch up and spread out.
 *
 *   <PulseRover />
 */
export function PulseRover({ rate: first = 2, title = "Pulsed drive", caption }: { rate?: number; title?: string; caption?: string }) {
  const [index, setIndex] = useState(Math.max(0, RATES.indexOf(first)));
  const [phase, setPhase] = useState<"idle" | "running" | "over">("idle");
  const run = useConst(() => new Run());
  const redraw = useRedraw();
  const [frame, onScreen] = useOnScreen();
  const rate = RATES[index];
  const swing = surge({ duty: 0.5, rate });

  useFrame((dt) => {
    if (run.advance(rate, dt)) setPhase("over");
    redraw();
  }, phase === "running" && onScreen);

  const drive = () => {
    run.restart();
    setPhase("running");
  };

  const speed = phase === "running" ? run.rover.speed : 0;
  const x = START + Math.min(run.rover.distance, RUN);

  return (
    <div ref={frame}>
      <Stage
        title={title}
        status={phase === "over" ? { tone: "ink", text: `${fmt(run.rover.time, 1)} s` } : null}
        aspect={2.9}
        aspectMobile={2.4}
        caption={caption}
        onReset={() => {
          run.restart();
          setPhase("idle");
        }}
        controlColumns={2}
        readouts={
          <Readouts>
            <Readout label="Speed now" value={fmt(speed, 2)} unit="m/s" tone="accent" />
            <Readout label="Slowest in a cycle" value={fmt(swing.slowest, 2)} unit="m/s" />
            <Readout label="Fastest in a cycle" value={fmt(swing.fastest, 2)} unit="m/s" />
          </Readouts>
        }
        controls={
          <>
            <Slider label="Switching rate" value={index} onChange={setIndex} min={0} max={RATES.length - 1} step={1} format={(i) => rateLabel(RATES[i])} tone="orange" />
            <Button variant="primary" className="self-end justify-self-start" onClick={drive} data-enter-passthrough>
              {phase === "idle" ? "Drive" : "Drive again"}
            </Button>
          </>
        }
      >
        <World view={{ x: [-1.1, 1.1], y: [-0.35, 0.35] }} grid={false} scaleBar={false} label={`A rover on a long empty floor, driven at 50% duty with the power switched ${rate} times a second. It leaves a mark on the floor every ${MARK_EVERY} seconds.`}>
          <WorldScene world={FLOOR} />
          {run.marks.map((distance, i) => (
            <Dot key={i} at={{ x: START + distance, y: 0 }} r={2} tone="accent" />
          ))}
          <RoverGlyph pose={{ x, y: 0, theta: 0 }} wheelSpeeds={{ left: speed, right: speed }} />
        </World>
      </Stage>
    </div>
  );
}
