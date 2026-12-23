"use client";

import { useEffect, useState } from "react";
import { useGate } from "@/components/lesson";
import { useOnScreen } from "@/components/robot";
import { Readout, Readouts, Stage, useConst, useFrame, useRedraw } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { fmt } from "@/lib/math/vec";
import { RATES, WINDOWS, rateLabel, reading, slowdown, smooth, spanLabel } from "./pwm-model";
import { ScopeView } from "./scope-view";

export type PwmScopeProps = {
  /** Show the duty, switching rate and zoom sliders, and the readouts. Without them it is a trace to watch. */
  controls?: boolean;
  /** Duty cycle to begin with, percent. */
  duty?: number;
  /** Switching rate to begin with, Hz. One of the rates the slider offers. */
  rate?: number;
  /** Seconds across the picture to begin with. One of the widths the zoom slider offers. */
  span?: number;
  /** Hold Continue until the ripple reads 2.0% or less with the duty between 30% and 70%. */
  gate?: boolean;
  title?: string;
  caption?: string;
};

/** The scope's own time. It runs slower than life when the picture shows a short stretch, so the trace can be followed. */
class ScopeClock {
  seconds = 0;
  advance(dt: number, slow: number): void {
    this.seconds += dt / slow;
  }
}

function GatePass({ done }: { done: boolean }) {
  const gate = useGate({ hint: "Get the ripple down to 2% or less, with the duty between 30% and 70%." });
  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);
  return null;
}

const indexOf = (list: number[], value: number) => Math.max(0, list.indexOf(value));

/**
 * A scope on the wires between a motor driver and its motor: the voltage, switched fully on and off, and the
 * speed of the motor that follows it.
 *
 *   <PwmScope controls={false} />
 *   <PwmScope gate />
 */
export function PwmScope({ controls = true, duty: firstDuty = 50, rate: firstRate = 10, span: firstSpan = 1, gate = false, title = "Motor driver", caption }: PwmScopeProps) {
  const [percent, setPercent] = useState(firstDuty);
  const [rateIndex, setRateIndex] = useState(indexOf(RATES, firstRate));
  const [spanIndex, setSpanIndex] = useState(indexOf(WINDOWS, firstSpan));
  const clock = useConst(() => new ScopeClock());
  const redraw = useRedraw();
  const [frame, onScreen] = useOnScreen();

  const pulses = { duty: percent / 100, rate: RATES[rateIndex] };
  const span = WINDOWS[spanIndex];
  const slow = slowdown(span);
  const now = reading(pulses);
  const done = smooth(pulses);

  useFrame((dt) => {
    clock.advance(dt, slow);
    redraw();
  }, onScreen);

  return (
    <div ref={frame}>
      <Stage
        title={title}
        status={gate && done ? { tone: "green", text: "Smooth" } : null}
        aspect={2.4}
        aspectMobile={1.25}
        caption={caption}
        toolbar={<span className="tabular mr-1 whitespace-nowrap text-xs font-bold text-ink-3">{slow === 1 ? "Real time" : `Slowed ${slow}×`}</span>}
        onReset={
          controls
            ? () => {
                setPercent(firstDuty);
                setRateIndex(indexOf(RATES, firstRate));
                setSpanIndex(indexOf(WINDOWS, firstSpan));
              }
            : undefined
        }
        controlColumns={3}
        readouts={
          controls ? (
            <Readouts>
              <Readout label="Average voltage" value={fmt(now.volts, 1)} unit="V" tone="orange" />
              <Readout label="Average speed" value={fmt(now.speed, 1)} unit="rad/s" tone="accent" />
              <Readout label="Ripple" value={fmt(now.ripple, 1)} unit="%" />
            </Readouts>
          ) : undefined
        }
        controls={
          controls ? (
            <>
              {gate && <GatePass done={done} />}
              <Slider label="Duty" value={percent} onChange={setPercent} min={0} max={100} step={1} unit="%" tone="orange" />
              <Slider label="Switching rate" value={rateIndex} onChange={setRateIndex} min={0} max={RATES.length - 1} step={1} format={(i) => rateLabel(RATES[i])} />
              <Slider label="Time shown" value={spanIndex} onChange={setSpanIndex} min={0} max={WINDOWS.length - 1} step={1} format={(i) => spanLabel(WINDOWS[i])} />
            </>
          ) : undefined
        }
      >
        <ScopeView pulses={pulses} end={clock.seconds} span={span} average={controls} />
      </Stage>
    </div>
  );
}
