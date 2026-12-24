"use client";

import { Check, Volume2 } from "lucide-react";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useGate } from "@/components/lesson";
import { Handle, Readout, Readouts, RoverGlyph, Stage, type StageStatus, type View, World, WorldScene, useConst, useFrame, useRedraw, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { type Vec2, clamp, deg, rad } from "@/lib/math/vec";
import { type World as SimWorld } from "@/lib/sim/world";
import { snap, tidy } from "./frame-explorer/geometry";
import { PredictionContext } from "./prediction";
import { Beams, ChairLegCap, EchoTimeline, ThingsArt, Wavefront } from "./range-probe/art";
import { DOOR, GLASS_LENGTH, type ProbeKind, RANGE_MAX, RANGE_MIN, type Reading, SOUND, type Spot, TABLE, type Thing, WALL_LENGTH, echoLostAt, echoMs, keepOnTable, probe, setOut } from "./range-probe/model";

export type { ProbeKind, Spot } from "./range-probe/model";

export type RangeProbeGate =
  /** Every blind spot listed has been brought about at least once. */
  | { type: "found"; spots: Spot[] }
  /** The learner has changed something. */
  | { type: "moved" };

export type RangeProbeProps = {
  /** Which sensor is on the rover: the sonar's cone of sound, the laser's one thin beam, or both from the same spot. Defaults to "sonar". */
  sensor?: "sonar" | "lidar" | "both";
  /** What is on the table. One thing sits straight ahead; several start with the wall at the back and the rest to the sides, out of the beam. Defaults to a wall. */
  objects?: ProbeKind[];
  /** A slider for how far away the first thing is, m. With a doorway it is the rover that moves, and the slider is there without asking: [0.3, 2]. */
  distance?: [min: number, max: number];
  /** The distance to begin with, m. Defaults to 1, or 1.5 from a doorway. */
  initialDistance?: number;
  /** The range of the slider that turns the wall away from square-on, degrees, or false for no slider. Defaults to [-80, 80], and to false with `timeOfFlight`. */
  wallAngle?: [min: number, max: number] | false;
  /** The wall's angle to begin with, degrees. Defaults to 0: square-on. */
  initialWallAngle?: number;
  /** Let the learner drag the things about the table. Defaults to true. */
  draggable?: boolean;
  /** Draw each ray of the sound cone and where it goes after it meets something. Defaults to true. */
  showRays?: boolean;
  /** Add the stopwatch: a click travels out, its echo comes back, and a strip times the trip in milliseconds. */
  timeOfFlight?: boolean;
  gate?: RangeProbeGate;
  /** What the strip says once a "found" gate is met. Defaults to "All found". */
  badge?: string;
  /** The name in the stage's strip. */
  title?: string;
  /** One line under the stage. */
  caption?: string;
};

/** Two readouts to a row on a phone. */
const HALF = "max-sm:min-w-[45%]";
/** The rover's body reaches this far back from the sensor on its front, m. */
const BODY = 0.09;
/** Metres of sound path drawn per second: 2.4 ms of real time in each second, so a metre there and back takes about 2.4 s. */
const PACE = SOUND * 0.0024;

const SPOT_NAME: Record<Spot, string> = { "angled-wall": "Wall turned away", glass: "Glass", cushion: "Cushion", "thin-post": "Chair leg", "too-close": "Too close" };
/** What the strip says while a blind spot is on show. A word or two: on a phone the strip is one short line, and the picture says the rest. */
const SPOT_SAYS: Record<Spot, string> = { "too-close": "Too close", "angled-wall": "No echo", glass: "Laser misses", cushion: "No echo", "thin-post": "Laser misses" };
const SPOT_ORDER: Spot[] = ["too-close", "angled-wall", "glass", "cushion", "thin-post"];
/** The sensor a blind spot belongs to: it cannot show up without that sensor on the rover. */
const SPOT_NEEDS: Record<Spot, "sonar" | "lidar" | null> = { "too-close": null, "angled-wall": "sonar", cushion: "sonar", glass: "lidar", "thin-post": "lidar" };
const THING_NAME: Record<ProbeKind, string> = { wall: "wall", glass: "pane of glass", cushion: "cushion", post: "chair leg", doorway: "doorway" };

type Kept = { things: Thing[]; sensorX: number };

/** How far along a panel its grip is, m: partway, clear of the spot where the beam lands on it. */
const holdOf = (t: Thing): number => (t.kind === "wall" ? WALL_LENGTH * 0.36 : t.kind === "glass" ? GLASS_LENGTH * 0.3 : 0);
const gripOf = (t: Thing): Vec2 => ({ x: t.x - Math.sin(t.angle) * holdOf(t), y: t.y + Math.cos(t.angle) * holdOf(t) });

/** One click of sound on its way, timed by how far it has gone. Changed only through its own methods. */
class Ping {
  state: "idle" | "flying" | "landed" = "idle";
  /** Metres the click has covered, out and back. */
  travelled = 0;
  send(): void {
    this.state = "flying";
    this.travelled = 0;
  }
  /** Move the click on. Returns true on the frame its trip ends. */
  advance(dt: number, trip: number): boolean {
    if (this.state !== "flying") return false;
    this.travelled = Math.min(trip, this.travelled + dt * PACE);
    if (this.travelled < trip) return false;
    this.state = "landed";
    return true;
  }
  land(trip: number): void {
    this.state = "landed";
    this.travelled = trip;
  }
  clear(): void {
    this.state = "idle";
    this.travelled = 0;
  }
}

/** Passes the step's gate when `done` turns true. A component of its own, so a probe with no gate registers none. */
function GatePass({ hint, done }: { hint: string; done: boolean }) {
  const gate = useGate({ hint });
  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);
  return null;
}

