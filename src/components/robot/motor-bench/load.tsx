"use client";

import { Play, Square } from "lucide-react";
import { useState } from "react";
import { Readout, Readouts, Stage, type StageStatus, World, useConst, useRedraw, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { clamp, fmt } from "@/lib/math/vec";
import { BENCH_GAIN, BENCH_GEARMOTOR, BENCH_SUPPLY } from "@/lib/sim/bench-motor";
import { useOnScreen } from "../use-on-screen";
import { Board, FLANGE_RADIUS, Gearmotor, HANGER_LENGTH, Hanger, Shelf, Spool } from "./art";
import { Chart, ChartText } from "./chart";
import { GatePass } from "./gate-pass";
import { Keyed, Panes } from "./parts";
import { LIFT_TRAVEL, LiftRig } from "./rig";
import { useFixedStep } from "./use-fixed-step";

export type LoadBenchProps = {
  /** Lowest and highest voltage on the slider. Absent: fixed at 6 V. */
  voltageSlider?: [number, number];
  /** Lightest and heaviest hanging mass, g. */
  massRange: [number, number];
  /** Hold Continue until the mass is left within this many grams of the stall mass, stalled. Null: no gate. */
  within: number | null;
  /** Name the two ends of the line: "No-load speed" and "Stall torque". */
  lineLabels: boolean;
  title: string;
  caption?: string;
};

/** Height of the hanger's hook when the mass rests on the shelf, and of the shelf itself, m (the shaft is at zero). */
const HOOK_REST = -(FLANGE_RADIUS + 0.006) - LIFT_TRAVEL;
const SHELF = HOOK_REST - HANGER_LENGTH;
const VIEW = { x: [-0.127, 0.074] as [number, number], y: [SHELF - 0.014, 0.034] as [number, number] };
/** Torque per volt at a standstill, N·m per V: the line meets the torque axis at this × the voltage. */
const STALL_PER_VOLT = BENCH_GEARMOTOR.motorStallTorque / BENCH_SUPPLY;
const TORQUE_MAX = 0.12;

/** Load mode: a mass on a string winds onto a spool, and the motor trades speed for torque along a straight line. */
export function LoadBench({ voltageSlider, massRange, within, lineLabels, title, caption }: LoadBenchProps) {
  const [lightest, heaviest] = massRange;
  const rig = useConst(() => new LiftRig(clamp(100, lightest, heaviest), within));
  const [awake, setAwake] = useState(false);
  const redraw = useRedraw();
  const reduced = useReducedMotion();
  const [frame, onScreen] = useOnScreen();

  useFixedStep(() => {
    rig.setJump(reduced);
    rig.step();
    if (rig.idle) setAwake(false);
  }, awake && onScreen);

  const wake = () => {
    setAwake(true);
    redraw();
  };

  const point = rig.point;
  const volts = rig.voltage;
  const found = rig.found && rig.stalled && rig.nearStall;
  const status: StageStatus | null = found ? { tone: "green", text: `Stalls at ${Math.round(rig.grams)} g` } : rig.stalled ? { tone: "red", text: "Stalled" } : null;
  const label = `A small gearmotor on a test board with a spool on its shaft. A string from the spool holds ${Math.round(rig.grams)} grams. ${
    !rig.on ? "The motor is off." : rig.stalled ? "The motor is on and cannot lift it." : `The motor is lifting it at ${fmt(point.liftSpeed * 100, 1)} centimetres per second.`
  }`;

  return (
    <div ref={frame}>
      <Stage
        title={title}
        status={status}
        aspect={1.72}
        aspectMobile={0.72}
        caption={caption}
        onReset={() => {
          rig.reset();
          setAwake(false);
          redraw();
        }}
        controlColumns={1}
        readouts={
          <Readouts>
            <Readout label="Load torque" value={fmt(point.loadTorque, 3)} unit="N·m" />
            <Readout label={<Keyed colour="accent">Speed</Keyed>} value={fmt(rig.on ? point.speed : 0, 1)} unit="rad/s" />
            <Readout label="Lift speed" value={fmt(rig.on ? point.liftSpeed * 100 : 0, 1)} unit="cm/s" />
          </Readouts>
        }
        controls={
          <div className="flex flex-col gap-4">
            {within !== null && <GatePass hint="Press Lift, then find the lightest mass it cannot lift." done={rig.found} />}
            <div className={cn("grid gap-x-8 gap-y-4", voltageSlider && "sm:grid-cols-2")}>
              <Slider
                label="Hanging mass"
                value={rig.grams}
                onChange={(grams) => {
                  rig.setMass(grams);
                  wake();
                }}
                min={lightest}
                max={heaviest}
                step={10}
                unit="g"
                tone="ink"
              />
              {voltageSlider && (
                <Slider
                  label="Voltage"
                  value={volts}
                  onChange={(value) => {
                    rig.setVoltage(value);
                    wake();
                  }}
                  min={voltageSlider[0]}
                  max={voltageSlider[1]}
                  step={0.1}
                  decimals={1}
                  unit="V"
                  tone="orange"
                />
              )}
            </div>
            <Button
              variant={rig.on ? "secondary" : "primary"}
              data-enter-passthrough
              className="w-full sm:ml-auto sm:w-auto"
              onClick={() => {
                if (rig.on) rig.stop();
                else rig.start();
                wake();
              }}
            >
              {rig.on ? (
                <>
                  <Square aria-hidden className="size-3.5" strokeWidth={3} /> Stop
                </>
              ) : (
                <>
                  <Play aria-hidden className="size-4" strokeWidth={2.5} /> Lift
                </>
              )}
            </Button>
          </div>
        }
      >
        <Panes
          phone={55}
          laptop={46}
          scene={
            <World view={VIEW} grid={false} scaleBar={false} padding={20} label={label}>
              <Board />
              <Shelf top={SHELF} from={-0.032} to={0.07} />
              <Gearmotor drive={rig.on ? volts / BENCH_SUPPLY : 0} />
              <Hanger top={HOOK_REST + rig.height} grams={rig.grams} />
              <Spool angle={rig.angle} />
            </World>
          }
          chart={
            <Chart
              x={[0, TORQUE_MAX]}
              y={[0, 16]}
              xStep={0.02}
              yStep={4}
              xDecimals={2}
              yDecimals={0}
              xLabel="Load torque (N·m)"
              yLabel="Speed (rad/s)"
              keys={[
                { label: `Motor at ${fmt(volts, voltageSlider ? 1 : 0)} V`, colour: "var(--accent)" },
                ...(voltageSlider && volts < BENCH_SUPPLY - 0.05 ? [{ label: `At ${BENCH_SUPPLY} V`, colour: "var(--ink-3)", dashed: true }] : []),
              ]}
              label={`The motor's speed against load torque at ${fmt(volts, 1)} volts: a straight line from ${fmt(BENCH_GAIN * volts, 1)} radians per second with no load down to a stall at ${fmt(STALL_PER_VOLT * volts, 2)} newton metres. The load is ${fmt(point.loadTorque, 3)} newton metres, where the speed is ${fmt(point.speed, 1)}.`}
            >
              {(box) => {
                const free = BENCH_GAIN * volts;
                const stall = STALL_PER_VOLT * volts;
                const over = point.stalled;
                const loadX = box.x(Math.min(point.loadTorque, TORQUE_MAX));
                const dot = over ? { x: box.x(stall), y: box.y(0) } : { x: loadX, y: box.y(point.speed) };
                const colour = over && rig.on ? "var(--red)" : "var(--accent)";
                // "Stall torque" sits beside the foot of the line when there is room to its right, and otherwise above it,
                // clear of the line, which is steeper on a tall chart.
                const room = box.right + 8 - box.x(stall);
                const steep = (box.y(0) - box.y(free)) / Math.max(1, box.x(stall) - box.x(0));
                const stallLabel = room >= 92 ? { x: box.x(stall) + 88, y: box.y(0) - 15 } : { x: box.right + 8, y: box.y(0) - Math.max(20, (78 - room) * steep + 16) };
                return (
                  <g fill="none" strokeLinecap="round">
                    {voltageSlider && volts < BENCH_SUPPLY - 0.05 && (
                      <line x1={box.x(0)} y1={box.y(BENCH_GAIN * BENCH_SUPPLY)} x2={box.x(BENCH_GEARMOTOR.motorStallTorque)} y2={box.y(0)} stroke="var(--ink-3)" strokeWidth={2} strokeDasharray="4 6" opacity={0.7} />
                    )}
                    {/* the load: straight up from its torque to the line, then across to the speed */}
                    {over ? (
                      <line x1={loadX} y1={box.bottom} x2={loadX} y2={box.top} stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="3 4" />
                    ) : (
                      <path d={`M${dot.x} ${box.bottom}V${dot.y}H${box.left}`} stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="3 4" />
                    )}
                    <line x1={box.x(0)} y1={box.y(free)} x2={box.x(stall)} y2={box.y(0)} stroke="var(--accent)" strokeWidth={3.5} />
                    {lineLabels && (
                      <>
                        <circle cx={box.x(0)} cy={box.y(free)} r={4.5} fill="var(--sunken)" stroke="var(--accent)" strokeWidth={2.5} />
                        <circle cx={box.x(stall)} cy={box.y(0)} r={4.5} fill="var(--sunken)" stroke="var(--accent)" strokeWidth={2.5} />
                        <ChartText x={box.x(0) + 12} y={box.y(free) - 3}>
                          No-load speed
                        </ChartText>
                        <ChartText x={stallLabel.x} y={stallLabel.y} anchor="end">
                          Stall torque
                        </ChartText>
                      </>
                    )}
                    {rig.on ? <circle cx={dot.x} cy={dot.y} r={7} fill={colour} stroke="var(--sunken)" strokeWidth={3} /> : <circle cx={dot.x} cy={dot.y} r={6} fill="var(--sunken)" stroke={colour} strokeWidth={3} />}
                  </g>
                );
              }}
            </Chart>
          }
        />
      </Stage>
    </div>
  );
}
