import type { ReactNode } from "react";
import { Stage } from "@/components/stage";

/** Step 1: what goes into a vision-language-action model and what comes out. The camera's picture and the arm's are the same worktop. */
export function WordsToMotion() {
  return (
    <Stage title="Picture and words in, motion out" aspect="auto">
      <div className="grid items-center gap-x-3 gap-y-2 px-4 py-4 sm:grid-cols-[1fr_auto_9rem_auto_1.35fr] sm:px-5 sm:py-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
          <Part name="A camera image">
            <svg viewBox="60 46 176 104" className="block w-full rounded-md border-2 border-line-strong bg-surface" role="img" aria-label="A worktop seen by the camera: a red cup on the left and a sink with a tap on the right.">
              <Worktop />
              <Cup x={92} bottom={112} />
              <g fill="none" stroke="var(--ink-3)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                <path d="M68 64V54h10M218 54h10v10M228 132v10h-10M78 142H68v-10" />
              </g>
            </svg>
          </Part>
          <Part name="An instruction">
            <p className="relative rounded-lg border-2 border-line-strong bg-surface px-3 py-2.5 text-[0.9375rem] font-bold leading-snug text-ink">Put the cup in the sink.</p>
          </Part>
        </div>
        <Way />
        <div className="rounded-lg bg-accent px-3 py-4 text-center text-[0.9375rem] font-bold leading-snug text-on-accent">One network, about 7 billion knobs</div>
        <Way />
        <Part name="The arm’s motions">
          <svg viewBox="0 0 240 166" className="block w-full" role="img" aria-label="A blue robot arm lifts the red cup off the worktop and carries it over to the sink. A dashed orange line shows the cup's way.">
            <Worktop />
            <Cup x={92} bottom={112} ghost />
            <path d="M92 84C96 34 172 22 180 96" fill="none" stroke="var(--orange)" strokeWidth={3} strokeLinecap="round" strokeDasharray="1 7" />
            <path d="M171 91l9 10l7 -11.5" fill="none" stroke="var(--orange)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            <Cup x={131} bottom={73} />
            <Arm />
          </svg>
        </Part>
      </div>
    </Stage>
  );
}

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-semibold text-ink-2">{name}</span>
      {children}
    </div>
  );
}

/** An arrow to the next part: to the right, or down on a phone. */
function Way() {
  return (
    <svg viewBox="0 0 24 24" className="mx-auto size-6 rotate-90 sm:rotate-0" fill="none" stroke="var(--ink-3)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 12h15M13 6l6 6l-6 6" />
    </svg>
  );
}

/** The worktop from the side, with the sink let into it and a tap behind. Its top is at 112. */
function Worktop() {
  return (
    <g>
      <path d="M222 112V82a10 10 0 0 0 -20 0V90" fill="none" stroke="var(--wall)" strokeWidth={6} strokeLinecap="round" />
      <rect x={6} y={112} width={228} height={44} rx={5} fill="var(--crate-edge)" />
      <rect x={6} y={112} width={228} height={36} rx={5} fill="var(--crate)" />
      <path d="M154 112h62v20a8 8 0 0 1 -8 8h-46a8 8 0 0 1 -8 -8z" fill="var(--mat)" stroke="var(--wall)" strokeWidth={4} strokeLinejoin="round" />
      <path d="M158 126h54v6a6 6 0 0 1 -6 6h-42a6 6 0 0 1 -6 -6z" fill="var(--cyan)" opacity={0.35} />
    </g>
  );
}

/** A cup with its handle on the right, standing on `bottom`. */
function Cup({ x, bottom, ghost }: { x: number; bottom: number; ghost?: boolean }) {
  return (
    <g transform={`translate(${x} ${bottom})`} opacity={ghost ? 0.28 : 1}>
      <path d="M10 -18h4a5 5 0 0 1 0 10h-5" fill="none" stroke="var(--red-edge)" strokeWidth={3.5} />
      <path d="M-11 -24h22l-2 21a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3z" fill="var(--red-edge)" />
      <path d="M-11 -24h22l-1.7 17a3 3 0 0 1 -3 3h-12.6a3 3 0 0 1 -3 -3z" fill="var(--red)" />
    </g>
  );
}

/** The arm: a foot on the worktop, two links and a gripper that holds the cup at (131, 73). */
function Arm() {
  const links = "M36 88L74 26L131 30";
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 112v-9a7 7 0 0 1 7 -7h18a7 7 0 0 1 7 7v9z" fill="var(--wall)" />
      <path d={links} transform="translate(0 3.5)" fill="none" stroke="var(--accent-edge)" strokeWidth={15} />
      <path d={links} fill="none" stroke="var(--accent)" strokeWidth={14} />
      <path d="M131 32v9M118 60v-13a6 6 0 0 1 6 -6h14a6 6 0 0 1 6 6v13" fill="none" stroke="var(--wall)" strokeWidth={5} />
      {[
        [36, 88],
        [74, 26],
        [131, 30],
      ].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r={9} fill="var(--visor)" />
          <circle cx={x} cy={y} r={3.5} fill="var(--eye)" />
        </g>
      ))}
    </g>
  );
}
