"use client";

import { Play } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";
import { useGate } from "@/components/lesson";
import { Box, Label, Line, Readout, Readouts, RoverGlyph, Stage, type Tone, World, WorldScene, useConst, useFrame, useRedraw, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { clamp, fmt } from "@/lib/math/vec";
import { DEFAULT_ROVER, PAYLOAD, type World as SimWorld } from "@/lib/sim";
import { LINE, LOADED_TOP_SPEED, type StopPartId, stopTimeline } from "./stop-model";

/** The strip of floor, m. The wall's face is at x = 0 and the rover drives toward it from the left. */
const FLOOR: SimWorld = {
  bounds: { minX: -0.78, maxX: 0.1, minY: -0.2, maxY: 0.2 },
  obstacles: [{ kind: "rect", x: 0.05, y: 0, w: 0.1, h: 0.4 }],
  start: { x: -0.6, y: 0, theta: 0 },
};
const VIEW = { x: [-0.8, 0.12] as [number, number], y: [-0.22, 0.22] as [number, number] };
/** The rover drives along this line, and the coloured band of what it covered sits above it, m. */
const PATH_Y = -0.05;
const BAND_Y = 0.112;
const BAND_H = 0.036;
/** The right-hand end of the time bar, s. The longest delay the sliders can make is 0.495 s. */
const SCALE = 0.5;
const TICKS = [0, 0.1, 0.2, 0.3, 0.4, 0.5];
/** The replay runs this many times slower than the rover, starting this long before the wall crosses the line, s. */
const SLOW = 10;
const LEAD = 0.04;
const HINT = "Move the Speed slider and the Median window slider to continue.";
/** Labels drawn over the floor are cut out of it in the floor's own colour. */
const onMat = { "--sunken": "var(--mat)" } as CSSProperties;

const PARTS: Record<StopPartId, { label: string; tone: Tone; fill: string }> = {
  reading: { label: "Waiting for the next reading", tone: "cyan", fill: "bg-cyan" },
  median: { label: "The median catching up", tone: "violet", fill: "bg-violet" },
  loop: { label: "Waiting for the loop's next check", tone: "accent", fill: "bg-accent" },
  braking: { label: "Braking", tone: "orange", fill: "bg-orange" },
};

/** The replay's clock, in the rover's own seconds since the wall crossed the line. */
class Replay {
  t = -LEAD;
  rewind() {
    this.t = -LEAD;
  }
  /** Move on by `dt` seconds of the learner's time. True once the run has got to `end`. */
  advance(dt: number, end: number): boolean {
    this.t = Math.min(end, this.t + dt / SLOW);
    return this.t >= end;
  }
}

/** Opens the step's gate. A component of its own, so the hook is only called inside a step. */
function GatePass({ done }: { done: boolean }) {
  const gate = useGate({ hint: HINT });
  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);
  return null;
}

/**
 * Where the time goes between the wall crossing the 0.30 m line and the rover standing still. The picture shows
 * the rover where it ends up, with the stretch of floor it covered after the line in four colours. The bar under
 * it is the same four parts as time. Both follow the sliders at once, and "Play slowly" runs it through.
 *
 *   <StopTimeline />
 */
