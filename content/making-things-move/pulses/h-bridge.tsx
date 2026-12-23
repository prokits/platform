"use client";

import { type KeyboardEvent, useEffect, useState } from "react";
import { useGate } from "@/components/lesson";
import { useOnScreen } from "@/components/robot";
import { Stage, type StageStatus, useConst, useFrame, useRedraw } from "@/components/stage";
import { ALL_OPEN, BRIDGE_STATUS, BridgeMotor, type BridgeState, SWITCH_NAMES, type SwitchId, type Switches, brakeRail, bridgeLine, bridgeState, shortedSide } from "./h-bridge-model";

/** The drawing, in its own units: 480 wide, 300 tall. */
const TOP = 50;
const MID = 150;
const BOTTOM = 250;
const BATTERY = 70;
const LEFT = 190;
const RIGHT = 390;
const MOTOR = 290;
const WIRE = "var(--wall)";

type Point = [number, number];
const d = (points: Point[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("");

/** The way the current goes round, from the top of the battery, for each thing the bridge can do. */
function currentPath(state: BridgeState, switches: Switches): Point[] | null {
  const out: Point[] = [[BATTERY, 105], [BATTERY, TOP]];
  const back: Point[] = [[BATTERY, BOTTOM], [BATTERY, 195]];
  if (state === "forward") return [...out, [LEFT, TOP], [LEFT, MID], [RIGHT, MID], [RIGHT, BOTTOM], ...back];
  if (state === "reverse") return [...out, [RIGHT, TOP], [RIGHT, MID], [LEFT, MID], [LEFT, BOTTOM], ...back];
  if (state === "short") {
    const x = shortedSide(switches) === "left" ? LEFT : RIGHT;
    return [...out, [x, TOP], [x, BOTTOM], ...back];
  }
  if (state === "brake") {
    const rail = brakeRail(switches) === "lower" ? BOTTOM : TOP;
    return [[LEFT, MID], [LEFT, rail], [RIGHT, rail], [RIGHT, MID], [LEFT, MID]];
  }
  return null;
}

/** Arrowheads half way along each long stretch of a path, pointing the way the current goes. */
function Arrows({ points, colour }: { points: Point[]; colour: string }) {
  return (
    <>
      {points.slice(1).map(([x, y], i) => {
        const [px, py] = points[i];
        if (Math.hypot(x - px, y - py) < 70) return null;
        const angle = (Math.atan2(y - py, x - px) * 180) / Math.PI;
        return <path key={i} d="M-9 -9L9 0L-9 9Z" fill={colour} transform={`translate(${(x + px) / 2} ${(y + py) / 2}) rotate(${angle})`} />;
      })}
    </>
  );
}

/** One switch on a leg of the H: two terminals and a blue lever that swings shut. Tap it, or focus it and press Space. */
function Lever({ id, closed, onToggle }: { id: SwitchId; closed: boolean; onToggle: (id: SwitchId) => void }) {
  const x = id.endsWith("Left") ? LEFT : RIGHT;
  const upper = id.startsWith("upper");
  // The lever turns about the terminal nearer the motor and swings away from the middle of the H when open.
  const pivot = upper ? MID - 28 : MID + 28;
  const tip = upper ? TOP + 28 : BOTTOM - 28;
  const swing = (x === LEFT ? -1 : 1) * (upper ? 1 : -1) * 34;
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    event.stopPropagation();
    onToggle(id);
  };
  return (
    <g role="switch" aria-checked={closed} aria-label={SWITCH_NAMES[id]} tabIndex={0} data-enter-passthrough data-switch={id} onClick={() => onToggle(id)} onKeyDown={onKey} className="group cursor-pointer outline-none">
      <rect x={x - 40} y={upper ? TOP + 8 : MID + 8} width={80} height={MID - TOP - 16} rx={12} className="fill-transparent stroke-transparent group-hover:fill-accent-soft group-focus-visible:stroke-accent" strokeWidth={3} />
      <circle cx={x} cy={tip} r={7} fill={WIRE} />
      <line
        x1={x}
        y1={pivot}
        x2={x}
        y2={tip}
        className="stroke-accent motion-reduce:transition-none"
        strokeWidth={9}
        strokeLinecap="round"
        style={{ transform: `rotate(${closed ? 0 : swing}deg)`, transformOrigin: `${x}px ${pivot}px`, transition: "transform 140ms var(--ease-out)" }}
      />
      <circle cx={x} cy={pivot} r={7} fill={WIRE} />
    </g>
  );
}

function GatePass({ done }: { done: boolean }) {
  const gate = useGate({ hint: "Spin the motor one way, then the other." });
  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);
  return null;
}

const TONES: Record<BridgeState, StageStatus["tone"]> = { idle: "ink", forward: "accent", reverse: "accent", brake: "ink", short: "red" };

/**
 * Four switches round a motor, drawn as a letter H with the battery beside it. The learner taps switches shut
 * and open, and the picture shows where the current goes and what the motor does.
 *
 *   <HBridge gate />
 */
