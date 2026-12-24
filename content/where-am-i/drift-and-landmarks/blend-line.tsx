"use client";

import { type CSSProperties, useState } from "react";
import { Label, Readout, Readouts, Stage, World, useWorld } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { fmt } from "@/lib/math/vec";

/** What the two sources say, m along the tape. The stripe crosses it at 1.00 m. */
const COUNT = 1.1;
const STRIPE = 1.0;
/** Where both sliders start, cm: equally unsure, so the blend starts half way. */
const START = 4;
/** The sliders' ends, cm. */
const LEAST = 2;
const MOST = 10;
/** Enough tape for the widest bar on either side, m. */
const VIEW = { x: [0.885, 1.215], y: [-0.001, 0.001] } as { x: [number, number]; y: [number, number] };
const MARKS = [0.9, 1.0, 1.1, 1.2];
/** Readouts sit two to a row on a phone, so four of them make a tidy block. */
const PAIR = "max-sm:min-w-[45%]";

/** Two estimates blended with weights of 1 ÷ wobble². Wobbles in cm; the count's share is from 0 to 1. */
function blendOf(count: number, stripe: number) {
  const a = 1 / count ** 2;
  const b = 1 / stripe ** 2;
  return { at: (a * COUNT + b * STRIPE) / (a + b), wobble: 1 / Math.sqrt(a + b), share: a / (a + b) };
}

/**
 * Lesson 7.2's blend: where the wheel count says the rover is, where a stripe says it is, and the weighted average
 * of the two. The learner sets how much each one wobbles and watches the blend move toward the steadier one.
 */
export function BlendLine() {
  const [count, setCount] = useState(START);
  const [stripe, setStripe] = useState(START);
  const blend = blendOf(count, stripe);
  const share = Math.round(blend.share * 100);
  const reset = () => {
    setCount(START);
    setStripe(START);
  };
  const label = `Three rows above a strip of tape marked in metres. The count says ${fmt(COUNT, 2)} metres, give or take ${count} centimetres. The stripe says ${fmt(STRIPE, 2)} metres, give or take ${stripe} centimetres. The blend is ${fmt(blend.at, 2)} metres, give or take ${fmt(blend.wobble, 1)} centimetres.`;

  return (
    <Stage
      title="Count, stripe and blend"
      aspect="auto"
      onReset={count !== START || stripe !== START ? reset : undefined}
      readouts={
        <Readouts>
          <Readout className={PAIR} label="Count's share" value={String(share)} unit="%" tone="violet" />
          <Readout className={PAIR} label="Stripe's share" value={String(100 - share)} unit="%" tone="cyan" />
          <Readout className={PAIR} label="Blend" value={fmt(blend.at, 2)} unit="m" tone="violet" />
          <Readout className={PAIR} label="Blend's wobble" value={fmt(blend.wobble, 1)} unit="cm" tone="violet" />
        </Readouts>
      }
      controls={
        <>
          <Slider label="Count's wobble" value={count} onChange={setCount} min={LEAST} max={MOST} step={1} unit="cm" tone="violet" />
          <Slider label="Stripe's wobble" value={stripe} onChange={setStripe} min={LEAST} max={MOST} step={1} unit="cm" tone="cyan" />
        </>
      }
    >
      <div className="relative h-72 w-full">
        <World view={VIEW} grid={false} scaleBar={false} label={label}>
          <g style={{ "--sunken": "var(--mat)" } as CSSProperties}>
            <Tape />
            <Source row={0} at={COUNT} wobble={count} tone="violet" text={`The count says ${fmt(COUNT, 2)} m`} />
            <Source row={1} at={STRIPE} wobble={stripe} tone="cyan" text={`The stripe says ${fmt(STRIPE, 2)} m`} />
            <Source row={2} at={blend.at} wobble={blend.wobble} tone="violet" text={`Blend ${fmt(blend.at, 2)} m`} ring />
          </g>
        </World>
      </div>
    </Stage>
  );
}

/** The middle of each row's bar and of the tape, in pixels from the top of the picture. */
const rowY = (row: number) => 54 + row * 62;
const TAPE_Y = 232;

/** One source: a dot where it says the rover is, on a bar as wide as it wobbles. The blend's dot is a ring. */
function Source({ row, at, wobble, tone, text, ring = false }: { row: number; at: number; wobble: number; tone: "violet" | "cyan"; text: string; ring?: boolean }) {
  const w = useWorld();
  const half = w.s(wobble / 100);
  const y = rowY(row);
  return (
    <g>
      <rect x={w.x(at) - half} y={y - 11} width={half * 2} height={22} rx={11} fill={`var(--${tone})`} fillOpacity={0.24} />
      <circle cx={w.x(at)} cy={y} r={ring ? 8 : 9} fill={ring ? "var(--mat)" : `var(--${tone})`} stroke={ring ? `var(--${tone})` : undefined} strokeWidth={ring ? 4.5 : undefined} />
      <Label at={{ x: at, y: 0 }} dy={y - 24 - w.y(0)} tone={tone} size="sm" bold>
        {text}
      </Label>
    </g>
  );
}

/** The floor, the tape the rover follows and the stripe across it, with metres from the start written below. */
function Tape() {
  const w = useWorld();
  return (
    <g>
      <rect x={6} y={6} width={w.width - 12} height={w.height - 12} rx={14} fill="var(--mat)" />
      <rect x={6} y={TAPE_Y - 8} width={w.width - 12} height={16} fill="var(--tape)" />
      <rect x={w.x(STRIPE) - 8} y={TAPE_Y - 20} width={16} height={40} rx={2} fill="var(--tape)" />
      {MARKS.map((m) => (
        <Label key={m} at={{ x: m, y: 0 }} dy={TAPE_Y + 34 - w.y(0)} tone="ink-3" size="sm" bold>
          {`${fmt(m, 1)} m`}
        </Label>
      ))}
    </g>
  );
}
