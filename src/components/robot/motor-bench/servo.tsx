"use client";

import { useEffect, useRef, useState } from "react";
import { ArmGlyph, Arrow, Handle, Readout, Readouts, Stage, type StageStatus, World, useConst, useRedraw, useReducedMotion, useWorld } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { type Vec2, clamp, deg, fmt, rad } from "@/lib/math/vec";
import { BENCH_SUPPLY } from "@/lib/sim/bench-motor";
import { useOnScreen } from "../use-on-screen";
import { Board, Dial, HORN_LENGTH, HornShadow, ServoCase, SetpointMark, SwingMark } from "./art";
import { GatePass } from "./gate-pass";
import { Keyed } from "./parts";
import { ServoRig } from "./rig";
import { useFixedStep } from "./use-fixed-step";

export type ServoBenchProps = {
  /** Hold Continue until the horn has been dragged this many degrees from the setpoint and let go. Null: no gate. */
  degrees: number | null;
  title: string;
  caption?: string;
};

const VIEW = { x: [-0.09, 0.09] as [number, number], y: [-0.05, 0.09] as [number, number] };
/** Length of the push arrow at full effort, m. */
const PUSH_LENGTH = 0.03;

/** The angle of the horn that points at `point`, kept inside the servo's half turn. */
function angleTo(point: Vec2): number {
  const degrees = deg(Math.atan2(point.y, point.x));
  // Below the middle there is no travel: the horn stops at whichever end is nearer.
  return degrees < -90 ? 180 : clamp(degrees, 0, 180);
}

/** Servo mode: a motor that holds an angle, pushes back when moved, and swings home when let go. */
export function ServoBench({ degrees, title, caption }: ServoBenchProps) {
  const rig = useConst(() => new ServoRig(90));
  const [awake, setAwake] = useState(false);
  const redraw = useRedraw();
  const reduced = useReducedMotion();
  const [frame, onScreen] = useOnScreen();

  useFixedStep(() => {
    rig.step();
    if (rig.idle) setAwake(false);
  }, awake && onScreen);

  const wake = () => {
    setAwake(true);
    redraw();
  };

  const setpoint = Math.round(rig.setpoint);
  const done = degrees !== null && rig.released >= degrees;
  const pushing = rig.held && Math.abs(rig.effort) > 0.05;
  const status: StageStatus = pushing ? { tone: "accent", text: "Pushing back" } : { tone: done ? "green" : "ink", text: `Holding ${setpoint}°` };
  const label = `A servo on a test board, with a scale from 0 to 180 degrees round it. It is set to hold its horn at ${setpoint} degrees. The horn is at ${fmt(rig.angle, 0)} degrees${
    pushing ? ` and the motor is pushing back with ${fmt(Math.abs(rig.effort), 1)} volts` : ""
  }.`;

  return (
    <div ref={frame}>
      <Stage
        title={title}
        status={status}
        aspect={1.7}
        aspectMobile={1.22}
        caption={caption}
        onReset={() => {
          rig.reset();
          setAwake(false);
          redraw();
        }}
        controlColumns={1}
        readouts={
          <Readouts>
            <Readout label={<Keyed colour="orange">Setpoint</Keyed>} value={fmt(rig.setpoint, 0)} unit="°" />
            <Readout label={<Keyed colour="accent">Angle</Keyed>} value={fmt(rig.angle, 1)} unit="°" />
            <Readout label={<Keyed colour="orange">Effort</Keyed>} value={fmt(rig.effort, 1)} unit="V" />
          </Readouts>
        }
        controls={
          <>
            {degrees !== null && <GatePass hint={`Drag the horn at least ${degrees}° away, then let go.`} done={done} />}
            <Slider
              label="Setpoint"
              value={setpoint}
              onChange={(value) => {
                rig.setSetpoint(value);
                wake();
              }}
              min={0}
              max={180}
              step={1}
              unit="°"
              format={(value) => `${value}°`}
              tone="orange"
            />
          </>
        }
      >
        <World view={VIEW} grid={false} scaleBar={false} padding={20} label={label}>
          <Board />
          <Dial />
          <ServoCase />
          <SetpointMark degrees={rig.setpoint} />
          {rig.peakAngle !== null && rig.overshoot >= 0.5 && <SwingMark degrees={rig.peakAngle} />}
          <Horn
            angle={rig.angle}
            effort={rig.effort}
            hint={!reduced}
            onGrab={() => {
              rig.grab();
              wake();
            }}
            onMove={(point) => {
              rig.moveTo(angleTo(point));
              wake();
            }}
            onRelease={() => {
              rig.letGo();
              wake();
            }}
          />
        </World>
      </Stage>
    </div>
  );
}

/** The horn with its handle, and the orange arrow that shows which way the motor is pushing and how hard. */
function Horn({ angle, effort, hint, onGrab, onMove, onRelease }: { angle: number; effort: number; hint: boolean; onGrab: () => void; onMove: (point: Vec2) => void; onRelease: () => void }) {
  const w = useWorld();
  // On a phone, a finger that lands on the handle must move the horn and not scroll the page. The handle asks for
  // that with touch-action, which browsers ignore on a shape inside an SVG, so the touch is claimed here instead.
  const grip = useRef<SVGGElement>(null);
  useEffect(() => {
    const el = grip.current;
    if (!el) return;
    const claim = (event: TouchEvent) => event.preventDefault();
    el.addEventListener("touchstart", claim, { passive: false });
    return () => el.removeEventListener("touchstart", claim);
  }, []);
  const thickness = clamp(w.s(0.0125), 14, 28);
  const a = rad(angle);
  const tip = { x: Math.cos(a) * HORN_LENGTH, y: Math.sin(a) * HORN_LENGTH };
  // A positive effort turns the horn counter-clockwise, so the arrow leaves the tip along that tangent.
  const side = Math.sign(effort);
  const tangent = { x: -Math.sin(a) * side, y: Math.cos(a) * side };
  const clear = 18 / w.scale;
  const reach = clear + (Math.abs(effort) / BENCH_SUPPLY) * PUSH_LENGTH;
  return (
    <g>
      <HornShadow degrees={angle} thickness={thickness} />
      <ArmGlyph points={[{ x: 0, y: 0 }, tip]} thickness={thickness} mount={false} jointTones={["orange"]} />
      {Math.abs(effort) > 0.2 && (
        <Arrow from={{ x: tip.x + tangent.x * clear, y: tip.y + tangent.y * clear }} to={{ x: tip.x + tangent.x * reach, y: tip.y + tangent.y * reach }} tone="orange" width={5} head={13} />
      )}
      <g ref={grip}>
        <Handle at={tip} label="The tip of the horn. Drag it away from the setpoint and let go, or push it with the arrow keys." tone="accent" r={11} step={0.0045} hint={hint} onDragStart={onGrab} onDrag={onMove} onDragEnd={onRelease} />
      </g>
    </g>
  );
}
