"use client";

import { Pause, Play, StepForward } from "lucide-react";
import { useRef, useState } from "react";
import { Stage, useFrame } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Block, Process, Slab, Words } from "./scene";

/** Linux 0.01's own numbers: a process gets 15 ticks of the timer, which interrupts 100 times a second. F-L44 */
const TURN = 15;
const TICKS_PER_SECOND = 100;
const SLOWER = 12;
/** What the screen holds: not a multiple of two turns, so the runs of letters move along from line to line. */
const COLUMNS = 26;
const ROWS = 3;
/** It opens in the middle of a turn with the screen full, so that the still picture already shows the switches. */
const START = 67;

const NAMES = ["A", "B"] as const;
const whoAt = (tick: number) => Math.floor(tick / TURN) % 2;

/** Two processes, one processor and a timer: the first thing Torvalds got running, with 0.01's scheduler. F-L27 */
export function TickScene() {
  const [tick, setTick] = useState(START);
  const [running, setRunning] = useState(false);
  const owed = useRef(0);

  useFrame((dt) => {
    owed.current += (dt * TICKS_PER_SECOND) / SLOWER;
    const whole = Math.floor(owed.current);
    if (whole === 0) return;
    owed.current -= whole;
    setTick((n) => n + whole);
  }, running);

  const active = whoAt(tick);
  const left = TURN - (tick % TURN);
  const printed = Array.from({ length: tick }, (_, i) => NAMES[whoAt(i)]);
  const firstRow = Math.max(0, Math.ceil(tick / COLUMNS) - ROWS);
  const rows = Array.from({ length: ROWS }, (_, r) => printed.slice((firstRow + r) * COLUMNS, (firstRow + r + 1) * COLUMNS).join(""));

  return (
    <Stage
      title="Two processes share one processor"
      aspect={640 / 400}
      aspectMobile={640 / 400}
      onReset={() => {
        setRunning(false);
        setTick(START);
      }}
      controlColumns={1}
      controls={
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={() => setRunning((on) => !on)}>
            {running ? <Pause className="size-4" strokeWidth={2.5} aria-hidden /> : <Play className="size-4" strokeWidth={2.5} aria-hidden />}
            {running ? "Pause" : "Run"}
          </Button>
          <Button
            onClick={() => {
              setRunning(false);
              setTick((n) => n + 1);
            }}
          >
            <StepForward className="size-4" strokeWidth={2.5} aria-hidden />
            One tick
          </Button>
          <p className="tabular ml-auto text-[0.9375rem] font-semibold text-ink-2">
            Process {NAMES[active]} may run for {left} more {left === 1 ? "tick" : "ticks"}
          </p>
        </div>
      }
      caption={`This is how Linux 0.01 changed between processes, ${SLOWER} times slower than in reality. The clock ticks ${TICKS_PER_SECOND} times in each second, and a turn takes ${TURN} ticks. In this scene, the running process prints one letter in each tick.`}
    >
      <svg viewBox="0 0 640 400" className="block size-full" role="img" aria-label={`Process ${NAMES[active]} has the processor. The screen shows runs of the letters A and B, one run for each turn.`}>
        <Slab x={30} y={296} w={580} h={72} />
        <Words lines={["The kernel"]} x={56} y={332} size={20} fill="var(--mat)" anchor="start" />

        {/* the screen both of them print on */}
        <Block x={92} y={20} w={456} h={120} face="var(--visor)" edge="var(--tape)" />
        {rows.map((row, r) => (
          <text key={r} x={118} y={52 + r * 30} dominantBaseline="central" fontFamily="var(--font-mono)" fontSize={26} fontWeight={600} xmlSpace="preserve">
            {(row.match(/A+|B+/g) ?? []).map((run, i) => (
              <tspan key={i} fill={run[0] === "A" ? "var(--panel-cyan)" : "var(--lamp-light)"}>
                {run}
              </tspan>
            ))}
          </text>
        ))}

        {NAMES.map((name, i) => {
          const x = i === 0 ? 92 : 368;
          const on = active === i;
          const ink = on ? "var(--on-accent)" : "var(--ink)";
          return (
            <Process key={name} x={x} y={176} w={180} h={98} tone={on ? "studied" : "other"} name={[]}>
              <Words lines={[`Process ${name}`]} x={x + 90} y={206} size={24} fill={ink} />
              {/* its counter: one mark for each tick it has left */}
              {Array.from({ length: TURN }, (_, k) => (
                <rect key={k} x={x + 16 + k * 10} y={236} width={7} height={18} rx={2} fill={ink} opacity={k < (on ? left : TURN) ? 1 : 0.25} />
              ))}
            </Process>
          );
        })}

        {/* the processor, which stands under whoever has it */}
        <g className="transition-transform duration-200 ease-(--ease-out) motion-reduce:transition-none" style={{ transform: `translateX(${active === 0 ? 0 : 276}px)` }}>
          <rect x={139} y={310} width={86} height={46} rx={6} fill="var(--crate-edge)" transform="translate(40 0)" />
          <rect x={179} y={310} width={86} height={40} rx={6} fill="var(--crate)" />
          <Words lines={["386"]} x={222} y={331} size={21} fill="var(--tape)" />
        </g>

        {/* the timer: its hand goes round once in a turn */}
        <g>
          <circle cx={320} cy={232} r={31} fill="var(--orange)" />
          <circle cx={320} cy={226} r={31} fill="var(--raised)" />
          <circle cx={320} cy={226} r={26} fill="var(--orange-soft)" />
          <rect x={317.5} y={204} width={5} height={24} rx={2.5} fill="var(--orange)" transform={`rotate(${((tick % TURN) / TURN) * 360} 320 226)`} />
          <circle cx={320} cy={226} r={4.5} fill="var(--orange)" />
        </g>
      </svg>
    </Stage>
  );
}
