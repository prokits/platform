"use client";

import { type ReactNode, useId } from "react";
import { useWorld } from "@/components/stage";
import { cn } from "@/lib/cn";
import type { World as SimWorld } from "@/lib/sim";
import type { Move } from "./model";

/** A floor that reaches past every edge of the picture, for a camera that moves over it. */
export const FLOOR: SimWorld = { bounds: { minX: -60, maxX: 60, minY: -60, maxY: 60 }, walled: false, obstacles: [], goals: [], start: { x: 0, y: 0, theta: 0 } };

/* -------------------------------------------------------------------------- */
/*  Numbers as the page prints them                                           */
/* -------------------------------------------------------------------------- */

const MINUS = "−";

/** A number with between `least` and `most` decimals, and a true minus sign. −0 prints as 0. */
export function num(value: number, least = 2, most = least): string {
  let text = value.toFixed(most);
  if (most > least && text.includes(".")) {
    const keep = text.indexOf(".") + 1 + least;
    while (text.length > keep && text.endsWith("0")) text = text.slice(0, -1);
    if (text.endsWith(".")) text = text.slice(0, -1);
  }
  if (Number(text) === 0) text = text.replace("-", "");
  return text.replace("-", MINUS);
}

/** An angle in degrees, to at most `most` decimals: 30°, 8.2°. */
export const degrees = (radians: number, most = 1): string => `${num((radians * 180) / Math.PI, 0, most)}°`;

/** "a + b" as a person writes it: adding a negative number is written as taking it away. */
export const plus = (a: string, b: number, text: string): string => (b < 0 ? `${a} ${MINUS} ${text.replace(MINUS, "")}` : `${a} + ${text}`);

/** "a − b", with taking away a negative number written as adding it. */
export const minus = (a: string, b: number, text: string): string => (b < 0 ? `${a} + ${text.replace(MINUS, "")}` : `${a} ${MINUS} ${text}`);

/** An angle folded into −180° to 180°, rad. */
export function wrap(theta: number): number {
  const turn = Math.PI * 2;
  return theta - turn * Math.round(theta / turn);
}

/* -------------------------------------------------------------------------- */
/*  Rulers along the picture's edges                                          */
/* -------------------------------------------------------------------------- */

/**
 * The room's x along the bottom edge of the picture and its y up the left edge, in metres. The ticks belong to the
 * floor, so they slide when the camera moves. Goes inside a <World>.
 */
