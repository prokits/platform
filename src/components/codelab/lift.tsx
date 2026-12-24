"use client";

import { World, useWorld } from "@/components/stage";
import { Board, FLANGE_RADIUS, Gearmotor, STRING_X, Shelf, Spool } from "@/components/robot/motor-bench/art";

/**
 * The package lift of lessons 5.5 and 5.6, as the picture of a motor lab (`visual: "spool"`): chapter 2's test board,
 * gearmotor and spool, with a cord down to a platform that rises beside a ruler printed on the board. Everything is in
 * metres with the motor's shaft at the origin, at true size: the cord winds onto a 2 cm spool, so the platform rises
 * 2 cm for each radian.
 *
 * Two shelves stand out from the left: the one to reach, level with the platform when it is 10 cm up, and one above
 * it that a package meets when the platform is 12 cm up. The simulation has no shelf in it: the motor's angle goes
 * where the program drives it, and the plot and the checks say that number. The picture stops the platform where the
 * real thing would stop (the package under the upper shelf, the empty platform's hook under the spool, the platform
 * on the floor) and marks the contact in red.
 */

const CM = 0.01;
/** The platform's upper face when it rests on the floor, m (the shaft is at zero). */
const REST = -0.236;
/** From the platform's upper face up to the top of its hook, m. */
const ROD = 0.056;
/** The platform: a tray with the rod near its right end, so the package sits clear of the cord. */
const TRAY = { from: -0.046, to: 0.036, thick: 0.006 };
const PACKAGE = { from: -0.04, to: 0.002, height: 0.03 };
/** How high the platform goes before the package meets the shelf above, and before the empty platform's hook meets the spool, m. */
const PACKAGE_TRAVEL = 0.12;
const EMPTY_TRAVEL = -FLANGE_RADIUS - 0.004 - (REST + ROD);
/** The ruler, printed on the board to the right of the platform: a mark for each centimetre, a number every five. */
const RULER = { x: 0.047, top: 15 };
/**
 * Wide enough on the left for the motor's cable and on the right for the ruler's numbers: both are drawn a few pixels
 * big however small the picture is, so on a phone they take more of the view than their size in metres says.
 */
const VIEW = { x: [-0.139, 0.084] as [number, number], y: [REST - 0.034, 0.034] as [number, number] };

const px = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/** How thick <Shelf> draws a shelf, m: it is a few pixels whatever the scale, and the upper shelf is placed by its underside. */
function useShelfThickness(): number {
  const w = useWorld();
  return px(w.s(0.008), 6, 10) / w.scale;
}

function Ruler({ mark, reached }: { mark: number; reached: boolean }) {
  const w = useWorld();
  const x = w.x(RULER.x);
  const tone = reached ? "var(--green)" : "var(--yellow)";
  const markY = w.y(REST + mark * CM);
  return (
    <g aria-hidden>
      <line x1={x} y1={w.y(REST)} x2={x} y2={w.y(REST + RULER.top * CM)} stroke="var(--mat-dot)" strokeWidth={px(w.s(0.003), 3, 5)} strokeLinecap="round" />
      {Array.from({ length: RULER.top + 1 }, (_, cm) => {
        const y = w.y(REST + cm * CM);
        const big = cm % 5 === 0;
        return (
          <g key={cm}>
            <line x1={x + 1} y1={y} x2={x + (big ? px(w.s(0.007), 7, 12) : px(w.s(0.004), 4, 7))} y2={y} stroke={big ? "var(--ink-3)" : "var(--ink-4)"} strokeWidth={big ? 2 : 1.5} strokeLinecap="round" />
            {big && (
              <text x={x + px(w.s(0.007), 7, 12) + 4} y={y} dominantBaseline="middle" fill="var(--ink-2)" stroke="var(--mat)" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" className="tabular pointer-events-none text-2xs font-bold">
                {cm}
              </text>
            )}
          </g>
        );
      })}
      <text x={x + 3} y={w.y(REST + RULER.top * CM) - 9} fill="var(--ink-3)" stroke="var(--mat)" strokeWidth={3.5} strokeLinejoin="round" paintOrder="stroke" className="pointer-events-none text-2xs font-semibold">
        cm
      </text>
      {/* the height to reach: a line across the board from the shelf to the ruler, in the colour of goals */}
      <line x1={w.x(TRAY.from - 0.006)} y1={markY} x2={x - 2} y2={markY} stroke={tone} strokeWidth={2.5} strokeDasharray="5 4" strokeLinecap="round" />
      <path d={`M${x - 1} ${markY}l-7 -5v10Z`} fill={tone} />
    </g>
  );
}

