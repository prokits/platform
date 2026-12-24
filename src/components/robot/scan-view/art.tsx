"use client";

import { type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useWorld } from "@/components/stage";
import { cn } from "@/lib/cn";
import type { Vec2 } from "@/lib/math/vec";
import { type Beam, direction, shown } from "./model";

/**
 * The drawings for the scan view: the rays in the room, the same readings as a row of bars, and as the list a
 * program gets. A reading is cyan everywhere; the one the learner picked is drawn heavier in all three at once.
 */

const SCAN = "var(--cyan)";
const FOUND = "var(--green)";

/** The rays from the rover's centre to where each reading puts a thing. */
export function Rays({ from, beams, picked, found }: { from: Vec2; beams: Beam[]; picked: number | null; found: boolean }) {
  const w = useWorld();
  const o = w.p(from);
  const chosen = picked === null ? null : beams[picked];
  let label: ReactNode = null;
  if (chosen) {
    const e = w.p(chosen.end);
    // The words sit just beyond the end of the ray, on whichever side of it has room.
    const right = e.x < w.width - 96;
    const below = e.y < 22;
    label = (
      <text
        x={e.x + (right ? 9 : -9)}
        y={e.y + (below ? 14 : -9)}
        textAnchor={right ? "start" : "end"}
        fill="var(--ink)"
        stroke="var(--mat)"
        strokeWidth={4}
        strokeLinejoin="round"
        paintOrder="stroke"
        className="tabular pointer-events-none text-xs font-bold"
      >
        scan[{chosen.index}] {shown(chosen.distance)} m
      </text>
    );
  }
  return (
    <g>
      {beams.map((b) => {
        const e = w.p(b.end);
        return (
          <g key={b.index} opacity={b.index === picked ? 0 : 1}>
            <line x1={o.x} y1={o.y} x2={e.x} y2={e.y} stroke={SCAN} strokeWidth={1.5} strokeLinecap="round" opacity={b.hit ? 0.3 : 0.13} />
            {b.hit ? <circle cx={e.x} cy={e.y} r={3} fill={SCAN} /> : <circle cx={e.x} cy={e.y} r={2.5} fill="var(--mat)" stroke={SCAN} strokeWidth={1.25} opacity={0.55} />}
          </g>
        );
      })}
      {chosen && (
        <g>
          <line x1={o.x} y1={o.y} x2={w.x(chosen.end.x)} y2={w.y(chosen.end.y)} stroke={found ? FOUND : SCAN} strokeWidth={3} strokeLinecap="round" />
          <circle cx={w.x(chosen.end.x)} cy={w.y(chosen.end.y)} r={5.5} fill={chosen.hit ? (found ? FOUND : SCAN) : "var(--mat)"} stroke={chosen.hit ? "var(--mat)" : found ? FOUND : SCAN} strokeWidth={2} />
          {label}
        </g>
      )}
    </g>
  );
}

/**
 * The readings as a row of bars, one for each beam in the order of the list: distance against the way the beam
 * points. Press or drag along it to pick a reading. Fills its parent, which must be positioned.
 */
