"use client";

import { ArrowUpFromLine, TriangleAlert } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Readout, Readouts, Stage, type StageStatus, type View, World, useFrame, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { BENCH_ARM, ITEMS, type ItemColour } from "@/lib/sim/bench-arm";
import { GRASP, type GraspOutcome, grasp } from "@/lib/sim/grasp";
import { Contacts, Fingers, GripItem, GripTable } from "./grip-lab/art";
import { LIFT, liftPose, restPose } from "./grip-lab/model";
import { GatePass } from "./motor-bench/gate-pass";
import { usePredictionLock } from "./prediction";
import { useOnScreen } from "./use-on-screen";

export type GripLabReadout = "weight" | "carry" | "tilt" | "cone";
export type GripLabOutcome = "held" | "slid" | "squirted";
/** At least one lift with each listed ending, and lifts at `heights` different grasp heights when given. */
export type GripLabGate = { type: "lifted"; outcomes?: GripLabOutcome[]; heights?: number };
type Range = { min: number; max: number };

export type GripLabProps = {
  /** What is on the table: a 3 cm box, a can standing 3 cm wide and 4 cm tall, or a bottle lying on its side, 4 cm across. */
  item: "box" | "can" | "bottle";
  /** The push of each finger, N. 5 unless told. A range shows a slider. */
  squeeze?: number | Range;
  /** The friction coefficient between fingertip and item. The item's own unless told (box 0.5, can 0.4, bottle 0.3). A range shows a slider. */
  mu?: number | Range;
  /** The item's weight, N. Its own unless told (0.5, 1, 2). */
  weight?: number;
  /** How high above the table the fingertips meet the item, m. 0.01 unless told. A range shows a slider. */
  height?: number | Range;
  colour?: ItemColour;
  readouts?: GripLabReadout[];
  gate?: GripLabGate;
  title?: string;
  caption?: ReactNode;
};

const B = ({ children }: { children: ReactNode }) => <b className="tabular font-bold text-ink">{children}</b>;
/** What the picture must always show: the gripper, the item, and the table's end. A wider stage shows more to each side. */
const VIEW: View = { x: [-0.042, 0.076], y: [-0.014, 0.086] };
const deg = (radians: number) => (radians * 180) / Math.PI;
const newtons = (value: number) => value.toFixed(2);
/** A number as the page writes it in a sum: no trailing zeros. */
const plain = (value: number) => String(Number(value.toFixed(2)));
const cm = (metres: number) => (metres * 100).toFixed(1);
const isRange = (value: number | Range | undefined): value is Range => typeof value === "object";
/** The fingertips reach this far below where they meet the item, so the grasp point can be no nearer the table. */
const BELOW = BENCH_ARM.gripper.reach - BENCH_ARM.gripper.grasp;
const ENDING: Record<GraspOutcome, { status: string; tone: "green" | "red" | "ink" }> = {
  held: { status: "Held", tone: "green" },
  slid: { status: "Slid out", tone: "red" },
  squirted: { status: "Squirted out", tone: "red" },
  missed: { status: "Closed on nothing", tone: "ink" },
};
const SEEN: Record<GripLabOutcome, string> = { held: "hold", slid: "slide out", squirted: "squirt out" };

type Live = {
  key: string;
  squeeze: number;
  mu: number;
  height: number;
  /** Seconds into a lift, or null with the fingers at rest on the item. */
  time: number | null;
  playing: boolean;
  /** Every lift that has played to its end. */
  lifts: { outcome: GraspOutcome; height: number }[];
};

const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const list = (words: string[]) => (words.length <= 1 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);

/**
 * Two fingertips on an item, seen from the side, to find out what holds: whether friction can carry the weight, and
 * whether each finger's push lies inside the friction cone where it touches.
 *
 *   <GripLab item="box" squeeze={{ min: 0, max: 8 }} mu={{ min: 0.1, max: 1 }} gate={{ type: "lifted", outcomes: ["held", "slid"] }} />
 *   <GripLab item="bottle" height={{ min: 0, max: 0.04 }} gate={{ type: "lifted", heights: 3 }} />
 */
