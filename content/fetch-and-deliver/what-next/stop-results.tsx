"use client";

import { Label, Line, RoverGlyph, World, useWorld } from "@/components/stage";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import { DEFAULT_ROVER } from "@/lib/sim";
import { StopMark } from "./corridor-art";
import { SPEEDS, type Try, planned } from "./stop-model";

const cm = (metres: number) => fmt(metres * 100, 1);
const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const ROWS = [
  { speed: 0.25, y: 0.052 },
  { speed: 0.5, y: -0.052 },
] as const;

/** All the tries so far: where the rover stopped, large, and the numbers beside lesson 4.5's sum. */
export function StopResults({ tries, example }: { tries: readonly Try[]; example: boolean }) {
  const slow = tries.filter((t) => t.speed < 0.4);
  const fast = tries.filter((t) => t.speed > 0.4);
  return (
    <div className="flex flex-col gap-4" data-stop-results>
      <CloseUp tries={tries} />
      <table className="tabular w-full text-left text-sm">
        <thead>
          <tr className="align-bottom text-xs font-semibold text-ink-3">
            <th className="pb-1.5 font-semibold">Speed</th>
            <th className="pb-1.5 text-right font-semibold">{example ? "They took" : "You took"}</th>
            <th className="pb-1.5 text-right font-semibold">Rover went</th>
            <th className="pb-1.5 w-[31%] pl-3 text-right font-semibold sm:w-auto">Speed × (time + 0.01 s)</th>
          </tr>
        </thead>
        <tbody>
          {SPEEDS.map((speed, i) => {
            const t = tries[i];
            return (
              <tr key={i} className={cn("border-t border-line", t ? "text-ink" : "text-ink-4")}>
                <td className="py-1.5">
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <svg viewBox="-8 -8 16 16" className="size-4 shrink-0" aria-hidden>
                      <StopMark x={0} y={0} r={4.2} speed={speed} />
                    </svg>
                    {`${speed}\u00a0m/s`}
                  </span>
                </td>
                <td className="py-1.5 text-right font-bold">{t ? `${fmt(t.reaction, 2)}\u00a0s` : "–"}</td>
                <td className="py-1.5 text-right font-bold">{t ? `${cm(t.distance)}\u00a0cm` : "–"}</td>
                <td className="py-1.5 text-right">{t ? `${cm(planned(t))}\u00a0cm` : "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {slow.length > 0 && fast.length === 3 && (
        <p className="text-[0.9375rem] leading-snug text-ink-2">
          {`On average ${example ? "they" : "you"} took ${fmt(mean(tries.map((t) => t.reaction)), 2)}\u00a0s. The rover went ${cm(mean(slow.map((t) => t.distance)))}\u00a0cm at 0.25\u00a0m/s and ${cm(mean(fast.map((t) => t.distance)))}\u00a0cm at 0.5\u00a0m/s. Its own rule from lesson 4.5 needs 4\u00a0cm and 8\u00a0cm.`}
        </p>
      )}
    </div>
  );
}

/** The floor in front of the rover, close up, from the line where its front was when the person stepped out. */
function CloseUp({ tries }: { tries: readonly Try[] }) {
  const end = Math.max(0.24, ...tries.map((t) => t.distance + 0.04));
  const view = { x: [-0.2, end] as [number, number], y: [-0.105, 0.115] as [number, number] };
  const aspect = (end + 0.2) / 0.22;
  return (
    <div className="relative w-full overflow-hidden rounded-lg bg-[color-mix(in_oklab,var(--cyan)_26%,var(--mat))] [--sunken:color-mix(in_oklab,var(--cyan)_26%,var(--mat))]" style={{ aspectRatio: Math.min(aspect, 2.4) }}>
      <World
        view={view}
        padding={0}
        grid={false}
        scaleBar={false}
        label={`The floor in front of the rover, close up. From where it was when the person stepped out, it stopped after ${tries.map((t) => `${cm(t.distance)} centimetres at ${fmt(t.speed, 2)} metres a second`).join(", ")}.`}
      >
        <Ruler to={end} />
        <Line a={{ x: 0, y: -0.2 }} b={{ x: 0, y: 0.2 }} tone="yellow" width={5} />
        <RoverGlyph pose={{ x: -DEFAULT_ROVER.bodyRadius, y: 0, theta: 0 }} />
        {ROWS.map(({ speed, y }) => (
          <Row key={speed} y={y} tries={tries.filter((t) => t.speed === speed)} />
        ))}
      </World>
    </div>
  );
}

/** Tape on the floor, a mark every 5 cm. */
function Ruler({ to }: { to: number }) {
  const w = useWorld();
  const marks = Array.from({ length: Math.floor((to - 0.012) / 0.05) }, (_, i) => (i + 1) * 0.05);
  return (
    <g>
      {marks.map((x, i) => (
        <g key={x}>
          <line x1={w.x(x)} x2={w.x(x)} y1={w.y(0.2)} y2={w.y(-0.2)} stroke="var(--mat)" strokeWidth={2} opacity={0.75} />
          {(i % 2 === 1 || to < 0.4) && (
            <Label at={{ x, y: 0 }} tone="ink-2" dy={4}>
              {i === 0 ? "5 cm" : `${(i + 1) * 5}`}
            </Label>
          )}
        </g>
      ))}
    </g>
  );
}

function Row({ y, tries }: { y: number; tries: readonly Try[] }) {
  const w = useWorld();
  if (tries.length === 0) return null;
  return (
    <g>
      <line x1={w.x(0)} x2={w.x(Math.max(...tries.map((t) => t.distance)))} y1={w.y(y)} y2={w.y(y)} stroke="var(--accent)" strokeWidth={3} strokeLinecap="round" opacity={0.45} />
      {tries.map((t, i) => (
        <StopMark key={i} x={w.x(t.distance)} y={w.y(y)} r={6.5} speed={t.speed} />
      ))}
    </g>
  );
}
