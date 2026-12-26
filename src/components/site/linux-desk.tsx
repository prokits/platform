"use client";

import { useEffect, useState } from "react";
import { Stage, useReducedMotion } from "@/components/stage";
import { cn } from "@/lib/cn";
import { ANSWERS } from "./linux-answers";

/**
 * The Linux course's picture on the landing page: a small computer with a penguin at the keyboard. Press a command
 * and the penguin types it. The answers are recordings from a real machine (linux-answers.ts), so the page does not
 * have to start one.
 */

const KEY_MS = 55;
const THINK_MS = 260;

const mixed = (tone: string, share: number, into = "mat") => `color-mix(in oklab, var(--${tone}) ${share}%, var(--${into}))`;

export function LinuxDesk() {
  const still = useReducedMotion();
  // The page arrives with one answer already on the screen, so there is something to read before anything is pressed.
  const [run, setRun] = useState({ which: 0, turn: 0 });
  const { command, output, note } = ANSWERS[run.which];
  const end = command.length + 1;
  const [typed, setTyped] = useState(end);

  useEffect(() => {
    if (typed >= end) return;
    const timer = setTimeout(() => setTyped(typed + 1), typed === command.length ? THINK_MS : KEY_MS);
    return () => clearTimeout(timer);
  }, [typed, end, command]);

  const press = (which: number) => {
    setRun((was) => ({ which, turn: was.turn + 1 }));
    setTyped(still ? ANSWERS[which].command.length + 1 : 0);
  };

  const answered = typed >= end;
  const lines = [`$ ${command.slice(0, typed)}`, ...(answered ? [...output, "$ "] : [])];
  const label = `A penguin stands at a small computer. The screen shows the command ${command} and its answer.`;

  return (
    <Stage
      aspect={16 / 10}
      aspectMobile={46 / 44}
      title="A Linux computer, ready for a command"
      controlColumns={1}
      controls={
        <div>
          <div className="flex flex-wrap items-center gap-2.5" role="group" aria-label="Commands to run">
            {ANSWERS.map((answer, i) => (
              <button
                key={answer.command}
                type="button"
                onClick={() => press(i)}
                aria-pressed={i === run.which}
                className={cn(
                  "pressable h-9 rounded-md border-2 px-3 font-mono text-[0.875rem] font-medium",
                  i === run.which ? "border-accent bg-accent-soft text-accent [--edge:var(--accent)]" : "border-line-strong bg-raised text-ink hover:bg-sunken",
                )}
              >
                {answer.command}
              </button>
            ))}
          </div>
          <p className="mt-3.5 min-h-[2.75rem] text-[0.9375rem] leading-snug text-ink-2 text-pretty" aria-live="polite">
            {answered && note}
          </p>
        </div>
      }
    >
      <svg viewBox="0 0 460 440" className="absolute inset-0 size-full sm:hidden" role="img" aria-label={label}>
        <Scene tall lines={lines} typing={!answered} tick={typed} />
      </svg>
      <svg viewBox="0 0 640 400" className="absolute inset-0 hidden size-full sm:block" role="img" aria-label={label}>
        <Scene lines={lines} typing={!answered} tick={typed} />
      </svg>
      {answered && <pre className="sr-only">{output.join("\n")}</pre>}
    </Stage>
  );
}

/** On a phone the penguin stands in front of the desk, so that the screen can be as wide as the picture. */
function Scene({ tall = false, lines, typing, tick }: { tall?: boolean; lines: string[]; typing: boolean; tick: number }) {
  const width = tall ? 460 : 640;
  const height = tall ? 440 : 400;
  const desk = tall ? 322 : 316;
  const front = tall ? 408 : 374;
  return (
    <g>
      <rect width={width} height={height} fill={mixed("cyan", 24)} />
      <rect y={desk - 12} width={width} height={12} fill={mixed("cyan", 38)} />

      {/* the desk: its top, and the near edge below it */}
      <rect y={desk} width={width} height={height - desk} fill={mixed("violet", 44)} />
      <rect y={front} width={width} height={height - front} fill={mixed("violet", 68)} />

      <Computer desk={desk} lines={lines} />
      <Keyboard y={desk + (tall ? 34 : 22)} tick={typing ? tick : -1} />
      <Mug x={tall ? 40 : 448} y={desk + (tall ? 74 : 44)} />
      <g transform={tall ? "translate(388 428) scale(0.82)" : "translate(548 352)"}>
        <Penguin typing={typing} tick={tick} />
      </g>
    </g>
  );
}

