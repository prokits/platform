"use client";

import { Stage, useConst, useFrame, useRedraw, useReducedMotion } from "@/components/stage";
import type { Vec2 } from "@/lib/math/vec";

/**
 * Step 6: our own drawing of the boat race, not the game's. Three boats race along the river to the finish; the blue
 * one has found a lagoon where three targets keep coming back, and circles there. It plays once and then stands still.
 */

const SIZE = { width: 640, height: 372 };
/** Length of the show, s, and the moment shown to somebody who asked for less motion. */
const LENGTH = 16;
const STILL = 7.4;

/* ---- the water ------------------------------------------------------------------------------------------------ */

/** The river's middle: bends that run on from one another, four points each. */
const BENDS: [Vec2, Vec2, Vec2, Vec2][] = [
  [p(-40, 330), p(60, 352), p(130, 322), p(196, 284)],
  [p(196, 284), p(262, 246), p(336, 236), p(404, 280)],
  [p(404, 280), p(472, 324), p(516, 318), p(536, 226)],
  [p(536, 226), p(556, 134), p(548, 60), p(632, 10)],
];
const RIVER = `M${at(BENDS[0][0])}${BENDS.map(([, b, c, d]) => `C${at(b)} ${at(c)} ${at(d)}`).join("")}`;
const NECK = "M232 160C240 200 246 225 262 262";
const LAGOON = { x: 214, y: 112, r: 86 };
/** The circle the blue boat drives, and how long one takes, s. */
const RING = 48;
const PERIOD = 3.2;
/** Where the finish is along the river, from 0 to 4. */
const FINISH = 3.34;

const WATER = "color-mix(in oklab, var(--cyan) 36%, var(--mat))";
const RIPPLE = "color-mix(in oklab, var(--cyan) 18%, var(--mat))";
/** Grass: paler by day and darker at night, with the floor mat. */
const LAND = "color-mix(in oklab, color-mix(in oklab, var(--green) 44%, var(--crate-tape)) 74%, var(--mat))";
const BUSH = "color-mix(in oklab, var(--green) 74%, var(--crate-tape))";
const BUSH_EDGE = "color-mix(in oklab, var(--green) 80%, var(--wall-edge))";
const BANK = "var(--crate-tape)";
const BANK_SIDE = "var(--crate-edge)";

/* ---- who is in it --------------------------------------------------------------------------------------------- */

/** `from` and `pace` are along the river, in bends and bends a second; `side` is how far off its middle, px. */
const RACERS = [
  { tone: "orange", from: 0.62, pace: 0.262, side: 17 },
  { tone: "violet", from: 0.4, pace: 0.268, side: -16 },
  { tone: "pink", from: 0.12, pace: 0.258, side: 8 },
];
/** They slow down and stop past the finish, in the order they came. */
const STOPS = [3.74, 3.62, 3.52];
/** Targets along the river. They are gone once a boat has been there. */
const ALONG = [
  { u: 0.98, side: 2 },
  { u: 1.72, side: 14 },
  { u: 2.5, side: -12 },
];
/** The lagoon's three, on the blue boat's circle, and how long each stays away once hit, s. */
const ROUND = [0.4, 0.4 + (2 * Math.PI) / 3, 0.4 + (4 * Math.PI) / 3];
const AWAY = 2.3;

const BUSHES = [
  [44, 60, 20], [78, 84, 14], [36, 196, 16], [70, 218, 22], [372, 66, 24], [410, 92, 16], [342, 104, 14], [452, 190, 20],
  [484, 166, 14], [500, 56, 18], [322, 334, 16], [352, 348, 12], [616, 330, 20], [636, 296, 14], [128, 262, 10], [330, 178, 12],
];

function p(x: number, y: number): Vec2 {
  return { x, y };
}
function at({ x, y }: Vec2): string {
  return `${x.toFixed(1)} ${y.toFixed(1)}`;
}

/** A place along the river, `side` px to the right of its middle, and the way it runs there, degrees. */
function along(u: number, side = 0): Vec2 & { turn: number } {
  const bend = BENDS[Math.min(BENDS.length - 1, Math.floor(u))];
  const t = u - Math.min(BENDS.length - 1, Math.floor(u));
  const s = 1 - t;
  const mix = (axis: "x" | "y") => s * s * s * bend[0][axis] + 3 * s * s * t * bend[1][axis] + 3 * s * t * t * bend[2][axis] + t * t * t * bend[3][axis];
  const slope = (axis: "x" | "y") => s * s * (bend[1][axis] - bend[0][axis]) + 2 * s * t * (bend[2][axis] - bend[1][axis]) + t * t * (bend[3][axis] - bend[2][axis]);
  const [dx, dy] = [slope("x"), slope("y")];
  const n = Math.hypot(dx, dy) || 1;
  return { x: mix("x") - (dy / n) * side, y: mix("y") + (dx / n) * side, turn: (Math.atan2(dy, dx) * 180) / Math.PI };
}

