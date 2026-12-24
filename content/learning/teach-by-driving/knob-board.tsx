"use client";

import { useState } from "react";
import { useNotebook } from "@/components/robot/teach-recorder/store";
import { Stage, World, useWorld } from "@/components/stage";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { clamp } from "@/lib/math/vec";
import { BEAM_NAMES } from "@/lib/learn/corridor";
import { networkOf } from "@/lib/learn/jobs";
import { HIDDEN, INPUTS, KNOBS, type Network, Trainer } from "@/lib/learn/network";

/** Which knobs are lit. */
type Lit = "unit" | "turn" | "all";

/** Where the knobs of the turn begin: after five weights and an offset for each unit. */
const OUT = HIDDEN * (INPUTS + 1);
/** What every network starts from, before its first example. */
const FIRST: Network = new Trainer([]).knobs;
const PAPER = { x: [0, 1] as [number, number], y: [0, 1] as [number, number] };

/**
 * Step 3: the network with every one of its 113 knobs drawn as a small dial. A unit's row holds its six, the turn's 17 stand
 * apart, and lighting one part of them shows whose they are. The dials and the lines are the learner's own network once it is trained.
 */
export function KnobBoard() {
  const { book } = useNotebook("teach-by-driving");
  const own = networkOf(book, "laps")?.knobs ?? null;
  const [lit, setLit] = useState<Lit>("unit");
  const [unit, setUnit] = useState(4);
  const pick = (next: number) => {
    setUnit(next);
    setLit("unit");
  };
  const many = lit === "unit" ? INPUTS + 1 : lit === "turn" ? HIDDEN + 1 : KNOBS;

  return (
    <div data-knob-board={own ? "trained" : "new"} data-knobs-lit={many}>
      <Stage
        title="The network's knobs"
        status={{ tone: "accent", text: `${many} knobs lit` }}
        aspect={1.42}
        aspectMobile={0.84}
        backdrop="plain"
        controls={
          <>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-ink-2">Light up</span>
              <Segmented
                aria-label="Which knobs to light up"
                value={lit}
                onChange={setLit}
                className="self-start"
                options={[
                  { value: "unit", label: "One unit" },
                  { value: "turn", label: "The turn" },
                  { value: "all", label: "All of them" },
                ]}
              />
            </div>
            <Slider label="Unit" value={unit} onChange={pick} min={1} max={HIDDEN} step={1} tone="accent" />
            <p className="text-[0.9375rem] font-medium leading-snug text-ink-2 text-pretty sm:col-span-2" role="status">
              {lit === "unit" ? (
                <>
                  Unit {unit} has <b className="font-bold text-ink">6 knobs</b>: a weight for each of the five readings, and an offset. So has every other unit.
                </>
              ) : lit === "turn" ? (
                <>
                  The turn has <b className="font-bold text-ink">17 knobs</b>: a weight for each of the 16 units, and an offset.
                </>
              ) : (
                <>
                  <b className="font-bold text-ink">113 knobs</b>. Each is one number, and training sets them all.
                </>
              )}
            </p>
          </>
        }
        caption={own ? "This is your network as trained. A thicker line is a weight further from 0." : "Every network starts from these settings. Train yours, and the dials turn to what it learned."}
      >
        <World view={PAPER} padding={0} grid={false} scaleBar={false} label={`Five readings on the left, 16 units in the middle and one turn on the right. Every reading has a line to every unit, and every unit a line to the turn. Each unit holds six small dials. ${many} knobs are lit.`}>
          <Board knobs={own ?? FIRST} lit={lit} unit={unit} pick={pick} pickTurn={() => setLit("turn")} />
        </World>
      </Stage>
    </div>
  );
}