export function GripLab({ item: kind, squeeze: squeezeInput, mu: muInput, weight: weightInput, height: heightInput, colour, readouts: readoutsInput, gate, title, caption }: GripLabProps) {
  const lock = usePredictionLock();
  const reduced = useReducedMotion();
  const [frame, onScreen] = useOnScreen();
  const item = ITEMS[kind];

  // The heights the fingers can grip at: clear of the table below, and 5 mm under the item's top above.
  const lowest = BELOW;
  const highest = item ? item.height - GRASP.top : 0;
  const heights = isRange(heightInput) ? { min: within(heightInput.min, lowest, highest), max: within(heightInput.max, lowest, highest) } : null;
  const squeezes = isRange(squeezeInput) ? squeezeInput : null;
  const mus = isRange(muInput) ? muInput : null;
  const startHeight = heights ? within(GRASP.height, heights.min, heights.max) : ((heightInput as number | undefined) ?? GRASP.height);
  const startSqueeze = squeezes ? within(BENCH_ARM.gripper.squeeze, squeezes.min, squeezes.max) : ((squeezeInput as number | undefined) ?? BENCH_ARM.gripper.squeeze);
  const startMu = mus ? within(item?.mu ?? 0.5, mus.min, mus.max) : ((muInput as number | undefined) ?? item?.mu ?? 0.5);

  const key = JSON.stringify([kind, squeezeInput ?? null, muInput ?? null, weightInput ?? null, heightInput ?? null]);
  const fresh = (): Live => ({ key, squeeze: startSqueeze, mu: startMu, height: startHeight, time: null, playing: false, lifts: [] });
  const [kept, setKept] = useState(fresh);
  let live = kept;
  if (kept.key !== key) {
    live = fresh();
    setKept(live);
  }

  const problem = !item || item.fixed
    ? `There is nothing called "${String(kind)}" to grip. The items are box, can and bottle.`
    : !heights && (startHeight < lowest - 1e-9 || startHeight > highest + 1e-9)
      ? `The fingers cannot grip a ${kind} ${cm(startHeight)} cm above the table. They can from ${cm(lowest)} cm (the fingertips reach ${cm(BELOW)} cm below where they meet) to ${cm(highest)} cm (${cm(GRASP.top)} cm under its top).`
      : null;

  const held = grasp({ kind: problem ? "box" : kind, height: live.height, squeeze: live.squeeze, mu: live.mu, weight: weightInput });
  const seconds = LIFT.seconds[held.outcome];
  const lifted = live.time !== null && !live.playing && live.time >= seconds - 1e-9;
  const finish = lock.finish;

  useFrame((dt) => {
    setKept((now) => {
      if (!now.playing || now.time === null) return now;
      const time = Math.min(seconds, now.time + Math.min(dt, 0.1));
      if (time < seconds - 1e-9) return { ...now, time };
      return { ...now, time: seconds, playing: false, lifts: [...now.lifts, { outcome: held.outcome, height: Math.round(now.height * 1000) }] };
    });
  }, live.playing && onScreen);
  // The panel hears that the lift is over once the picture has shown it.
  useEffect(() => {
    if (lifted) finish();
  }, [lifted, finish]);

  if (problem) {
    return (
      <div className="not-prose rounded-xl border-2 border-line bg-surface px-5 py-4" data-grip-problem>
        <div className="flex items-center gap-2 text-sm font-bold text-red">
          <TriangleAlert aria-hidden className="size-4" strokeWidth={2.5} />
          This grip lab is set up wrong
        </div>
        <div className="mt-1 text-sm leading-snug text-ink-2">{problem}</div>
      </div>
    );
  }

  const set = (next: Partial<Pick<Live, "squeeze" | "mu" | "height">>) => setKept((now) => ({ ...now, ...next, time: null, playing: false }));
  const lift = () => {
    lock.begin();
    setKept((now) => (reduced ? { ...now, time: seconds, playing: false, lifts: [...now.lifts, { outcome: held.outcome, height: Math.round(now.height * 1000) }] } : { ...now, time: 0, playing: true }));
  };
  const reset = () => setKept(fresh());

  const pose = live.time === null ? restPose(held) : liftPose(held, live.time / seconds);
  const paint: ItemColour = colour ?? (kind === "box" ? "red" : "blue");
  const round = Boolean(item.round);
  const shown: GripLabReadout[] = readoutsInput ?? (round ? ["tilt", "cone"] : ["weight", "carry"]);
  const changed = live.lifts.length > 0 || live.time !== null || live.squeeze !== startSqueeze || live.mu !== startMu || live.height !== startHeight;
  const middle = item.height / 2;
  const sum = `2 × ${plain(held.mu)} × ${plain(held.squeeze)}`;

  // The gate: which endings have been seen, and at how many heights.
  const wanted = gate?.outcomes ?? [];
  const missing = wanted.filter((outcome) => !live.lifts.some((one) => one.outcome === outcome));
  const places = new Set(live.lifts.map((one) => one.height)).size;
  const needHeights = gate?.heights ?? 0;
  const passed = gate ? live.lifts.length > 0 && missing.length === 0 && places >= needHeights : false;
  const hint = !gate
    ? ""
    : [
        wanted.length > 0 ? (missing.length === wanted.length ? `see it ${list(wanted.map((one) => SEEN[one]))}` : missing.length > 0 ? `now see it ${list(missing.map((one) => SEEN[one]))}` : "") : "",
        needHeights > 1 && places < needHeights ? `lift at ${needHeights} different heights (${places} so far)` : "",
        wanted.length === 0 && needHeights <= 1 ? "press Lift" : "",
      ]
        .filter(Boolean)
        .join(", and ")
        .replace(/^./, (first) => `To continue, ${first}`) + ".";

  const status: StageStatus | null = live.playing ? { tone: "accent", text: "Lifting" } : lifted ? { tone: ENDING[held.outcome].tone, text: ENDING[held.outcome].status } : null;

  let working: ReactNode;
  if (lock.locked) {
    // Say where the fingers are, and nothing that gives the ending away.
    const off = Math.abs(live.height - middle);
    working = (
      <>
        The fingertips meet the {kind} <B>{cm(live.height)} cm</B> above the table
        {round ? (off < 5e-4 ? ", at the height of its middle" : `, ${cm(off)} cm ${live.height < middle ? "below" : "above"} its middle`) : ""}. Each pushes straight across with <B>{plain(held.squeeze)} N</B>.
      </>
    );
  } else if (lifted && held.outcome === "held") {
    working = (
      <>
        Held. {round ? "The push is inside the cone, and friction" : "Friction"} can carry {sum} = <B>{newtons(held.carry)} N</B>, and the {kind} weighs <B>{plain(held.weight)} N</B>.
      </>
    );
  } else if (lifted && held.outcome === "slid") {
    working = (
      <>
        Slid out. Friction can carry at most {sum} = <B>{newtons(held.carry)} N</B>, less than the <B>{plain(held.weight)} N</B> the {kind} weighs, so the fingers rise and it stays.
      </>
    );
  } else if (lifted && held.outcome === "squirted") {
    working = (
      <>
        Squirted out. The surface under each fingertip is tilted <B>{deg(held.tilt).toFixed(1)}°</B>, outside the <B>{deg(held.cone).toFixed(1)}°</B> cone, so the squeeze pushed the {kind} {held.squirts === "up" ? "up and out of the fingers" : "down, and the fingertips rode up over it"}.
      </>
    );
  } else if (round) {
    working = (
      <>
        Under each fingertip the surface is tilted <B>{deg(held.tilt).toFixed(1)}°</B> from upright. The cone reaches tan⁻¹ {plain(held.mu)} = <B>{deg(held.cone).toFixed(1)}°</B> either side of the dotted line, so the push is {held.inside ? "inside" : "outside"} it.
        {held.inside ? (
          <>
            {" "}
            Friction can carry {sum} = <B>{newtons(held.carry)} N</B>; the {kind} weighs <B>{plain(held.weight)} N</B>.
          </>
        ) : null}
      </>
    );
  } else {
    working = (
      <>
        Two contacts can carry up to 2 × μ × squeeze = {sum} = <B>{newtons(held.carry)} N</B>. The {kind} weighs <B>{plain(held.weight)} N</B>.
      </>
    );
  }

  const describe = `A ${kind} on a table, seen from the side, between the two fingers of a gripper. The fingertips meet it ${cm(live.height)} centimetres above the table and each pushes straight across with ${plain(held.squeeze)} newtons.${
    lock.locked ? "" : ` The push is ${held.inside ? "inside" : "outside"} the friction cone at each contact.`
  }${lifted ? ` After the lift: ${ENDING[held.outcome].status.toLowerCase()}.` : ""}`;
  const sliders = [squeezes, mus, heights].filter(Boolean).length;

  return (
    <div ref={frame}>
      <Stage
        title={title ?? (kind === "bottle" ? "A bottle on its side" : kind === "can" ? "A can" : "A box")}
        status={status}
        aspect={1.5}
        aspectMobile={1.18}
        caption={caption}
        onReset={changed ? reset : undefined}
        controlColumns={1}
        readouts={
          <>
            {gate && <GatePass hint={hint} done={passed} />}
            {shown.length > 0 && (
              <Readouts>
                {shown.includes("weight") && <Readout label="Weight" value={newtons(held.weight)} unit="N" />}
                {shown.includes("carry") && <Readout label="Friction can carry" value={newtons(held.carry)} unit="N" tone={held.carry >= held.weight - 1e-12 ? "green" : "red"} />}
                {shown.includes("tilt") && <Readout label="Tilt under each fingertip" value={`${deg(held.tilt).toFixed(1)}°`} />}
                {shown.includes("cone") && <Readout label="Cone, either side" value={`${deg(held.cone).toFixed(1)}°`} tone={lock.locked ? undefined : held.inside ? "green" : "red"} />}
              </Readouts>
            )}
          </>
        }
        controls={
          <>
            {sliders > 0 && (
              <div className={sliders > 1 ? "grid gap-x-6 gap-y-3 sm:col-span-full sm:grid-cols-2" : "sm:col-span-full"}>
                {squeezes && <Slider label="Squeeze, each finger" value={live.squeeze} onChange={(value) => set({ squeeze: value })} min={squeezes.min} max={squeezes.max} step={0.1} format={(value) => `${value.toFixed(1)} N`} tone="orange" disabled={lock.locked || live.playing} />}
                {mus && <Slider label="Friction coefficient μ" value={live.mu} onChange={(value) => set({ mu: value })} min={mus.min} max={mus.max} step={0.05} format={(value) => value.toFixed(2)} tone="ink" disabled={lock.locked || live.playing} />}
                {heights && (
                  <Slider
                    label="Grasp height above the table"
                    value={Number((live.height * 100).toFixed(1))}
                    onChange={(value) => set({ height: within(value / 100, heights.min, heights.max) })}
                    min={Number((heights.min * 100).toFixed(1))}
                    max={Number((heights.max * 100).toFixed(1))}
                    step={0.1}
                    format={(value) => `${value.toFixed(1)} cm`}
                    tone="accent"
                    disabled={lock.locked || live.playing}
                  />
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
              <Button variant="primary" onClick={lift} disabled={lock.locked || live.playing} data-grip-lift>
                <ArrowUpFromLine aria-hidden className="size-4" strokeWidth={2.5} />
                {lock.locked ? lock.reason : lifted ? "Lift again" : "Lift"}
              </Button>
            </div>
            <p className="rounded-xl border-2 border-line px-3.5 py-2.5 text-sm font-medium leading-relaxed text-ink-2 sm:col-span-full" aria-live={live.playing ? "off" : "polite"} data-grip-work>
              {working}
            </p>
          </>
        }
      >
        <div className="absolute inset-0" data-grip-lab={kind} data-grip-outcome={lifted ? held.outcome : undefined} data-grip-lifting={live.playing ? "" : undefined} data-grip-height={cm(live.height)}>
          <World view={VIEW} grid={false} scaleBar={false} padding={0} label={describe}>
            <GripTable />
            {/* The item is in front: the fingers hold it further along its length, behind the end we see. */}
            <Fingers pose={pose} />
            <GripItem kind={kind} colour={paint} pose={pose.item} />
            {live.time === null && <Contacts grasp={held} quiet={lock.locked} />}
          </World>
        </div>
      </Stage>
    </div>
  );
}