/** The cord, the hook and rod, the tray, and the package on it when there is one. `top` is the tray's upper face, m. */
function Platform({ top, loaded }: { top: number; loaded: boolean }) {
  const w = useWorld();
  const x = w.x(STRING_X);
  const cord = px(w.s(0.0013), 2, 3);
  const hook = w.y(top + ROD);
  const face = w.y(top);
  const left = w.x(TRAY.from);
  const width = w.s(TRAY.to - TRAY.from);
  const thick = px(w.s(TRAY.thick), 5, 9);
  const drop = px(w.s(0.005), 4, 8);
  const box = { x: w.x(PACKAGE.from), y: w.y(top + PACKAGE.height), width: w.s(PACKAGE.to - PACKAGE.from), height: w.s(PACKAGE.height) };
  const side = px(box.height * 0.16, 3, 6);
  const pointer = px(w.s(0.006), 5, 9);
  return (
    <g aria-hidden>
      <line x1={x} y1={w.y(0)} x2={x} y2={hook} stroke="var(--wall)" strokeWidth={cord} />
      {/* what hangs in front of the board throws a shadow on it, each part its own shape */}
      <rect x={left} y={face + drop} width={width} height={thick} rx={Math.min(3, thick / 2)} fill="var(--scene-shadow)" />
      {loaded && <rect x={box.x} y={box.y + drop} width={box.width} height={box.height} rx={3} fill="var(--scene-shadow)" />}
      <circle cx={x} cy={hook + cord * 1.6} r={cord * 1.6} fill="none" stroke="var(--wall)" strokeWidth={cord} />
      <line x1={x} y1={hook + cord * 3.2} x2={x} y2={face} stroke="var(--wall)" strokeWidth={cord * 1.5} />
      {loaded && (
        <g>
          <rect x={box.x} y={box.y} width={box.width} height={box.height} rx={3} fill="var(--crate-edge)" />
          <rect x={box.x} y={box.y} width={box.width} height={box.height - side} rx={3} fill="var(--crate)" />
          <rect x={box.x + box.width * 0.42} y={box.y} width={box.width * 0.16} height={box.height - side} fill="var(--crate-tape)" opacity={0.85} />
        </g>
      )}
      {/* the tray, in the colour of the robot's own parts, with a pointer at the ruler level with its upper face */}
      <rect x={left} y={face} width={width} height={thick} rx={Math.min(3, thick / 2)} fill="var(--accent-edge)" />
      <rect x={left} y={face} width={width} height={thick * 0.6} rx={Math.min(3, thick / 2)} fill="var(--accent)" />
      <path d={`M${left + width - 1} ${face}h${pointer}l-${pointer * 0.5} ${thick * 0.6}h-${pointer * 0.5}Z`} fill="var(--accent)" />
    </g>
  );
}

/** Where something has run into something: a short red bar along the face it met. */
function Contact({ x0, x1, y }: { x0: number; x1: number; y: number }) {
  const w = useWorld();
  return <line data-lab-lift-contact x1={w.x(x0)} x2={w.x(x1)} y1={w.y(y)} y2={w.y(y)} stroke="var(--red)" strokeWidth={4} strokeLinecap="round" />;
}

function Scene({ height, drive, loaded, mark, reached }: { height: number; drive: number; loaded: boolean; mark: number; reached: boolean }) {
  const w = useWorld();
  const shelf = useShelfThickness();
  const travel = loaded ? PACKAGE_TRAVEL : EMPTY_TRAVEL;
  // The platform as the picture shows it: on the floor at the least, and no higher than the real thing could go.
  const up = px(height, 0, travel);
  const top = REST + up;
  const over = height > travel + 1e-4;
  const under = height < -1e-4;
  // The two shelves stand out from the board's left edge.
  const left = w.view.x[0] + 9 / w.scale;
  // The upper shelf's underside is where the top of the package is when the platform is 12 cm up.
  const ceiling = REST + PACKAGE_TRAVEL + PACKAGE.height;
  return (
    <>
      <Board />
      <Ruler mark={mark} reached={reached} />
      {/* the floor the platform starts on, the shelf to reach and the shelf above it */}
      <Shelf top={REST - TRAY.thick} from={TRAY.from - 0.012} to={TRAY.to + 0.006} />
      <Shelf top={REST + mark * CM} from={left} to={TRAY.from - 0.006} />
      <Shelf top={ceiling + shelf} from={left} to={PACKAGE.to + 0.004} />
      <Gearmotor drive={drive} />
      <Platform top={top} loaded={loaded} />
      <Spool angle={height / STRING_X} />
      {over && (loaded ? <Contact x0={PACKAGE.from + 0.003} x1={PACKAGE.to - 0.003} y={ceiling} /> : <Contact x0={STRING_X - 0.01} x1={STRING_X + 0.01} y={top + ROD} />)}
      {under && <Contact x0={TRAY.from + 0.004} x1={TRAY.to - 0.004} y={REST - TRAY.thick} />}
    </>
  );
}

/**
 * The lift at one moment. `angle` is how far the motor has turned, rad: the cord winds onto a 2 cm spool, so the
 * platform is 2 cm up for each radian. `target` is the angle to reach, and its height is the marked shelf. `drive` is
 * how hard the motor is driven, 0 to 1; `loaded` puts the package on; `reached` turns the mark green.
 */
export function LiftPicture({ angle, target, drive, loaded, reached }: { angle: number; target: number; drive: number; loaded: boolean; reached: boolean }) {
  const height = angle * STRING_X;
  const mark = Number((target * STRING_X * 100).toFixed(2));
  const cm = (height * 100).toFixed(1);
  return (
    <div className="absolute inset-0" data-lab-lift={cm} data-lab-lift-loaded={loaded ? "" : undefined}>
      <World
        view={VIEW}
        grid={false}
        scaleBar={false}
        padding={5}
        label={`A motor on a test board winds a cord onto a spool, and the cord lifts a platform${loaded ? " with a package on it" : ""} beside a ruler. The platform is ${cm} centimetres up. A shelf marks ${mark} centimetres, and there is another shelf above it.`}
      >
        <Scene height={height} drive={drive} loaded={loaded} mark={mark} reached={reached} />
      </World>
    </div>
  );
}