export function Ring({ beams, reach, picked, found, onPick }: { beams: Beam[]; reach: number; picked: number | null; found: boolean; onPick: (index: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const pressed = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  let content: ReactNode = null;
  if (size && size.width > 0 && size.height > 0) {
    const left = 44;
    const right = size.width - 12;
    const top = 12;
    const bottom = size.height - 34;
    const n = beams.length;
    const slot = (right - left) / n;
    const sy = (d: number) => bottom - (d / reach) * (bottom - top);
    const at = (event: ReactPointerEvent<SVGSVGElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      const i = Math.floor((event.clientX - box.left - left) / slot);
      if (i >= 0 && i < n) onPick(i);
    };
    const quarter = n / 4;
    const names = ["ahead", "left", "behind", "right"];
    content = (
      <svg
        width={size.width}
        height={size.height}
        className="absolute inset-0 block cursor-pointer touch-pan-y select-none"
        aria-hidden
        onPointerDown={(event) => {
          pressed.current = true;
          at(event);
        }}
        onPointerMove={(event) => {
          if (pressed.current && event.pointerType === "mouse") at(event);
        }}
        onPointerUp={() => (pressed.current = false)}
        onPointerLeave={() => (pressed.current = false)}
      >
        {[0, reach / 2, reach].map((d) => (
          <g key={d}>
            <line x1={left} x2={right} y1={Math.round(sy(d)) + 0.5} y2={Math.round(sy(d)) + 0.5} stroke="var(--grid)" />
            <text x={left - 8} y={sy(d)} textAnchor="end" dominantBaseline="middle" className="tabular fill-ink-3 text-2xs font-medium">
              {d.toFixed(1)}
            </text>
          </g>
        ))}
        <text transform={`translate(12 ${(top + bottom) / 2}) rotate(-90)`} textAnchor="middle" className="fill-ink-3 text-xs font-medium">
          Reading (m)
        </text>
        {beams.map((b) => {
          const x = left + b.index * slot;
          const wide = Math.max(2, slot - (slot > 6 ? 2 : 1));
          const y = sy(b.distance);
          const chosen = b.index === picked;
          const colour = chosen && found ? FOUND : SCAN;
          return b.hit ? (
            <rect key={b.index} x={x + (slot - wide) / 2} y={y} width={wide} height={Math.max(1, bottom - y)} fill={colour} opacity={chosen || picked === null ? 1 : 0.45} rx={Math.min(2, wide / 2)} />
          ) : (
            // Nothing in reach: an empty bar the full height, so a miss does not pass for a far wall.
            <rect key={b.index} x={x + (slot - wide) / 2 + 0.5} y={y + 0.5} width={Math.max(1, wide - 1)} height={Math.max(1, bottom - y - 0.5)} fill="none" stroke={colour} strokeWidth={chosen ? 2 : 1} opacity={chosen ? 1 : 0.5} rx={Math.min(2, wide / 2)} />
          );
        })}
        <line x1={left} x2={right} y1={bottom + 0.5} y2={bottom + 0.5} stroke="var(--ink-3)" />
        {names.map((name, k) => {
          const x = left + (k * quarter + 0.5) * slot;
          return (
            <g key={name}>
              <line x1={x} x2={x} y1={bottom} y2={bottom + 5} stroke="var(--ink-3)" />
              <text x={x} y={bottom + 17} textAnchor={k === 0 ? "start" : "middle"} className="fill-ink-3 text-2xs font-semibold">
                {/* On a phone there is room for the word or the number, and the word says more. */}
                {size.width < 480 ? name : `${k * 90}° ${name}`}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }
  return (
    <div ref={ref} className="absolute inset-0">
      {content}
    </div>
  );
}

/**
 * The list a program gets from robot.scan(), one cell for each reading with its index over it. One tab stop:
 * the arrow keys move along the list, and the reading under them is picked in the picture too.
 */
export function ReadingList({ beams, picked, found, onPick, disabled }: { beams: Beam[]; picked: number | null; found: boolean; onPick: (index: number) => void; disabled?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const n = beams.length;
    const here = picked ?? 0;
    const next = event.key === "ArrowRight" || event.key === "ArrowDown" ? (here + 1) % n : event.key === "ArrowLeft" || event.key === "ArrowUp" ? (here - 1 + n) % n : event.key === "Home" ? 0 : event.key === "End" ? n - 1 : null;
    if (next === null) return;
    event.preventDefault();
    onPick(next);
    root.current?.querySelector<HTMLButtonElement>(`[data-reading="${next}"]`)?.focus();
  };
  return (
    <div ref={root} role="group" aria-label="The readings, as the list robot.scan() returns. Use the arrow keys to move along it." onKeyDown={move} className="grid grid-cols-6 gap-1 sm:grid-cols-9">
      {beams.map((b) => {
        const chosen = b.index === picked;
        return (
          <button
            key={b.index}
            type="button"
            data-reading={b.index}
            disabled={disabled}
            tabIndex={b.index === (picked ?? 0) ? 0 : -1}
            aria-pressed={chosen}
            onClick={() => onPick(b.index)}
            className={cn(
              "flex min-h-11 flex-col items-center justify-center rounded-md border-2 px-0.5 py-1 leading-tight transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none",
              chosen ? (found ? "border-green bg-green-soft" : "border-cyan bg-cyan-soft") : "border-transparent bg-sunken hover:border-line-strong",
            )}
          >
            {/* The name is read from the content, so the two numbers on the key are part of it and
                "click 0.60" works by voice. The words between them are for a screen reader only. */}
            <span className="sr-only">scan[</span>
            <span className="text-2xs font-semibold text-ink-3">{b.index}</span>
            <span className="sr-only">]: </span>
            <span className={cn("tabular font-mono text-[0.8125rem] font-semibold", b.hit ? "text-ink" : "text-ink-3")}>{shown(b.distance)}</span>
            <span className="sr-only">
              {` metres${b.hit ? "" : ", nothing in reach"}, ${Math.round(b.angle)} degrees, ${direction(b.angle)}`}
            </span>
          </button>
        );
      })}
    </div>
  );
}
