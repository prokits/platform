"use client";

import { useEffect, useRef, useState } from "react";
import { useGate } from "@/components/lesson";
import { Handle, Readout, Readouts, Stage, type StageStatus, World, useConst, useFrame, useRedraw } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { type Vec2, fmt } from "@/lib/math/vec";
import { LightGate, Track, Wheel } from "./encoder-art";
import { CIRCUMFERENCE, RULER, SLOTS, WHEEL_RADIUS, WheelEncoder } from "./encoder-model";

/** The side view: the ruler, with room for the wheel at either end of it. */
const VIEW = { x: [-0.04, RULER + 0.04] as [number, number], y: [-0.03, 0.07] as [number, number] };
/** What one press of an arrow key moves the handle by, m. It stands for one slot. */
const KEY_STEP = 0.001;
/** Ticks the wheel must spin on ice before the step counts it as seen. */
const SPUN = 90;
const HINT = "Roll the wheel one full turn along the ruler. Then switch Ice on and spin it.";

/** Passes the step's gate when `done` turns true. A component of its own, so a wheel with no gate registers none. */
function GatePass({ done }: { done: boolean }) {
  const gate = useGate({ hint: HINT });
  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);
  return null;
}

export type EncoderWheelProps = {
  /** Offer the Ice switch: on ice the wheel spins where it stands. */
  ice?: boolean;
  /** Show how far along the ruler the wheel is, as a number. */
  distance?: boolean;
  /** Hold Continue until the wheel has rolled one full turn with grip and has been spun on ice. */
  gate?: boolean;
  title?: string;
};

/**
 * One wheel of the rover on a ruler, with its encoder: a slotted disc and a light gate, shown close up underneath.
 * Drag the wheel to roll it. Every slot that passes the beam adds one tick.
 *
 *   <EncoderWheel />
 *   <EncoderWheel ice distance gate />
 */
export function EncoderWheel({ ice: offerIce = false, distance = false, gate = false, title = "A wheel and its encoder" }: EncoderWheelProps) {
  const [ice, setIce] = useState(false);
  const wheel = useConst(() => new WheelEncoder());
  const redraw = useRedraw();
  /** Where the pointer was at the last move of a drag, m along the ruler. Null between drags. */
  const last = useRef<number | null>(null);

  useFrame((dt) => {
    wheel.advance(dt, ice);
    redraw();
  }, wheel.busy);

  const drag = (point: Vec2) => {
    if (last.current === null) {
      // An arrow key: one slot, or ten with Shift, slowly enough to watch.
      wheel.step(Math.round((point.x - wheel.x) / KEY_STEP));
    } else if (ice) {
      wheel.spin(point.x - last.current);
      last.current = point.x;
    } else {
      wheel.rollTo(point.x);
      last.current = point.x;
    }
    redraw();
  };

  const rolled = wheel.farthest >= CIRCUMFERENCE - 1e-6;
  const spun = wheel.slipped >= SPUN;
  const atTurn = !ice && wheel.x >= CIRCUMFERENCE - 1e-6;
  const status: StageStatus | null = ice && spun ? { tone: "accent", text: "Spinning on the spot" } : atTurn ? { tone: "green", text: "One full turn" } : null;
  const ticks = wheel.ticks;
  const cm = wheel.x * 100;

  return (
    <Stage
      title={title}
      status={status}
      aspect={2}
      aspectMobile={1.42}
      onReset={() => {
        wheel.restart();
        setIce(false);
        redraw();
      }}
      caption="Below the wheel: its light gate, close up. Each slot that lets the beam through adds one tick."
      controlColumns={2}
      readouts={
        <Readouts>
          <Readout label="Ticks" tone="cyan" value={ticks.toLocaleString("en-GB")} />
          <Readout label="Turns" value={fmt(wheel.turns, 2)} />
          {distance && <Readout label="Distance" tone="accent" value={fmt(cm, 1)} unit="cm" />}
        </Readouts>
      }
      controls={
        <>
          {gate && <GatePass done={rolled && spun} />}
          <Button
            variant="secondary"
            className="self-center justify-self-start"
            onClick={() => {
              wheel.step(1);
              redraw();
            }}
            data-enter-passthrough
          >
            Turn by one slot
          </Button>
          {offerIce && <Switch checked={ice} onChange={setIce} label="Ice" />}
        </>
      }
    >
      <div className="absolute inset-0 flex flex-col">
        <div className="relative min-h-0 flex-[1.5]">
          <World
            view={VIEW}
            grid={false}
            scaleBar={false}
            padding={10}
            label={`A wheel of radius ${WHEEL_RADIUS * 1000} millimetres seen from the side, standing on ${ice ? "ice" : "the floor"} with a ruler along it. Its axle is ${fmt(cm, 1)} centimetres along the ruler. A disc with ${SLOTS} slots turns with the wheel, and a light gate at the top of the disc has counted ${ticks} ticks.`}
          >
            <Track ice={ice} />
            <Wheel x={wheel.x} turned={wheel.turned} />
            <Handle
              at={{ x: wheel.x, y: WHEEL_RADIUS }}
              onDrag={drag}
              onDragStart={() => {
                last.current = wheel.x;
              }}
              onDragEnd={() => {
                last.current = null;
              }}
              label="The wheel's axle. Drag it along the ruler to roll the wheel, or use the left and right arrow keys to turn it one slot at a time."
              tone="accent"
              r={8}
              step={KEY_STEP}
              hint
            />
          </World>
        </div>
        <div className="relative min-h-0 flex-1">
          <World view={{ x: [0, 1], y: [0, 1] }} grid={false} scaleBar={false} label={`The light gate close up, seen from above the wheel: a lamp, the rim of the slotted disc, and a light sensor. ${wheel.lit ? "A slot is in front of the lamp, so its light reaches the sensor." : "A tooth of the disc is in front of the lamp, so the sensor is dark."}`}>
            <LightGate turned={wheel.turned} lit={wheel.lit} blurred={wheel.blurred} />
          </World>
        </div>
      </div>
    </Stage>
  );
}
