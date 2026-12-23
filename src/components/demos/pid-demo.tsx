"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Plot, Readout, Readouts, SeriesBuffer, Stage, useConst, useFrame, useRedraw } from "@/components/stage";
import { fmt } from "@/lib/math/vec";
import { Motor, Pid, stepMetrics } from "@/lib/sim";

const WINDOW = 6;

/**
 * Reference widget: tune a PID position controller on a motor and watch the step response.
 * Shows the pattern for plots: SeriesBuffers filled inside useFrame, drawn by <Plot>.
 */
export function PidDemo({ caption }: { caption?: string }) {
  const [kp, setKp] = useState(6);
  const [ki, setKi] = useState(0);
  const [kd, setKd] = useState(0.15);
  const [setpoint, setSetpoint] = useState(1);

  const motor = useConst(() => new Motor({ gain: 2.4, tau: 0.22, load: 0.6, maxInput: 12 }));
  const pid = useConst(() => new Pid({ kp, ki, kd }, { outputMin: -12, outputMax: 12 }));
  const position = useConst(() => new SeriesBuffer(1200));
  const target = useConst(() => new SeriesBuffer(1200));
  const redraw = useRedraw();

  useFrame((dt) => {
    pid.gains = { kp, ki, kd };
    // Control at 200 Hz no matter the display's frame rate.
    const n = Math.max(1, Math.round(dt / 0.005));
    for (let i = 0; i < n; i++) {
      const u = pid.update(setpoint, motor.position, dt / n);
      motor.step(u, dt / n);
    }
    position.push(motor.time, motor.position);
    target.push(motor.time, setpoint);
    redraw();
  });

  const restart = () => {
    motor.reset(0);
    pid.reset();
    position.clear();
    target.clear();
    setSetpoint(1);
  };

  const metrics = stepMetrics(position.points, setpoint, 0);

  return (
    <Stage
      aspect={16 / 8}
      title="Holding a position"
      caption={caption}
      onReset={restart}
      readouts={
        <Readouts>
          <Readout label="Position" value={fmt(motor.position, 2)} unit="rad" tone="blue" />
          <Readout label="Error" value={fmt(setpoint - motor.position, 2)} unit="rad" />
          <Readout label="Motor command" value={fmt(motor.input, 1)} unit="V" tone="orange" />
          <Readout label="Overshoot" value={fmt(metrics.overshoot * 100, 0)} unit="%" />
        </Readouts>
      }
      controls={
        <>
          <Slider label="P gain" value={kp} onChange={setKp} min={0} max={30} step={0.5} tone="blue" />
          <Slider label="I gain" value={ki} onChange={setKi} min={0} max={20} step={0.5} tone="blue" />
          <Slider label="D gain" value={kd} onChange={setKd} min={0} max={2} step={0.05} tone="blue" />
          <div className="flex items-end">
            <Button onClick={() => setSetpoint((s) => (s === 1 ? 0 : 1))}>Move the target to {setpoint === 1 ? "0" : "1"} rad</Button>
          </div>
        </>
      }
    >
      <Plot
        x={{ window: WINDOW }}
        y={[-0.4, 1.8]}
        xLabel="Time (s)"
        yLabel="Shaft angle (rad)"
        label="Step response of the motor position under PID control."
        series={[
          { id: "target", label: "Target", tone: "ink-3", points: target.points, dashed: true, stepped: true, width: 1.5 },
          { id: "position", label: "Position", tone: "blue", points: position.points, width: 2.25 },
        ]}
      />
    </Stage>
  );
}
