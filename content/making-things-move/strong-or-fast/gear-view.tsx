"use client";

import { useId, useMemo } from "react";
import { World, useWorld } from "@/components/stage";
import { Board, Gearmotor } from "@/components/robot/motor-bench/art";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import { MOTOR_TEETH, WHEEL_RADIUS, wheelTeeth } from "./gear-race-model";

/**
 * The close-up: the motor from the test stand, a gear on its shaft, and the gear it turns on the rover's wheel.
 * Drawn at true size on the same test board, in metres with the motor's shaft at the origin. The two shafts stay
 * where they are for every ratio, as they do in a real gearbox, so the two gears always share the same gap.
 */

/** Distance between the motor's shaft and the wheel's, m. */
const SHAFT_GAP = 0.03;
const DEG = 180 / Math.PI;
const px = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** Enough of the board for the two gears and the wheel. The motor runs off its left edge. */
const VIEW = { x: [-0.03, 0.067] as [number, number], y: [-0.0375, 0.0375] as [number, number] };

/** The outline of a gear centred on the origin with a tooth pointing along +x. Radii in pixels. */
function gearOutline(pitch: number, teeth: number): { d: string; root: number } {
  const size = (2 * pitch) / teeth;
  const tip = pitch + 0.9 * size;
  const root = pitch - 1.1 * size;
  const step = (2 * Math.PI) / teeth;
  const at = (radius: number, angle: number): string => `${(radius * Math.cos(angle)).toFixed(2)} ${(radius * Math.sin(angle)).toFixed(2)}`;
  let d = "";
  for (let k = 0; k < teeth; k++) {
    const a = k * step;
    d += `${k === 0 ? "M" : "L"}${at(root, a - 0.3 * step)}L${at(tip, a - 0.15 * step)}L${at(tip, a + 0.15 * step)}L${at(root, a + 0.3 * step)}`;
    d += `A${root.toFixed(2)} ${root.toFixed(2)} 0 0 1 ${at(root, a + 0.7 * step)}`;
  }
  return { d: `${d}Z`, root };
}

/** One gear seen face on. `turn` is how far it has turned, degrees clockwise. */
function Gear({ x, pitch, teeth, turn, colour }: { x: number; pitch: number; teeth: number; turn: number; colour: "accent" | "crate" }) {
  const w = useWorld();
  const cy = w.y(0);
  const { d, root } = useMemo(() => gearOutline(pitch, teeth), [pitch, teeth]);
  const lift = px(pitch * 0.09, 2, 4.5);
  const drop = px(pitch * 0.1, 3, 6);
  const face = `var(--${colour})`;
  const edge = `var(--${colour}-edge)`;
  const spin = `rotate(${turn.toFixed(2)})`;
  const holes = root > 26 ? 5 : root > 15 ? 3 : 0;
  return (
    <g aria-hidden strokeLinejoin="round">
      <path d={d} transform={`translate(${x} ${cy + drop}) ${spin}`} fill="var(--scene-shadow)" />
      <path d={d} transform={`translate(${x} ${cy}) ${spin}`} fill={edge} stroke={edge} strokeWidth={1.5} />
      <g transform={`translate(${x} ${cy - lift}) ${spin}`}>
        <path d={d} fill={face} stroke={face} strokeWidth={1.5} />
        {Array.from({ length: holes }, (_, k) => {
          const a = (k * 2 * Math.PI) / holes + 0.5;
          return <circle key={k} cx={Math.cos(a) * root * 0.56} cy={Math.sin(a) * root * 0.56} r={root * (holes === 5 ? 0.17 : 0.2)} fill={edge} />;
        })}
        {/* one pale mark, so a turn can be counted */}
        <circle cx={root * 0.8} cy={0} r={px(root * 0.11, 1.75, 4.5)} fill="var(--eye)" />
      </g>
      <circle cx={x} cy={cy - lift - root * 0.08} r={root * 0.82} fill="white" opacity={0.13} />
      <circle cx={x} cy={cy - lift} r={px(root * 0.24, 2.5, 7)} fill="var(--visor)" />
      <circle cx={x} cy={cy - lift} r={px(root * 0.1, 1.25, 3)} fill="var(--eye)" />
    </g>
  );
}