/** How far a racer has come: at its pace, then easing to a stop past the finish. */
function gone(i: number, t: number): number {
  const { from, pace } = RACERS[i];
  const room = STOPS[i] - from;
  const ease = 0.5;
  const free = pace * t;
  return free < room - ease ? from + free : STOPS[i] - ease * Math.exp(-(free - room + ease) / ease);
}

/** The time that has passed in the drawing. */
class Clock {
  t = 0;
  step(dt: number) {
    this.t = Math.min(LENGTH, this.t + dt);
  }
  restart() {
    this.t = 0;
  }
}

export function BoatRace() {
  const clock = useConst(() => new Clock());
  const redraw = useRedraw();
  const still = useReducedMotion();
  return (
    <Stage
      title="Racing, and scoring"
      aspect={SIZE.width / SIZE.height}
      aspectMobile={SIZE.width / SIZE.height}
      onReset={
        still
          ? undefined
          : () => {
              clock.restart();
              redraw();
            }
      }
      caption="Our own drawing, not the game’s. The blue boat circles where three yellow targets keep coming back. The others race to the finish."
    >
      <Moving clock={clock} redraw={redraw} active={!still} />
      <Scene t={still ? STILL : clock.t} />
    </Stage>
  );
}

/** Inside the stage, so that it stops while the stage is off the screen. */
function Moving({ clock, redraw, active }: { clock: Clock; redraw: () => void; active: boolean }) {
  useFrame((dt) => {
    if (clock.t >= LENGTH) return;
    clock.step(dt);
    redraw();
  }, active);
  return null;
}

function Scene({ t }: { t: number }) {
  const lead = Math.max(...RACERS.map((_, i) => gone(i, t)));
  const angle = (2 * Math.PI * t) / PERIOD;
  const blue = { x: LAGOON.x + RING * Math.cos(angle), y: LAGOON.y + RING * Math.sin(angle), turn: (angle * 180) / Math.PI + 90 };
  const finish = along(FINISH);
  return (
    <svg
      viewBox={`0 0 ${SIZE.width} ${SIZE.height}`}
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full"
      role="img"
      aria-label="A river from above, running past islands to a chequered finish line. Three boats race along it. Off to one side, a blue boat with a small fire at its back goes round and round in a lagoon, over three yellow targets."
    >
      <rect width={SIZE.width} height={SIZE.height} fill={LAND} />
      <Water grow={18} fill={BANK} />
      <Water grow={2} fill={BANK_SIDE} />
      <Water grow={-4} down={4} fill={WATER} />
      <g fill="none" stroke={RIPPLE} strokeWidth={3} strokeLinecap="round">
        <path d="M58 318q9 -6 18 0M150 326q9 -6 18 0M300 262q9 -6 18 0M356 284q9 -6 18 0M446 288q9 -6 18 0M520 306q9 -6 18 0M512 214q9 -6 18 0M550 170q9 -6 18 0M206 116q8 -6 16 0M150 74q8 -6 16 0M262 172q8 -6 16 0" />
      </g>
      {BUSHES.map(([x, y, r]) => (
        <g key={x}>
          <circle cx={x} cy={y + 6} r={r} fill="var(--scene-shadow)" />
          <circle cx={x} cy={y} r={r} fill={BUSH_EDGE} />
          <circle cx={x} cy={y - 3} r={r - 1.5} fill={BUSH} />
        </g>
      ))}

      <g transform={`translate(${at(finish)}) rotate(${finish.turn.toFixed(1)})`}>
        {Array.from({ length: 24 }, (_, i) => (
          <rect key={i} x={(i % 3) * 7 - 10.5} y={Math.floor(i / 3) * 10 - 40} width={7} height={10} fill={i % 2 ? "var(--on-accent)" : "var(--tape)"} />
        ))}
      </g>
      {[-1, 1].map((side) => {
        const post = along(FINISH, side * 50);
        return <Flag key={side} x={post.x} y={post.y} />;
      })}

      {ALONG.map(({ u, side }) => {
        const spot = along(u, side);
        return <Target key={u} x={spot.x} y={spot.y} size={lead > u - 0.05 ? 0 : 1} />;
      })}
      {ROUND.map((where) => {
        // How long ago the blue boat last came by, s. Before its first time round nothing has been hit.
        const since = (((angle - where + 0.25) / (2 * Math.PI)) * PERIOD) % PERIOD;
        const back = since < 0 ? 1 : Math.min(1, Math.max(0, (since - AWAY) / 0.3));
        return <Target key={where} x={LAGOON.x + RING * Math.cos(where)} y={LAGOON.y + RING * Math.sin(where)} size={back} splash={since >= 0 && since < 0.5 ? since / 0.5 : null} />;
      })}

      <path d={wake(angle)} fill="none" stroke="var(--on-accent)" strokeOpacity={0.55} strokeWidth={7} strokeLinecap="round" />
      <Boat {...blue} tone="accent" fire />
      {RACERS.map(({ tone, side }, i) => (
        <Boat key={tone} {...along(gone(i, t), side)} tone={tone} wake />
      ))}
    </svg>
  );
}