/**
 * A distance sensor and a table of things to point it at: how it gets its number, and where the number is wrong.
 * Sound bounces away from a wall that is turned, a cushion swallows it, a laser goes through glass and past a thin
 * chair leg, and nothing closer than 2 cm can be measured at all.
 *
 *   <RangeProbe objects={["wall"]} gate={{ type: "found", spots: ["angled-wall"] }} />
 *   <RangeProbe sensor="both" objects={["wall", "glass", "cushion", "post"]} gate={{ type: "found", spots: ["glass", "cushion", "too-close"] }} />
 *   <PredictPanel question="How long until the echo is back?" options={[...]}>
 *     <RangeProbe timeOfFlight />
 *   </PredictPanel>
 *
 * Inside a <PredictPanel> the readings and the rays are kept back until the prediction is locked in. With
 * `timeOfFlight` the panel then sends the click; without it the picture is the answer, and a slider guess whose
 * answer is "measured" is told the angle at which the wall's echo is lost.
 */
export function RangeProbe({
  sensor = "sonar",
  objects,
  distance,
  initialDistance,
  wallAngle,
  initialWallAngle = 0,
  draggable = true,
  showRays = true,
  timeOfFlight = false,
  gate,
  badge = "All found",
  title,
  caption,
}: RangeProbeProps) {
  const kinds = useMemo<ProbeKind[]>(() => (objects && objects.length > 0 ? objects : ["wall"]), [objects]);
  const door = kinds.includes("doorway");
  const sonarOn = sensor !== "lidar";
  const laserOn = sensor !== "sonar";
  const [dMin, dMax] = distance ?? (door ? [0.3, 2] : [RANGE_MIN, RANGE_MAX]);
  const slides = distance !== undefined || door;
  const turns = wallAngle ?? (timeOfFlight ? false : ([-80, 80] as [number, number]));

  const firstDistance = clamp(initialDistance ?? (door ? 1.5 : 1), dMin, dMax);
  const start = useMemo<Kept>(() => {
    const laid = setOut(kinds, firstDistance, rad(initialWallAngle));
    const sensorX = door ? laid[0].x - firstDistance : 0;
    return { things: laid.map((t) => (t.kind === "doorway" ? t : keepOnTable(t, sensorX))), sensorX };
  }, [kinds, door, firstDistance, initialWallAngle]);
  const startKey = JSON.stringify(start);
  const [kept, setKept] = useState({ key: startKey, now: start, touched: false });
  let held = kept;
  if (kept.key !== startKey) {
    held = { key: startKey, now: start, touched: false };
    setKept(held);
  }
  const { things, sensorX } = held.now;
  const sensorAt = useMemo<Vec2>(() => ({ x: sensorX, y: 0 }), [sensorX]);
  const state = useMemo(() => probe(things, sensorAt), [things, sensorAt]);
  const wallIndex = things.findIndex((t) => t.kind === "wall");
  const wall = wallIndex >= 0 ? things[wallIndex] : null;

  // Inside a PredictPanel. A probe with a stopwatch lets the panel send the click; any other is a picture the
  // learner works by hand, so the panel only locks the guess in.
  const prediction = useContext(PredictionContext);
  const claim = prediction?.claim;
  const finish = prediction?.finish;
  const report = prediction?.report;
  const run = prediction?.run ?? 0;
  const byHand = !timeOfFlight;
  useEffect(() => (byHand && claim ? claim() : undefined), [byHand, claim]);
  const asking = prediction?.phase === "predict";

  // The click.
  const ping = useConst(() => new Ping());
  const redraw = useRedraw();
  const still = useReducedMotion();
  const trip = 2 * (state.sonar.echo ? state.sonar.distance : RANGE_MAX);
  const send = () => {
    if (still) ping.land(trip);
    else ping.send();
    redraw();
    if (still) finish?.();
  };
  useFrame((dt) => {
    if (ping.advance(dt, trip)) finish?.();
    redraw();
  }, timeOfFlight && ping.state === "flying");
  // The panel starts a run by counting up: each count is one click, sent as the scene stands at that moment.
  const sendNow = useRef(send);
  useEffect(() => {
    sendNow.current = send;
  });
  useEffect(() => {
    if (timeOfFlight && run > 0) sendNow.current();
  }, [timeOfFlight, run]);
  const flying = timeOfFlight && ping.state === "flying";
  const frozen = asking || flying;

  const change = (next: Partial<Kept>) => {
    ping.clear();
    setKept((k) => ({ key: k.key, now: { ...k.now, ...next }, touched: true }));
  };
  // The thing the distance slider moves stays inside the slider's range when it is dragged, too.
  const slid = slides && !door ? Math.max(0, wallIndex) : -1;
  const moveThing = (index: number, to: Partial<Thing>) =>
    change({
      things: things.map((t, i) => {
        if (i !== index) return t;
        const next = keepOnTable({ ...t, ...to }, sensorX);
        return i === slid ? { ...next, x: clamp(next.x, sensorX + dMin, sensorX + dMax) } : next;
      }),
    });

  // Blind spots: only those the sensors on the rover can show, and only once the learner has brought them about.
  const spots = SPOT_ORDER.filter((s) => state.spots.includes(s) && (SPOT_NEEDS[s] === null || (SPOT_NEEDS[s] === "sonar" ? sonarOn : laserOn)));
  const [found, setFound] = useState<Spot[]>([]);
  const fresh = held.touched && !asking ? spots.filter((s) => !found.includes(s)) : [];
  if (fresh.length > 0) setFound([...found, ...fresh]);
  const wanted = gate?.type === "found" ? gate.spots : null;
  const allFound = wanted !== null && wanted.every((s) => found.includes(s));

  // A hand-worked probe has shown its outcome once the prediction is locked in and, when there are blind spots to
  // find, they have been found. A guess about the wall's angle is told the angle the echo goes at.
  const lostAt = useMemo(() => (wall && things.length === 1 ? echoLostAt(things, wallIndex, sensorAt, wall.angle < 0 ? -1 : 1) : null), [things, wall, wallIndex, sensorAt]);
  const shown = byHand && prediction !== null && !asking && (wanted === null || allFound);
  useEffect(() => {
    if (!shown) return;
    if (lostAt !== null) report?.(lostAt);
    finish?.();
  }, [shown, lostAt, report, finish]);

  const world = useMemo<SimWorld>(() => ({ bounds: TABLE, obstacles: [], goals: [], start: { x: 0, y: 0, theta: 0 } }), []);
  const view: View = { x: [TABLE.minX, TABLE.maxX], y: [TABLE.minY, TABLE.maxY] };

  const waiting = prediction?.phase === "ready" && wanted !== null && !allFound;
  const status: StageStatus | null = asking
    ? null
    : flying
      ? { tone: "accent", text: "Listening" }
      : waiting
        ? { tone: "accent", text: wanted.includes("angled-wall") && wanted.length === 1 ? "Now turn the wall" : "Find them all" }
        : allFound && spots.length === 0
          ? { tone: "green", text: badge }
          : spots.length > 0
            ? { tone: "red", text: spots[0] === "cushion" && state.sonar.echo ? "Sonar misses" : SPOT_SAYS[spots[0]] }
            : sonarOn && !state.sonar.echo && state.nearest.thing >= 0
              ? { tone: "red", text: "No echo" }
              : null;

  const say = (r: Reading, none: string): { value: string; unit?: string } => (asking ? { value: "?" } : r.echo ? { value: tidy(r.distance), unit: "m" } : { value: tidy(RANGE_MAX), unit: `m\u00a0(${none.replace(/ /g, "\u00a0")})` });
  const sonarSays = flying ? { value: "…" } : say(state.sonar, "no echo");
  const laserSays = say(state.laser, "no return");
  const truth = sonarOn ? state.nearest : state.ahead;
  const ms = (ping.travelled / SOUND) * 1000;
  const echoAt = state.sonar.echo ? echoMs(state.sonar.distance) : null;

  // What a thing's name must not be printed over: the rover, and the grips the things are dragged by (also while a
  // click is flying and the grips are put away, so the names stay where they were).
  const clear = [
    { x: sensorX - BODY, y: 0, r: BODY },
    ...(draggable ? things.filter((t) => t.kind !== "doorway").map((t) => ({ ...gripOf(t), r: 0, px: t.kind === "post" ? 8 : 7 })) : []),
  ];

  const reads = (r: Reading, none: string) => (r.echo ? `${tidy(r.distance)} m` : `${tidy(RANGE_MAX)} m, ${none}`);
  const label = `A rover's distance sensor looks along a table, seen from above, at ${kinds.map((k) => `a ${THING_NAME[k]}`).join(", ")}.${
    asking ? "" : `${sonarOn ? ` The sonar reads ${reads(state.sonar, "no echo")}.` : ""}${laserOn ? ` The laser reads ${reads(state.laser, "nothing came back")}.` : ""}`
  }`;

  const gap = things[Math.max(0, slid)].x - sensorX;
  const sliders = (turns && wall ? 1 : 0) + (slides ? 1 : 0);

  return (
    <Stage
      title={title ?? (timeOfFlight ? "Timing an echo" : sensor === "both" ? "Two sensors" : sensor === "lidar" ? "Laser" : "Sonar")}
      status={status}
      aspect={1.75}
      aspectMobile={1.6}
      caption={caption}
      onReset={held.touched && !frozen ? () => { ping.clear(); setKept({ key: startKey, now: start, touched: false }); } : undefined}
      readouts={
        <>
          {gate?.type === "found" && <GatePass hint="Find each blind spot to continue." done={allFound} />}
          {gate?.type === "moved" && <GatePass hint="Move something on the table to continue." done={held.touched} />}
          {timeOfFlight && <EchoTimeline ms={ping.state === "idle" ? null : ms} echoAt={echoAt} over={ping.state === "landed"} held={asking} />}
          <Readouts>
            {sonarOn && <Readout className={HALF} label="Sonar reads" tone="cyan" {...sonarSays} />}
            {laserOn && <Readout className={HALF} label="Laser reads" tone="violet" {...laserSays} />}
            <Readout
              className={HALF}
              label={sonarOn ? "Nearest thing" : "Straight ahead"}
              value={asking ? "?" : truth.thing >= 0 ? tidy(truth.distance) : "nothing"}
              unit={asking || truth.thing < 0 ? undefined : "m"}
              tone="ink"
            />
            {timeOfFlight && (
              <Readout
                className={HALF}
                label="Echo time"
                value={asking ? "?" : flying ? tidy(ms) : echoAt === null ? "none" : tidy(echoAt)}
                unit={asking || (!flying && echoAt === null) ? undefined : "ms"}
              />
            )}
          </Readouts>
        </>
      }
      controlColumns={sliders === 2 ? 2 : 1}
      controls={
        sliders > 0 || (timeOfFlight && !asking) || wanted ? (
          <>
            {turns && wall && (
              <Slider
                label="Wall angle"
                value={Math.round(deg(wall.angle))}
                onChange={(value) => moveThing(wallIndex, { angle: rad(value) })}
                min={turns[0]}
                max={turns[1]}
                step={1}
                format={(value) => `${tidy(value, 0)}°`}
                origin={0}
                tone="accent"
                disabled={frozen}
              />
            )}
            {slides && (
              <Slider
                label={door ? "Distance to the doorway" : "Distance"}
                value={Number(clamp(door ? things[0].x - sensorX : gap, dMin, dMax).toFixed(2))}
                onChange={(value) => (door ? change({ sensorX: things[0].x - value }) : moveThing(slid, { x: sensorX + value }))}
                min={dMin}
                max={dMax}
                step={0.01}
                unit="m"
                tone="accent"
                disabled={frozen}
              />
            )}
            {timeOfFlight && !asking && (
              <div className="sm:col-span-full">
                <Button onClick={send} disabled={flying}>
                  <Volume2 aria-hidden className="size-4" strokeWidth={2.5} /> {ping.state === "idle" ? "Send a click" : "Send another click"}
                </Button>
              </div>
            )}
            {wanted && (
              <div role="list" className="flex flex-wrap gap-2 sm:col-span-full" aria-label="Blind spots to find">
                {wanted.map((s) => {
                  const ok = found.includes(s);
                  return (
                    <span role="listitem" key={s} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold", ok ? "bg-green-soft text-green" : "bg-sunken text-ink-3")}>
                      {ok && <Check aria-hidden className="size-3.5" strokeWidth={3.25} />}
                      {SPOT_NAME[s]}
                      <span className="sr-only">{ok ? ", found" : ", not found yet"}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </>
        ) : undefined
      }
    >
      <World view={view} grid={false} scaleBar={false} padding={14} label={label}>
        <WorldScene world={world} grid={0.1} />
        {/* Before the prediction is locked in the cone is only a shape, so it lies under the things: it says nothing about what stops it. */}
        {asking && <Beams sensor={sensorAt} state={state} sonar={sonarOn} laser={laserOn} showRays={showRays} plain />}
        <ThingsArt things={things} clear={clear} />
        {/* Hard against the sensor there is no room for a fan of rays: the bounces would be drawn over the rover. */}
        {!asking && <Beams sensor={sensorAt} state={state} sonar={sonarOn} laser={laserOn} showRays={showRays && !state.spots.includes("too-close")} quiet={flying} />}
        <RoverGlyph pose={{ x: sensorX - BODY, y: 0, theta: 0 }} />
        {flying && <Wavefront sensor={sensorAt} rays={state.rays} travelled={ping.travelled} />}
        {draggable &&
          !frozen &&
          things.map((t, i) => {
            if (t.kind === "doorway") return null;
            const hold = holdOf(t);
            const grip = gripOf(t);
            return (
              <g key={t.id}>
              <Handle
                at={grip}
                label={`The ${THING_NAME[t.kind]}. Drag it, or use the arrow keys.`}
                tone="accent"
                r={t.kind === "post" ? 8 : 7}
                step={0.05}
                hint={!held.touched && i === (things.length > 1 ? Math.min(1, things.length - 1) : 0)}
                onDrag={(p) => moveThing(i, { x: snap(p.x + Math.sin(t.angle) * hold, 0.01), y: snap(p.y - Math.cos(t.angle) * hold, 0.01) })}
              />
              {t.kind === "post" && <ChairLegCap at={t} />}
              </g>
            );
          })}
      </World>
    </Stage>
  );
}

/** Kept with the probe so a lesson can say how wide the doorway is without repeating the number. */
export const DOORWAY_GAP = DOOR.gap;