export function Rulers({ step = 0.1, every = 2 }: { step?: number; every?: number }) {
  const w = useWorld();
  const [x0, x1] = w.view.x;
  const [y0, y1] = w.view.y;
  const xs: number[] = [];
  for (let i = Math.ceil(x0 / step - 1e-9); i * step <= x1 + 1e-9; i++) xs.push(i);
  const ys: number[] = [];
  for (let i = Math.ceil(y0 / step - 1e-9); i * step <= y1 + 1e-9; i++) ys.push(i);
  const decimals = step * every >= 1 ? 0 : 1;
  return (
    <g aria-hidden>
      {xs.map((i) => {
        const px = w.x(i * step);
        const major = i % every === 0;
        if (px < 30 || px > w.width - 30) return null;
        return (
          <g key={`x${i}`}>
            <line x1={px} x2={px} y1={w.height} y2={w.height - (major ? 7 : 4)} stroke="var(--ink-3)" strokeWidth={1.5} strokeOpacity={0.7} />
            {major && (
              <text x={px} y={w.height - 11} textAnchor="middle" className="tabular text-2xs font-semibold" fill="var(--ink-3)">
                {num(i * step, decimals)}
              </text>
            )}
          </g>
        );
      })}
      {ys.map((i) => {
        const py = w.y(i * step);
        const major = i % every === 0;
        if (py < 16 || py > w.height - 24) return null;
        return (
          <g key={`y${i}`}>
            <line x1={0} x2={major ? 7 : 4} y1={py} y2={py} stroke="var(--ink-3)" strokeWidth={1.5} strokeOpacity={0.7} />
            {major && (
              <text x={11} y={py + 3.5} className="tabular text-2xs font-semibold" fill="var(--ink-3)">
                {num(i * step, decimals)}
              </text>
            )}
          </g>
        );
      })}
      <text x={w.width - 8} y={w.height - 11} textAnchor="end" className="text-xs font-semibold italic" fill="var(--ink-3)">
        x
      </text>
      <text x={11} y={13} className="text-xs font-semibold italic" fill="var(--ink-3)">
        y
      </text>
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/*  One move, drawn as the sum it is                                          */
/* -------------------------------------------------------------------------- */

const SIZE = 150;
/** A roll of 0.10 m is this long in the drawing. */
const REACH = 74;

const ray = (from: { x: number; y: number }, angle: number, length: number) => ({ x: from.x + Math.cos(angle) * length, y: from.y - Math.sin(angle) * length });

/** An arc about `at` from angle `a` to angle `b`, counter-clockwise when b > a. */
function arc(at: { x: number; y: number }, r: number, a: number, b: number): string {
  const p = ray(at, a, r);
  const q = ray(at, b, r);
  return `M${p.x.toFixed(2)} ${p.y.toFixed(2)}A${r} ${r} 0 ${Math.abs(b - a) > Math.PI ? 1 : 0} ${b > a ? 0 : 1} ${q.x.toFixed(2)} ${q.y.toFixed(2)}`;
}

/**
 * The move as a triangle: the forward distance along the old heading, split into its share across the room and
 * its share up, with the turn drawn at the far end. The rover is bigger than any one move, so on the mat the
 * triangle would hide under it; here it has a picture to itself.
 */
export function MoveDiagram({ move, shares = true, turn = true, className }: { move: Move; shares?: boolean; turn?: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  const k = REACH / 0.1;
  const theta = wrap(move.from.theta);
  // The move sits in the middle of the picture, whichever way it points.
  const O = { x: SIZE / 2 - (move.across * k) / 2, y: SIZE / 2 + 4 + (move.up * k) / 2 };
  const tip = { x: O.x + move.across * k, y: O.y - move.up * k };
  const corner = { x: tip.x, y: O.y };
  const length = Math.abs(move.d) * k;
  const moved = length > 2;
  const upward = move.up >= 0;
  const rightward = move.across >= 0;
  const acrossLong = Math.abs(move.across) * k >= 24;
  const upLong = Math.abs(move.up) * k >= 20;
  const turned = Math.abs(move.turn) > 0.004;
  // The arrow's head, drawn by hand so its size does not change with the stroke.
  const facing = move.d >= 0 ? theta : theta + Math.PI;
  const headA = ray(tip, facing + Math.PI - 0.5, 9);
  const headB = ray(tip, facing + Math.PI + 0.5, 9);
  const newHeading = theta + move.turn;
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className={cn("block", className)} role="img" aria-label="The move drawn as a triangle: forward along the heading, split into across and up, with the turn at its end.">
      <defs>
        <clipPath id={`move-${id}`}>
          <rect width={SIZE} height={SIZE} rx={12} />
        </clipPath>
      </defs>
      <rect width={SIZE} height={SIZE} rx={12} fill="var(--sunken)" />
      <g clipPath={`url(#move-${id})`}>
        {/* the room's x direction, which the heading is measured from */}
        <line x1={O.x} y1={O.y} x2={O.x + 34} y2={O.y} stroke="var(--ink-3)" strokeWidth={1.75} strokeLinecap="round" strokeDasharray="0.5 5" />
        {Math.abs(theta) > 0.14 && <path d={arc(O, 14, 0, theta)} fill="none" stroke="var(--accent)" strokeWidth={1.75} strokeLinecap="round" />}
        {moved && shares && (
          <>
            <path d={`M${O.x} ${O.y}L${corner.x} ${corner.y}L${tip.x} ${tip.y}Z`} fill="var(--accent)" fillOpacity={0.12} />
            <path d={`M${O.x} ${O.y}L${corner.x} ${corner.y}L${tip.x} ${tip.y}`} fill="none" stroke="var(--ink-2)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            {acrossLong && (
              <text x={(O.x + corner.x) / 2} y={O.y + (upward ? 15 : -7)} textAnchor="middle" fontSize={13} className="font-semibold" fill="var(--ink-2)">
                across
              </text>
            )}
            {upLong && (
              <text x={corner.x + (rightward ? 6 : -6)} y={(corner.y + tip.y) / 2 + 4.5} textAnchor={rightward ? "start" : "end"} fontSize={13} className="font-semibold" fill="var(--ink-2)">
                up
              </text>
            )}
          </>
        )}
        {moved && (
          <>
            <line x1={O.x} y1={O.y} x2={tip.x} y2={tip.y} stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" />
            <path d={`M${tip.x} ${tip.y}L${headA.x} ${headA.y}L${headB.x} ${headB.y}Z`} fill="var(--accent)" stroke="var(--accent)" strokeWidth={1.5} strokeLinejoin="round" />
          </>
        )}
        {turn && turned && (
          <>
            {/* where it was heading, and where it heads now */}
            <line {...line(tip, ray(tip, theta, 26))} stroke="var(--ink-3)" strokeWidth={1.75} strokeLinecap="round" strokeDasharray="0.5 5" />
            <line {...line(tip, ray(tip, newHeading, 26))} stroke="var(--orange)" strokeWidth={2.5} strokeLinecap="round" />
            <path d={arc(tip, 17, theta, newHeading)} fill="none" stroke="var(--orange)" strokeWidth={1.75} strokeLinecap="round" />
          </>
        )}
        <circle cx={O.x} cy={O.y} r={4} fill="var(--ink)" />
      </g>
    </svg>
  );
}

const line = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });

/** One line of the working: what it is, the sum, and what it comes to. */
export function WorkRow({ name, sum, value, swatch }: { name: string; sum?: ReactNode; value: ReactNode; swatch?: "accent" | "orange" | "ink" }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-3">
          {swatch && <span aria-hidden className={cn("size-2 rounded-full", swatch === "accent" ? "bg-accent" : swatch === "orange" ? "bg-orange" : "bg-ink-2")} />}
          {name}
        </span>
        <span className="tabular whitespace-nowrap text-sm font-bold text-ink">{value}</span>
      </div>
      {sum !== undefined && <div className="tabular text-xs font-medium leading-snug text-ink-3">{sum}</div>}
    </div>
  );
}

/** A pose written out: a name, then x, y and heading. A part that is being kept back shows as a question mark. */
export function PoseLine({ name, swatch, x, y, heading, className }: { name: string; swatch?: boolean; x: string | null; y: string | null; heading: string | null; className?: string }) {
  const parts: [string, string | null, string][] = [
    ["x", x, "m"],
    ["y", y, "m"],
    ["heading", heading, ""],
  ];
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-3">
        {swatch && <span aria-hidden className="size-2 rounded-full bg-accent" />}
        {name}
      </span>
      <span className="flex flex-wrap gap-x-4 gap-y-0.5">
        {parts.map(([part, value, unit]) => (
          <span key={part} className="tabular whitespace-nowrap text-base font-bold leading-tight text-ink">
            <span className="mr-1.5 text-sm font-semibold text-ink-2">{part}</span>
            {value ?? "?"}
            {value !== null && unit && <span className="ml-1 font-medium text-ink-3">{unit}</span>}
          </span>
        ))}
      </span>
    </div>
  );
}