function Board({ knobs, lit, unit, pick, pickTurn }: { knobs: Network; lit: Lit; unit: number; pick: (unit: number) => void; pickTurn: () => void }) {
  const { width, height } = useWorld();
  const narrow = width < 480;
  const top = 34;
  const pitch = (height - top - 10) / HIDDEN;
  const r = narrow ? 4.3 : 6;
  const dial = 2 * r + (narrow ? 1.6 : 3);
  const edge = narrow ? 8 : 18;
  const input = { x: edge, wide: narrow ? 58 : 78, high: narrow ? 28 : 32 };
  const strip = { wide: (INPUTS + 1) * dial + (narrow ? 5 : 8), high: Math.min(pitch - 3, 2 * r + 7) };
  const output = { wide: narrow ? 46 : 66, high: narrow ? 50 : 56 };
  const outX = width - edge - output.wide;
  // The units stand a little right of the middle: 80 lines come in, and only 16 go out.
  const stripX = input.x + input.wide + (outX - input.x - input.wide - strip.wide) * 0.6;
  const weightX = stripX + strip.wide + r + (narrow ? 4 : 7);
  const middle = top + (HIDDEN * pitch) / 2;
  const rowY = (j: number) => top + (j + 0.5) * pitch;
  const inputY = (i: number) => middle + (i - (INPUTS - 1) / 2) * pitch * 3;
  const inLit = (j: number) => lit === "all" || (lit === "unit" && j === unit - 1);
  const outLit = lit !== "unit";
  const thick = (weight: number) => 0.8 + Math.min(4, Math.abs(weight) * 1.5);
  const stroke = (on: boolean) => (on ? { stroke: "var(--accent)", opacity: lit === "all" ? 0.4 : 0.85 } : { stroke: "var(--line-strong)", opacity: 0.45 });
  const bend = (x0: number, y0: number, x1: number, y1: number) => `M${x0} ${y0}C${(x0 + x1) / 2} ${y0} ${(x0 + x1) / 2} ${y1} ${x1} ${y1}`;
  // What is lit is drawn last, over the rest.
  const rows = Array.from({ length: HIDDEN }, (_, j) => j).sort((a, b) => Number(inLit(a)) - Number(inLit(b)));

  return (
    <g>
      {[
        { x: input.x + input.wide / 2, text: "5 readings" },
        { x: stripX + strip.wide / 2, text: "16 units" },
        { x: outX + output.wide / 2, text: "1 turn" },
      ].map(({ x, text }) => (
        <text key={text} x={x} y={20} textAnchor="middle" className="fill-ink-2 text-[0.8125rem] font-bold">
          {text}
        </text>
      ))}
      <g fill="none" strokeLinecap="round">
        {rows.map((j) =>
          BEAM_NAMES.map((name, i) => <path key={`${name}-${j}`} d={bend(input.x + input.wide, inputY(i), stripX, rowY(j))} strokeWidth={thick(knobs[j * (INPUTS + 1) + i])} {...stroke(inLit(j))} />),
        )}
        {rows.map((j) => (
          <path key={j} d={bend(weightX, rowY(j), outX, middle)} strokeWidth={thick(knobs[OUT + j])} {...stroke(outLit)} />
        ))}
      </g>
      {BEAM_NAMES.map((name, i) => (
        <g key={name}>
          <rect x={input.x} y={inputY(i) - input.high / 2} width={input.wide} height={input.high} rx={input.high / 2} fill="var(--cyan-soft)" stroke="var(--cyan)" strokeWidth={2} />
          <text x={input.x + input.wide / 2} y={inputY(i)} dy="0.36em" textAnchor="middle" className={narrow ? "fill-ink text-xs font-bold" : "fill-ink text-sm font-bold"}>
            {name}
          </text>
        </g>
      ))}
      {Array.from({ length: HIDDEN }, (_, j) => {
        const on = inLit(j);
        return (
          <g key={j} onClick={() => pick(j + 1)} className="cursor-pointer" data-unit={j + 1}>
            <rect x={stripX - 14} y={rowY(j) - pitch / 2} width={strip.wide + 14} height={pitch} fill="transparent" />
            <rect x={stripX} y={rowY(j) - strip.high / 2} width={strip.wide} height={strip.high} rx={strip.high / 2} fill={on ? "var(--accent-soft)" : "var(--sunken)"} stroke={on ? "var(--accent)" : "var(--line-strong)"} strokeWidth={on ? 2 : 1.25} />
            {Array.from({ length: INPUTS + 1 }, (_, k) => (
              <Dial key={k} x={stripX + strip.wide / 2 + (k - INPUTS / 2) * dial} y={rowY(j)} r={r} value={knobs[j * (INPUTS + 1) + k]} on={on} />
            ))}
          </g>
        );
      })}
      <g onClick={pickTurn} className="cursor-pointer" data-turn>
        {Array.from({ length: HIDDEN }, (_, j) => (
          <Dial key={j} x={weightX} y={rowY(j)} r={r} value={knobs[OUT + j]} on={outLit} />
        ))}
        <rect x={outX} y={middle - output.high / 2} width={output.wide} height={output.high} rx={14} fill={outLit ? "var(--accent-soft)" : "var(--sunken)"} stroke={outLit ? "var(--accent)" : "var(--line-strong)"} strokeWidth={outLit ? 2 : 1.25} />
        <text x={outX + output.wide / 2} y={middle - 9} dy="0.36em" textAnchor="middle" className={narrow ? "fill-ink text-xs font-bold" : "fill-ink text-sm font-bold"}>
          Turn
        </text>
        <Dial x={outX + output.wide / 2} y={middle + 12} r={r} value={knobs[OUT + HIDDEN]} on={outLit} />
      </g>
    </g>
  );
}

/** One knob, turned from straight up by its setting: right for more than 0, left for less. */
function Dial({ x, y, r, value, on }: { x: number; y: number; r: number; value: number; on: boolean }) {
  const angle = clamp(value / 2, -1, 1) * 135;
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill={on ? "var(--accent)" : "var(--ink-4)"} />
      <g style={{ transform: `rotate(${angle.toFixed(1)}deg)` }} className="transition-transform duration-700 ease-(--ease-in-out) motion-reduce:transition-none">
        <line y1={-r * 0.1} y2={-r * 0.78} stroke={on ? "var(--on-accent)" : "var(--surface)"} strokeWidth={r < 5 ? 1.5 : 2} strokeLinecap="round" />
      </g>
    </g>
  );
}