/** The river, the lagoon and the way between them in one colour, `grow` px wider all round. */
function Water({ grow, fill, down = 0 }: { grow: number; fill: string; down?: number }) {
  return (
    <g fill="none" stroke={fill} strokeLinecap="round" transform={down ? `translate(0 ${down})` : undefined}>
      <path d={RIVER} strokeWidth={84 + grow} />
      <path d={NECK} strokeWidth={34 + grow} />
      <circle cx={LAGOON.x} cy={LAGOON.y} r={LAGOON.r + grow / 2} fill={fill} stroke="none" />
    </g>
  );
}

/** The blue boat's wake: the last third of its circle. */
function wake(angle: number): string {
  const point = (a: number) => at({ x: LAGOON.x + RING * Math.cos(a), y: LAGOON.y + RING * Math.sin(a) });
  return `M${point(angle - 1.5)}A${RING} ${RING} 0 0 1 ${point(angle - 0.42)}`;
}

/** A yellow buoy. `size` 0 is gone; a splash rings out where one was hit. */
function Target({ x, y, size, splash = null }: { x: number; y: number; size: number; splash?: number | null }) {
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      {splash !== null && <circle r={9 + splash * 15} fill="none" stroke="var(--on-accent)" strokeWidth={4} opacity={1 - splash} />}
      {size > 0 && (
        <g opacity={size}>
          <circle cy={5} r={12} fill="var(--scene-shadow)" />
          <circle cy={2} r={12} fill="var(--crate-edge)" />
          <circle r={12} fill="var(--yellow)" />
          <circle r={7} fill="var(--on-accent)" />
          <circle r={3.5} fill="var(--yellow)" />
        </g>
      )}
    </g>
  );
}

function Flag({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      <ellipse cx={3} cy={2} rx={7} ry={3} fill="var(--scene-shadow)" />
      <path d="M0 0V-34" stroke="var(--wall)" strokeWidth={4} strokeLinecap="round" />
      <rect x={1} y={-35} width={24} height={16} rx={1.5} fill="var(--on-accent)" />
      <path d="M1 -35h8v8h-8zM17 -35h8v8h-8zM9 -27h8v8h-8z" fill="var(--visor)" />
    </g>
  );
}

const HULL = "M23 0C14 -11 -4 -13 -19 -10Q-21 0 -19 10C-4 13 14 11 23 0Z";

/** A speedboat from above. Its near side and its shadow fall down the screen, whichever way it is turned. */
function Boat({ x, y, turn, tone, fire, wake: foam }: Vec2 & { turn: number; tone: string; fire?: boolean; wake?: boolean }) {
  const turned = `rotate(${turn.toFixed(1)})`;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
      {foam && <path d="M-26 -7L-46 -12M-26 7L-46 12M-27 0H-40" transform={turned} stroke="var(--on-accent)" strokeOpacity={0.6} strokeWidth={4} strokeLinecap="round" />}
      <g transform="translate(0 7)">
        <path d={HULL} transform={turned} fill="var(--scene-shadow)" />
      </g>
      <g transform="translate(0 3.5)">
        <path d={HULL} transform={turned} fill={tone === "accent" ? "var(--accent-edge)" : `color-mix(in oklab, var(--${tone}) 66%, black)`} />
      </g>
      <g transform={turned}>
        <path d={HULL} fill={`var(--${tone})`} />
        <path d="M-15 -5H4Q10 0 4 5H-15Z" fill="var(--on-accent)" opacity={0.92} />
        <path d="M1 -6.5Q12 0 1 6.5Q5 0 1 -6.5Z" fill="var(--visor)" stroke="var(--visor)" strokeWidth={2} strokeLinejoin="round" />
        <circle cx={-6} r={3.6} fill="var(--visor)" />
      </g>
      {fire && (
        <g transform={turned}>
          <g transform="translate(-18 0) rotate(-90)">
            <path d="M-9 1C-10 -7 -4 -8 -4 -15C1 -12 2 -9 3 -7C5 -8 5 -10 5 -11C9 -7 10 -3 9 1C7 6 -7 6 -9 1Z" fill="var(--orange)" />
            <path d="M-4.5 2C-5 -3 -1 -4 0 -8C4 -5 5 -2 4.5 2C3 5 -3 5 -4.5 2Z" fill="var(--yellow)" />
          </g>
        </g>
      )}
    </g>
  );
}
