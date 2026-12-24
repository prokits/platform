"use client";

import { useEffect, useState } from "react";
import { useGate } from "@/components/lesson";
import { Handle, Label, Line, Path, Readout, Readouts, Stage, World, useWorld } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { clamp, fmt } from "@/lib/math/vec";
import { type Example, bestGain, chooseSample, signed, totalMiss, useAnswers } from "./answers";

/** The steepest line the learner can drag to, rad/s, and the slider's step. No nine answers have a best k past 3.5. */
const STEEPEST = 3.5;
const STEP = 0.05;
/** This near the best k is found, rad/s. */
const NEAR = 0.1;
/** The plot is a World with the error across as it is, and 1 rad/s this high. */
const UP = 0.24;
const TOP = STEEPEST * UP;
const VIEW = { x: [-1.12, 1.12] as [number, number], y: [-TOP, TOP] as [number, number] };

const at = (error: number, turn: number) => ({ x: error, y: turn * UP });

/** Step 4: the nine answers as dots, and a line through the middle to drag until the misses are as small as they get. */
export function FitTheLine() {
  const { examples, count, sample } = useAnswers();
  const gate = useGate({ hint: "Find the line with the least total squared miss to continue." });
  const [dragged, setDragged] = useState<number | null>(null);

  const best = examples ? bestGain(examples) : 0;
  // Start well away from the answer, whatever the answers are.
  const k = dragged ?? (Math.abs(best) < 0.5 ? 2 : 0);
  const found = examples !== null && dragged !== null && Math.abs(k - best) <= NEAR + 1e-9;

  useEffect(() => {
    if (found) gate.pass();
  }, [found, gate]);

  if (!examples) {
    return (
      <div className="not-prose rounded-xl border-2 border-line bg-surface px-5 py-5" data-fit="empty">
        <p className="text-[0.9375rem] leading-snug text-ink-2">{count === 0 ? "The dots come from your nine answers in the step above, and there are none yet." : `You have given ${count} of the nine answers in the step above. Give the rest, and they show up here as dots.`}</p>
        <Button className="mt-4" size="sm" onClick={() => chooseSample(true)}>
          Use the sample answers
        </Button>
      </div>
    );
  }

  const move = (value: number) => setDragged(clamp(Math.round(value / STEP) * STEP, -STEEPEST, STEEPEST) + 0);
  const total = totalMiss(examples, k);

  return (
    <Stage
      title={sample ? "The sample answers" : "Your nine answers"}
      status={found ? { tone: "green", text: "Close to the best line" } : null}
      aspect={1.35}
      aspectMobile={1.05}
      backdrop="plain"
      caption={found ? verdict(best, sample) : undefined}
      readouts={
        <Readouts>
          <Readout label="Slope k" value={signed(k, 2).replace("+", "")} unit="rad/s" tone="accent" />
          <Readout label="Total squared miss" value={fmt(total, 2)} unit="(rad/s)²" />
        </Readouts>
      }
      controlColumns={1}
      controls={<Slider label="Slope k" value={k} onChange={move} min={-STEEPEST} max={STEEPEST} step={STEP} origin={0} tone="accent" unit="rad/s" />}
    >
      <World view={VIEW} padding={{ top: 26, right: 26, bottom: 30, left: 40 }} grid={false} scaleBar={false} label={`Nine dots, one for each answer, with the reading across from minus 1 to 1 and the turn up from minus 3 to 3 radians per second. ${examples.map(({ error, turn }) => `At ${error}, ${turn}`).join(". ")}. A blue line goes through the middle with a slope of ${fmt(k, 2)}. The total squared miss is ${fmt(total, 2)}.`}>
        <Axes />
        {examples.map(({ mm, error, turn }) => (
          <Line key={mm} a={at(error, turn)} b={at(error, k * error)} tone="ink-3" width={2} />
        ))}
        <Path points={[at(-1.1, k * -1.1), at(1.1, k * 1.1)]} tone="accent" width={4} />
        <Answers examples={examples} />
        <Handle at={at(1, k)} onDrag={(p) => move(p.y / UP)} label={`The end of the line. Its slope is ${fmt(k, 2)} radians per second. Drag it, or use the up and down arrow keys.`} step={STEP * UP * 1.01} r={10} hint={dragged === null} />
      </World>
    </Stage>
  );
}

/** What the best line means, for whoever's answers these are. */
function verdict(best: number, sample: boolean): string {
  if (sample) return "The sample answers turn harder where the reading is larger, and so does the line.";
  if (Math.abs(best) < 0.05) return "Your best line is flat. As a policy it would hardly steer at all, whatever it reads. To change that, give some firmer turns in the step above.";
  if (best < 0) return "Your best line slopes down: for the most part you turned away from the tape, so this policy would too. You can change your answers in the step above.";
  return "Your line slopes up: a positive reading, with the tape to the left, gives a left turn. The more it reads, the harder the turn.";
}

/** The answers as grey dots. Two that lie on each other, as at 25 and 40 mm with the same turn, get a ring round them. */
function Answers({ examples }: { examples: readonly Example[] }) {
  const w = useWorld();
  return (
    <g>
      {examples.map(({ mm, error, turn }, i) => {
        const p = w.p(at(error, turn));
        const twin = examples.some((other, j) => j < i && other.error === error && other.turn === turn);
        return twin ? <circle key={mm} cx={p.x} cy={p.y} r={10} fill="none" stroke="var(--ink-3)" strokeWidth={2} /> : <circle key={mm} cx={p.x} cy={p.y} r={6} fill="var(--ink-3)" stroke="var(--surface)" strokeWidth={1.5} />;
      })}
    </g>
  );
}

function Axes() {
  const w = useWorld();
  const left = w.x(-1.12);
  const right = w.x(1.12);
  return (
    <g>
      {[-3, -2, -1, 0, 1, 2, 3].map((turn) => (
        <g key={turn}>
          <line x1={left} x2={right} y1={w.y(turn * UP)} y2={w.y(turn * UP)} stroke={turn === 0 ? "var(--ink-3)" : "var(--grid)"} strokeWidth={turn === 0 ? 1.5 : 1} />
          <text x={left - 8} y={w.y(turn * UP)} dominantBaseline="middle" textAnchor="end" className="tabular fill-ink-3 text-xs font-semibold">
            {signed(turn, 0).replace("+", "")}
          </text>
        </g>
      ))}
      <line x1={w.x(0)} x2={w.x(0)} y1={w.y(TOP)} y2={w.y(-TOP)} stroke="var(--ink-3)" strokeWidth={1.5} />
      {[-1, -0.5, 0.5, 1].map((error) => (
        <text key={error} x={w.x(error)} y={w.y(-TOP) + 12} textAnchor="middle" className="tabular fill-ink-3 text-xs font-semibold">
          {signed(error, error % 1 === 0 ? 0 : 1).replace("+", "")}
        </text>
      ))}
      <Label at={{ x: -1.12, y: TOP }} dx={-30} dy={-12} anchor="start" tone="ink-3">
        Turn, rad/s (up is left)
      </Label>
      <Label at={{ x: 0, y: -TOP }} dy={18} tone="ink-3">
        Reading
      </Label>
    </g>
  );
}