/** The rover's wheel behind its gear: a dark tyre and hub, with tread blocks that show it turning. */
function Tyre({ x, turn }: { x: number; turn: number }) {
  const w = useWorld();
  const cy = w.y(0);
  const r = w.s(WHEEL_RADIUS);
  const lift = px(r * 0.09, 3, 6);
  const rt = r - lift / 2;
  const ty = cy - lift / 2;
  return (
    <g aria-hidden>
      <circle cx={x} cy={cy + lift} r={r} fill="var(--scene-shadow)" />
      <circle cx={x} cy={cy} r={r} fill="color-mix(in oklab, var(--tyre) 62%, black)" />
      <circle cx={x} cy={ty} r={rt} fill="var(--tyre)" />
      <g transform={`translate(${x} ${ty}) rotate(${turn.toFixed(2)})`}>
        {Array.from({ length: 18 }, (_, k) => {
          const a = (k * 2 * Math.PI) / 18;
          return <line key={k} x1={Math.cos(a) * rt * 0.88} y1={Math.sin(a) * rt * 0.88} x2={Math.cos(a) * rt * 0.97} y2={Math.sin(a) * rt * 0.97} stroke="white" strokeOpacity={0.22} strokeWidth={px(rt * 0.045, 1.5, 3)} strokeLinecap="round" />;
        })}
        <circle cx={rt * 0.925} cy={0} r={px(rt * 0.06, 2, 4)} fill="var(--eye)" />
      </g>
      <circle cx={x} cy={ty - rt * 0.06} r={rt * 0.84} fill="white" opacity={0.07} />
    </g>
  );
}

function Parts({ ratio, turn, powered }: { ratio: number; turn: number; powered: boolean }) {
  const w = useWorld();
  const id = useId().replace(/:/g, "");
  const motorPitch = w.s(SHAFT_GAP / (1 + ratio));
  const wheelPitch = w.s(SHAFT_GAP) - motorPitch;
  const teeth = wheelTeeth(ratio);
  const wheelX = w.x(SHAFT_GAP);
  // With a tooth of the motor's gear pointing at the wheel, the wheel's gear must offer a gap: half a tooth round.
  const wheelTurn = 180 - 180 / teeth + turn * DEG;
  return (
    <>
      <Board />
      {/* the board is the edge of the picture: the motor runs off it, so cut everything there */}
      <clipPath id={id}>
        <rect x={9} y={9} width={Math.max(0, w.width - 18)} height={Math.max(0, w.height - 23)} rx={12} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <Gearmotor drive={powered ? 1 : 0} />
        <Tyre x={wheelX} turn={turn * DEG} />
        <Gear x={wheelX} pitch={wheelPitch} teeth={teeth} turn={wheelTurn} colour="crate" />
        <Gear x={w.x(0)} pitch={motorPitch} teeth={MOTOR_TEETH} turn={-turn * ratio * DEG} colour="accent" />
      </g>
    </>
  );
}

function Key({ colour, name, teeth, speed }: { colour: string; name: string; teeth: number; speed: number }) {
  return (
    <div className="flex flex-col gap-x-2 leading-4 @[13rem]:flex-row @[13rem]:items-baseline @[13rem]:justify-between">
      <span className="flex items-center gap-1.5 font-bold text-ink">
        <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", colour)} />
        {name}
      </span>
      <span className="tabular pl-4 text-ink-2 @[13rem]:pl-0">
        {teeth} teeth · {fmt(speed, 1)} rad/s
      </span>
    </div>
  );
}

export type GearViewProps = {
  /** Turns of the motor for one turn of the wheel. */
  ratio: number;
  /** How far the wheel has turned in this picture, rad. The motor's gear turns `ratio` times as far, the other way. */
  turn: number;
  /** Light the motor's cable: it is being driven, whether or not anything turns. */
  powered: boolean;
  /** True speeds of the two shafts right now, rad/s. */
  motorSpeed: number;
  wheelSpeed: number;
  /** True beside the course on a wide screen: the key goes under the picture. On a phone it goes beside it. */
  stacked: boolean;
};

/** The close-up and its key: which gear is which, how many teeth each has, and how fast each is really turning. */
export function GearView({ ratio, turn, powered, motorSpeed, wheelSpeed, stacked }: GearViewProps) {
  const teeth = wheelTeeth(ratio);
  const label = `A close-up of the drive. A gear with ${MOTOR_TEETH} teeth on the motor's shaft meshes with a gear with ${teeth} teeth on the rover's wheel${
    ratio === 1 ? ", so the two turn at the same speed" : `, so the wheel turns once for every ${Number(ratio.toFixed(2))} turns of the motor`
  }.`;
  return (
    <div className={cn("absolute inset-0 flex", stacked ? "flex-col" : "flex-row")}>
      <div className={cn("relative min-h-0 min-w-0", stacked ? "flex-1" : "basis-[60%]")}>
        <World view={VIEW} grid={false} scaleBar={false} padding={14} label={label}>
          <Parts ratio={ratio} turn={turn} powered={powered} />
        </World>
      </div>
      <div className={cn("@container flex min-w-0 flex-col justify-center gap-2 text-xs", stacked ? "px-3.5 pb-3" : "flex-1 py-2 pr-3")}>
        <Key colour="bg-accent" name="Motor gear" teeth={MOTOR_TEETH} speed={motorSpeed} />
        <Key colour="bg-(--crate)" name="Wheel gear" teeth={teeth} speed={wheelSpeed} />
        <p className="font-medium leading-4 text-ink-3">Close-up, at ¼ speed</p>
      </div>
    </div>
  );
}