function Computer({ desk, lines }: { desk: number; lines: string[] }) {
  return (
    <g>
      <rect x={150} y={desk + 6} width={196} height={14} rx={7} fill="var(--scene-shadow)" />
      {/* foot */}
      <rect x={150} y={desk - 4} width={184} height={16} rx={6} fill="var(--crate-edge)" />
      <rect x={150} y={desk - 6} width={184} height={11} rx={5} fill="var(--crate)" />
      <rect x={206} y={desk - 24} width={72} height={20} fill="var(--crate-edge)" />
      {/* the case, with the light on its top */}
      <rect x={30} y={20} width={424} height={desk - 38} rx={22} fill="var(--crate-edge)" />
      <rect x={30} y={20} width={424} height={desk - 45} rx={22} fill="var(--crate-tape)" />
      <path d="M52 20H432A22 22 0 0 1 453 36H31A22 22 0 0 1 52 20Z" fill="var(--eye)" opacity={0.55} />
      <rect x={52} y={44} width={380} height={desk - 94} rx={14} fill="var(--panel-line)" />
      <rect x={58} y={50} width={368} height={desk - 106} rx={9} fill="var(--panel)" />
      <circle cx={426} cy={desk - 38} r={4.5} fill="var(--green)" />
      <text fontSize={17} className="font-mono" fill="var(--panel-ink)" style={{ whiteSpace: "pre" }}>
        {lines.map((line, i) => (
          <tspan key={i} x={76} y={78 + i * 23} fill={line.startsWith("$ ") ? "var(--panel-cyan)" : undefined}>
            {line}
          </tspan>
        ))}
      </text>
      <rect x={76 + lines[lines.length - 1].length * 10.2} y={64 + (lines.length - 1) * 23} width={9.5} height={18} rx={1.5} fill="var(--panel-cyan)" />
    </g>
  );
}

function Keyboard({ y, tick }: { y: number; tick: number }) {
  return (
    <g>
      <path d={`M112 ${y}H372L384 ${y + 26}H100Z`} transform="translate(0 9)" fill="var(--scene-shadow)" />
      <path d={`M112 ${y}H372L384 ${y + 26}V${y + 31}H100V${y + 26}Z`} fill="var(--crate-edge)" />
      <path d={`M112 ${y}H372L384 ${y + 26}H100Z`} fill="var(--crate-tape)" />
      {[0, 1, 2].map((row) =>
        Array.from({ length: 12 }, (_, i) => {
          const down = tick >= 0 && (tick * 5 + 2) % 36 === row * 12 + i;
          const spread = 1 + row * 0.035;
          return (
            <rect
              key={`${row} ${i}`}
              x={242 + (i - 6) * 20 * spread + 2}
              y={y + 4 + row * 7.2 + (down ? 1.2 : 0)}
              width={15.5 * spread}
              height={5}
              rx={1.6}
              fill={down ? "var(--accent)" : "var(--crate)"}
            />
          );
        }),
      )}
    </g>
  );
}

function Mug({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={5} cy={3} rx={20} ry={6} fill="var(--scene-shadow)" />
      <path d="M14 -24H22A8 8 0 0 1 22 -8H14" fill="none" stroke="var(--red-edge)" strokeWidth={5} />
      <path d="M-15 -31V-4A15 5 0 0 0 15 -4V-31Z" fill="var(--red)" />
      <ellipse cy={-31} rx={15} ry={5} fill="var(--red-edge)" />
      <ellipse cy={-30} rx={11.5} ry={3.2} fill="var(--wall-edge)" />
    </g>
  );
}

const BODY = "M0 -168C40 -168 50 -128 53 -88C60 -44 48 -6 0 -6C-48 -6 -60 -44 -53 -88C-50 -128 -40 -168 0 -168Z";

/** Stands on 0, 0 and looks left, at the screen. */
function Penguin({ typing, tick }: { typing: boolean; tick: number }) {
  const tap = typing && tick % 2 === 0;
  return (
    <g>
      <ellipse cx={6} cy={3} rx={58} ry={9} fill="var(--scene-shadow)" />
      {[-24, 22].map((x) => (
        <g key={x} transform={`translate(${x} -5)`}>
          <ellipse cy={3} rx={22} ry={8} fill="var(--crate-edge)" />
          <ellipse rx={22} ry={7.5} fill="var(--orange)" />
        </g>
      ))}
      {/* the far flipper hangs, the near one types */}
      <path d="M44 -108C66 -92 72 -62 62 -42C52 -52 46 -70 42 -86Z" fill="var(--wall-edge)" />
      <path d={BODY} transform="translate(0 4)" fill="var(--wall-edge)" />
      <path d={BODY} fill="var(--wall)" />
      <ellipse cx={-7} cy={-54} rx={37} ry={43} fill="var(--eye)" />
      <ellipse cx={-24} cy={-126} rx={17} ry={20} fill="var(--eye)" />
      <ellipse cx={8} cy={-126} rx={17} ry={20} fill="var(--eye)" />
      <circle cx={-29} cy={-126} r={5.5} fill="var(--visor)" />
      <circle cx={2} cy={-126} r={5.5} fill="var(--visor)" />
      {/* the beak, a cone that points down to the left */}
      <path d="M-24 -112Q-13 -101 -2 -110L-18 -92Q-22 -90 -23 -95Z" fill="var(--crate-edge)" />
      <path d="M-26 -113Q-12 -123 1 -112Q-6 -103 -19 -97Q-24 -96 -26 -113Z" fill="var(--crate)" />
      <g style={{ transform: `rotate(${typing ? (tap ? 58 : 46) : 14}deg)`, transformOrigin: "-44px -100px", transition: "transform 90ms var(--ease-out)" }}>
        <path d="M-38 -108C-58 -92 -68 -62 -60 -38C-48 -48 -40 -68 -36 -86Z" fill="var(--wall-edge)" />
      </g>
    </g>
  );
}