export function StopTimeline() {
  const [speed, setSpeed] = useState(0.5);
  const [rate, setRate] = useState(20);
  const [size, setSize] = useState(5);
  const [loaded, setLoaded] = useState(false);
  const [moved, setMoved] = useState({ speed: false, window: false });
  const [playing, setPlaying] = useState(false);
  const replay = useConst(() => new Replay());
  const redraw = useRedraw();
  const reduced = useReducedMotion();

  const model = stopTimeline({ speed, rate, window: size, loaded });
  // Not playing, the picture is the end of the run: the rover standing still.
  const t = playing ? replay.t : model.total;
  const covered = (from: number, seconds: number) => clamp(t - from, 0, seconds);
  const front = -LINE + speed * Math.min(t, model.total);
  const done = t >= model.total;

  useFrame((dt) => {
    if (replay.advance(dt, model.total)) setPlaying(false);
    redraw();
  }, playing);

  /** A change to the settings ends a replay: the picture goes back to following the sliders. */
  const change = (apply: () => void) => {
    setPlaying(false);
    apply();
  };
  const play = () => {
    replay.rewind();
    setPlaying(true);
  };

  const cm = fmt(model.distance * 100, 1);
  const label =
    `A strip of floor from above. The rover drives toward a wall at ${fmt(speed, 2)} metres a second. ` +
    `After the wall crosses the line ${fmt(LINE, 2)} metres away, the rover travels ${cm} centimetres more and stops ${fmt(model.gap, 2)} metres from the wall.`;

  return (
    <>
      <GatePass done={moved.speed && moved.window} />
      <Stage
        title="From the line to standing still"
        status={playing ? { tone: "accent", text: `${SLOW} times slower` } : null}
        aspect={2.1}
        aspectMobile={1.9}
        toolbar={
          reduced ? undefined : (
            <Button size="sm" variant="ghost" onClick={play} disabled={playing}>
              <Play className="size-4" strokeWidth={2.5} />
              Play slowly
            </Button>
          )
        }
        readouts={
          <>
            <div className="px-4 pt-3.5 pb-3 sm:px-5" data-stop-timeline>
              {/* A row, so the four parts always meet however their widths round. */}
              <div className="flex h-6 overflow-hidden rounded-xs bg-sunken" aria-hidden>
                {model.parts.map((part) => (
                  <span key={part.id} data-part={part.id} className={cn("h-full shrink-0", PARTS[part.id].fill)} style={{ width: `${(covered(part.from, part.seconds) / SCALE) * 100}%` }} />
                ))}
              </div>
              <div className="relative mt-1 h-4" aria-hidden>
                {TICKS.map((tick, i) => (
                  <span
                    key={tick}
                    className={cn("tabular absolute top-0 text-xs font-semibold whitespace-nowrap text-ink-3", i === 0 ? "" : i === TICKS.length - 1 ? "-translate-x-full" : "-translate-x-1/2")}
                    style={{ left: `${(tick / SCALE) * 100}%` }}
                  >
                    {tick === 0 ? "0" : `${fmt(tick, 1)} s`}
                  </span>
                ))}
              </div>
              <ul className="mt-3 grid gap-x-8 gap-y-1.5 sm:grid-cols-2">
                {model.parts.map((part) => (
                  <li key={part.id} className="flex items-baseline gap-2 text-sm">
                    <span className={cn("size-2.5 shrink-0 translate-y-px rounded-full", PARTS[part.id].fill)} />
                    <span className="min-w-0 font-semibold text-ink-2">{PARTS[part.id].label}</span>
                    <span className="tabular ml-auto shrink-0 pl-2 font-bold text-ink">{fmt(part.seconds, 3)} s</span>
                  </li>
                ))}
              </ul>
            </div>
            <Readouts className="border-t border-line">
              <Readout label="Delay" value={fmt(model.total, 3)} unit="s" />
              <Readout label="Past the line" value={cm} unit="cm" />
              <Readout label="From the wall" value={fmt(model.gap, 2)} unit="m" />
            </Readouts>
          </>
        }
        controls={
          <>
            <Slider label="Speed" value={speed} onChange={(v) => change(() => (setSpeed(v), setMoved((m) => ({ ...m, speed: true }))))} min={0.1} max={loaded ? LOADED_TOP_SPEED : 0.5} step={0.01} unit="m/s" tone="accent" />
            <Slider
              label="Median window"
              value={size}
              onChange={(v) => change(() => (setSize(v), setMoved((m) => ({ ...m, window: true }))))}
              min={1}
              max={15}
              step={2}
              format={(v) => (v === 1 ? "1 reading" : `${v} readings`)}
              tone="violet"
            />
            <Slider label="Readings each second" value={rate} onChange={(v) => change(() => setRate(v))} min={5} max={50} step={5} tone="cyan" />
            <Switch
              label="Package on"
              checked={loaded}
              onChange={(on) =>
                change(() => {
                  setLoaded(on);
                  // Loaded, the rover cannot drive faster than this.
                  if (on) setSpeed((v) => Math.min(v, LOADED_TOP_SPEED));
                })
              }
            />
          </>
        }
        caption="Each wait is drawn at its average. In one run it can be anything from nothing to a full gap between readings, or between checks."
      >
        <World view={VIEW} grid={false} scaleBar={false} label={label}>
          <g style={onMat}>
            <WorldScene world={FLOOR} />
            <Line a={{ x: -LINE, y: FLOOR.bounds.minY }} b={{ x: -LINE, y: FLOOR.bounds.maxY }} tone="yellow" width={4} />
            <Label at={{ x: -LINE, y: -0.172 }} dx={-8} anchor="end" tone="ink-2">
              {fmt(LINE, 2)} m from the wall
            </Label>
            {model.parts.map((part) => {
              const length = speed * covered(part.from, part.seconds);
              if (length <= 0) return null;
              return <Box key={part.id} center={{ x: -LINE + speed * part.from + length / 2, y: BAND_Y }} w={length} h={BAND_H} tone={PARTS[part.id].tone} fill={PARTS[part.id].tone} width={0} />;
            })}
            {front > -LINE && <Line a={{ x: front, y: PATH_Y }} b={{ x: front, y: BAND_Y - BAND_H / 2 }} tone="ink-3" width={1.5} />}
            {done && (
              <Label at={{ x: -LINE + model.distance / 2, y: BAND_Y }} dy={-17} tone="ink">
                {cm} cm
              </Label>
            )}
            <RoverGlyph pose={{ x: front - DEFAULT_ROVER.bodyRadius, y: PATH_Y, theta: 0 }} params={loaded ? { ...DEFAULT_ROVER, ...PAYLOAD } : DEFAULT_ROVER} />
          </g>
        </World>
      </Stage>
    </>
  );
}