export function HBridge({ gate = false, title = "H-bridge", caption }: { gate?: boolean; title?: string; caption?: string }) {
  const [switches, setSwitches] = useState<Switches>(ALL_OPEN);
  const [seen, setSeen] = useState({ forward: false, reverse: false });
  const motor = useConst(() => new BridgeMotor());
  const redraw = useRedraw();
  const [frame, onScreen] = useOnScreen();
  const state = bridgeState(switches);

  const toggle = (id: SwitchId) => {
    const next = { ...switches, [id]: !switches[id] };
    const now = bridgeState(next);
    setSwitches(next);
    if (now === "forward" || now === "reverse") setSeen((was) => ({ ...was, [now]: true }));
  };

  useFrame((dt) => {
    motor.step(state, dt);
    redraw();
  }, onScreen);

  const path = currentPath(state, switches);
  const colour = state === "short" ? "var(--red)" : state === "brake" ? "var(--ink-3)" : "var(--orange)";
  const label = `An H-bridge. A 6 volt battery joins a top rail and a bottom rail. Between the rails are two legs with a switch above and below the middle of each, and a motor joins the middles of the legs. ${bridgeLine(switches, motor.turning)}`;

  return (
    <div ref={frame}>
      <Stage
        title={title}
        status={state === "idle" ? null : { tone: TONES[state], text: BRIDGE_STATUS[state] }}
        aspect={1.6}
        aspectMobile={1.45}
        caption={caption}
        onReset={() => {
          setSwitches(ALL_OPEN);
          setSeen({ forward: false, reverse: false });
          motor.rest();
        }}
        controlColumns={1}
        controls={
          <p className="min-h-12 text-[0.9375rem] font-medium leading-6 text-ink-2" role="status">
            {gate && <GatePass done={seen.forward && seen.reverse} />}
            {bridgeLine(switches, motor.turning)}
          </p>
        }
      >
        <svg viewBox="0 0 480 300" className="absolute inset-0 h-full w-full" role="group" aria-label={label}>
          <rect x={14} y={14} width={452} height={272} rx={18} fill="var(--mat)" />
          <path d={d([[BATTERY, 105], [BATTERY, TOP], [RIGHT, TOP]])} fill="none" stroke={WIRE} strokeWidth={6} strokeLinejoin="round" />
          <path d={d([[BATTERY, 195], [BATTERY, BOTTOM], [RIGHT, BOTTOM]])} fill="none" stroke={WIRE} strokeWidth={6} strokeLinejoin="round" />
          {[LEFT, RIGHT].map((x) => (
            <path key={x} d={`M${x} ${TOP}V${TOP + 28}M${x} ${MID - 28}V${MID + 28}M${x} ${BOTTOM - 28}V${BOTTOM}`} stroke={WIRE} strokeWidth={6} strokeLinecap="round" />
          ))}
          <path d={`M${LEFT} ${MID}H${RIGHT}`} stroke={WIRE} strokeWidth={6} />
          {path && (
            <g data-current={state}>
              <path d={d(path)} fill="none" stroke={colour} strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" opacity={0.9} />
              {state !== "brake" && <Arrows points={path} colour={colour} />}
            </g>
          )}
          <rect x={BATTERY - 26} y={102} width={52} height={96} rx={9} fill="var(--wall-edge)" />
          <rect x={BATTERY - 26} y={98} width={52} height={96} rx={9} fill={WIRE} />
          <rect x={BATTERY - 10} y={90} width={20} height={10} rx={3} fill={WIRE} />
          <text x={BATTERY} y={124} textAnchor="middle" fontSize={20} fontWeight={700} fill="var(--mat)">+</text>
          <text x={BATTERY} y={153} textAnchor="middle" fontSize={15} fontWeight={700} fill="var(--mat)">6 V</text>
          <text x={BATTERY} y={184} textAnchor="middle" fontSize={22} fontWeight={700} fill="var(--mat)">−</text>
          <circle cx={MOTOR} cy={MID + 5} r={34} fill="var(--accent-edge)" />
          <circle cx={MOTOR} cy={MID} r={34} fill="var(--accent)" />
          <g transform={`rotate(${(motor.angle * 180) / Math.PI} ${MOTOR} ${MID})`}>
            <circle cx={MOTOR} cy={MID} r={22} fill="var(--mat)" />
            <rect x={MOTOR - 4} y={MID - 22} width={8} height={22} rx={3} fill="var(--accent)" />
          </g>
          <circle cx={MOTOR} cy={MID} r={6} fill="var(--accent-edge)" />
          <text x={MOTOR} y={MID + 62} textAnchor="middle" fontSize={15} fontWeight={700} fill="var(--ink-2)">Motor</text>
          {(Object.keys(SWITCH_NAMES) as SwitchId[]).map((id) => (
            <Lever key={id} id={id} closed={switches[id]} onToggle={toggle} />
          ))}
        </svg>
      </Stage>
    </div>
  );
}
