"use client";

import { type ReactNode, useEffect, useMemo, useState } from "react";
import { Handle, Readout, Readouts, RoverGlyph, Stage, type StageStatus, type View, World, WorldScene } from "@/components/stage";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { resolveScene, roverParams, roverView } from "@/lib/python/scenes";
import type { RoverScene, SceneInput } from "@/lib/python/types";
import type { Pose } from "@/lib/sim";
import { GatePass } from "./motor-bench/gate-pass";
import { usePrediction } from "./prediction";
import { Rays, ReadingList, Ring } from "./scan-view/art";
import { Scanner, apart, beamAt, bearing, direction, nearest, shown } from "./scan-view/model";
import { type ScanAutopilot, ScanGrid } from "./scan-view/scan-grid";

export type { ScanAutopilot } from "./scan-view/scan-grid";

export type ScanViewReadout = "front" | "left" | "right" | "behind" | "nearest";

export type ScanViewAsk = {
  /** What to find: "Tap the reading that points at the doorway". */
  prompt: string;
  /** Where it is, degrees round from straight ahead in the rover's frame, with the rover where the scene starts it. */
  angle: number;
  /** How far off a tap may be and still count, degrees. */
  within: number;
  /** The spot in the room the question is about, m. Give it when the rover can be moved, so the answer moves with it. */
  at?: { x: number; y: number };
};

export type ScanViewGate =
  /** A reading within `within` degrees of `angle` (in the rover's frame, at its start) has been tapped. */
  | { type: "tapped"; angle: number; within: number; at?: { x: number; y: number } }
  /** The rover has been moved or turned; with `poses`, every one of them has been looked at. */
  | { type: "moved" }
  /** Grid mode: the rover has wandered to the end of its time. */
  | { type: "ran" };

export type ScanViewProps = {
  /**
   * "readings" (the default): a ring of readings the learner taps, drawn three ways. "grid": the rover wanders the room
   * by itself over an empty grid, scanning once a second, and the cell each reading ends in is marked.
   */
  mode?: "readings" | "grid";
  /** The room, exactly as a code lab takes it: a scene name or an override object. */
  scene: SceneInput;
  /** Readings in the ring. Defaults to the scene's scanner, or 36 (10° apart). */
  beams?: number;
  /** Let the learner drag the rover and turn it. Defaults to true; always off with `poses`. */
  draggableRover?: boolean;
  /** Which of the three pictures of the same readings to show. Defaults to all three. */
  views?: ("rays" | "ring" | "list")[];
  /** Spread of the wobble in each reading, m. Defaults to 0.01 (in grid mode, to the scene's own). */
  noise?: number;
  /** Grid mode: how the lesson drives the rover. Defaults to the careful wander of lesson 7.3. */
  autopilot?: ScanAutopilot;
  /** Grid mode: how long the rover wanders, s. Defaults to 30. */
  duration?: number;
  /** Fixed moments to step through with buttons, in place of dragging. */
  poses?: { label: string; x: number; y: number; theta: number }[];
  /** The part of a long room to show. Defaults to the scene's own view. */
  view?: { x: [number, number]; y: [number, number] };
  /** Readings to show as numbers under the picture. "front" is the front distance sensor, robot.range(). */
  readouts?: ScanViewReadout[];
  ask?: ScanViewAsk;
  gate?: ScanViewGate;
  title?: string;
  caption?: ReactNode;
};

const rad = (degrees: number) => (degrees * Math.PI) / 180;
const deg = (radians: number) => (radians * 180) / Math.PI;
/** How far ahead of the rover's centre the handle that turns it sits, m. */
const NOSE = 0.17;

/**
 * A 360° scanner as a picture, a row of bars and a list: which reading points where.
 * The rover stands in a room with a ray for each reading; tap a ray, a bar or a list entry and the same reading
 * lights up in all three.
 *
 *   <ScanView scene="scan-room" ask={{ prompt: "Tap the reading that points at the doorway", angle: 270, within: 15 }}
 *     gate={{ type: "tapped", angle: 270, within: 15 }} />
 *
 * Inside a <PredictPanel> glass stays out of the picture until the learner has committed, as it does for the scanner.
 *
 * With mode="grid" the rover wanders by itself and its scans fill in a map (lesson 8.1):
 *
 *   <ScanView mode="grid" scene="plan-flat" gate={{ type: "ran" }} />
 */
export function ScanView(props: ScanViewProps) {
  if (props.mode === "grid") {
    const { scene, beams, noise, autopilot, duration, view, gate, title, caption } = props;
    return <ScanGrid scene={scene} beams={beams} noise={noise} autopilot={autopilot} duration={duration} view={view} gate={gate?.type === "ran" ? gate : undefined} title={title} caption={caption} />;
  }
  return <ScanReadings {...props} />;
}

function ScanReadings({ scene: sceneInput, beams: beamCount, draggableRover = true, views = ["rays", "ring", "list"], noise = 0.01, poses, view: viewInput, readouts = [], ask, gate, title = "Scan", caption }: ScanViewProps) {
  const sceneKey = JSON.stringify(sceneInput);
  const scene = useMemo(() => resolveScene("rover", JSON.parse(sceneKey) as SceneInput) as RoverScene, [sceneKey]);
  const count = beamCount ?? (scene.scanner && scene.scanner > 0 ? scene.scanner : 36);
  const scanner = useMemo(() => new Scanner(scene, roverParams(scene), count, noise), [scene, count, noise]);
  const prediction = usePrediction();
  const asking = prediction.managed && prediction.phase === "predict";
  const { managed, phase, finish } = prediction;
  useEffect(() => {
    if (managed && phase === "running") finish();
  }, [managed, phase, finish]);

  const start = scene.world.start;
  const [free, setFree] = useState<Pose>(start);
  const [moment, setMoment] = useState(0);
  const [seen, setSeen] = useState<number[]>([0]);
  const [moved, setMoved] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [hit, setHit] = useState(false);

  const pose: Pose = poses ? poses[moment] : free;
  const scan = scanner.at(pose);
  const canDrag = draggableRover && !poses && !asking;

  // Where the question's answer is, as the rover sees it now. With no spot given it is the direction from the
  // start, carried to a point a short way along it, so that it stays put in the room when the rover moves.
  const target = ask ?? (gate?.type === "tapped" ? gate : null);
  const spot = useMemo(() => {
    if (!target) return null;
    if (target.at) return target.at;
    const a = start.theta + rad(target.angle);
    const reach = Math.min(1, scanner.at(start).beams[beamAt(target.angle, count)].distance);
    return { x: start.x + Math.cos(a) * reach, y: start.y + Math.sin(a) * reach };
  }, [target, start, scanner, count]);
  const wanted = spot ? bearing(pose, spot) : null;

  const pick = (index: number) => {
    setPicked(index);
    if (target && wanted !== null && apart(scan.beams[index].angle, wanted) <= target.within + 1e-6) setHit(true);
  };
  const found = hit && picked !== null && wanted !== null && target !== null && apart(scan.beams[picked].angle, wanted) <= target.within + 1e-6;

  const move = (next: Pose) => {
    setFree(next);
    setMoved(true);
  };

  const view: View = viewInput ?? roverView(scene);
  // Glass is out of sight until a prediction about it has been made: the scanner cannot see it, and nor can the learner.
  const drawn = useMemo(() => (asking ? { ...scene.world, obstacles: scene.world.obstacles.filter((o) => o.glass !== true) } : scene.world), [asking, scene]);

  const chosen = picked === null ? null : scan.beams[picked];
  const near = nearest(scan.beams);
  const at = (angle: number) => scan.beams[beamAt(angle, count)];
  const side = (name: string, angle: number) => <Readout key={name} label={`Reading ${name}`} value={shown(at(angle).distance)} unit="m" code={`scan[${at(angle).index}]`} tone="cyan" />;

  let done = false;
  let hint = "";
  if (gate?.type === "tapped") {
    done = hit;
    hint = ask?.prompt ?? "Tap the right reading.";
  } else if (gate?.type === "moved") {
    done = poses ? seen.length >= poses.length : moved;
    hint = poses ? "Look at every moment." : "Move or turn the rover.";
  }

  const status: StageStatus | null = asking ? null : target && found ? { tone: "green", text: "Found it" } : target && picked !== null && !hit ? { tone: "ink", text: "Not that one" } : null;

  const showRays = views.includes("rays");
  const showRing = views.includes("ring");
  const showList = views.includes("list");
  const spanX = view.x[1] - view.x[0];
  const spanY = view.y[1] - view.y[0];
  const shape = Math.min(2.8, Math.max(1.15, spanX / spanY));
  // The bars take a strip a quarter as tall as the stage is wide (more of it on a phone).
  const aspect = showRing ? 1 / (1 / shape + 0.26) : shape;
  const aspectMobile = showRing ? 1 / (1 / Math.min(shape, 1.5) + 0.4) : Math.min(shape, 1.5);
  const label = `${scene.title}, seen from above, with the rover at ${pose.x.toFixed(2)}, ${pose.y.toFixed(2)} facing ${Math.round(((deg(pose.theta) % 360) + 360) % 360)} degrees. ${count} rays leave its centre, one for each reading of its scanner.${
    near ? ` The nearest thing is ${shown(near.distance)} metres away, ${direction(near.angle)}.` : ""
  }`;

  let sentence: ReactNode;
  if (chosen) {
    sentence = (
      <>
        <code>scan[{chosen.index}]</code> is {shown(chosen.distance)} m{chosen.hit ? "" : ": nothing in reach"}. It points {chosen.angle === 0 ? "" : `${Math.round(chosen.angle)}° round from straight ahead: `}
        {direction(chosen.angle)}.
      </>
    );
  } else if (asking) {
    // Nothing can be tapped until the prediction is in, so do not invite it.
    sentence = "Predict first. Then tap a ray to see which reading it is.";
  } else {
    sentence = showList ? "Tap a ray, a bar or a number: the same reading lights up in all of them." : showRing ? "Tap a ray or a bar to see which reading it is." : "Tap a ray to see which reading it is.";
  }

  return (
    <Stage
      title={title}
      status={status}
      aspect={aspect}
      aspectMobile={aspectMobile}
      caption={caption}
      controlColumns={1}
      readouts={
        <>
          {gate && <GatePass hint={hint} done={done} />}
          {readouts.length > 0 && (
            <Readouts>
              {readouts.map((name) =>
                name === "front" ? (
                  <Readout key={name} label="Front sensor" value={shown(scan.front)} unit="m" code="robot.range()" tone="cyan" />
                ) : name === "left" ? (
                  side("to the left", 90)
                ) : name === "right" ? (
                  side("to the right", 270)
                ) : name === "behind" ? (
                  side("behind", 180)
                ) : (
                  <Readout key={name} label="Nearest reading" value={near ? shown(near.distance) : "–"} unit="m" code={near ? `scan[${near.index}]` : undefined} tone="cyan" />
                ),
              )}
            </Readouts>
          )}
        </>
      }
      controls={
        <div className="flex flex-col gap-3">
          {poses && (
            <Segmented
              aria-label="Moment"
              value={String(moment)}
              onChange={(value) => {
                const next = Number(value);
                setMoment(next);
                setSeen((list) => (list.includes(next) ? list : [...list, next]));
              }}
              options={poses.map((p, i) => ({ value: String(i), label: p.label }))}
              className="flex w-full sm:inline-flex sm:w-auto sm:self-start [&>button]:flex-1 [&>button]:px-1.5 sm:[&>button]:flex-none sm:[&>button]:px-3.5"
            />
          )}
          {ask && !asking && <p className={cn("m-0 text-sm font-bold", found ? "text-green" : "text-ink")}>{found ? "Found it." : ask.prompt}</p>}
          {showList && <ReadingList beams={scan.beams} picked={picked} found={found} onPick={pick} disabled={asking} />}
          <p className="m-0 min-h-10 text-sm text-ink-2 [&_code]:rounded-sm [&_code]:bg-sunken [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.8125rem] [&_code]:font-semibold [&_code]:text-ink">
            {sentence}
            {showList && readouts.includes("front") && (
              <>
                {" "}
                Scan readings start at the rover&rsquo;s centre; <code>robot.range()</code> starts at the front of its body.
              </>
            )}
          </p>
        </div>
      }
    >
      <div className="absolute inset-0 flex flex-col">
        <div className="relative min-h-0 basis-0" style={{ flexGrow: showRing ? 100 / shape : 1 }}>
          <World
            view={view}
            grid={false}
            scaleBar={false}
            padding={12}
            label={label}
            cursor="pointer"
            onPointer={(point, at) => {
              // A tap anywhere picks the reading that points that way; a tap on the rover is for moving it.
              if (at !== "down" || asking || !showRays) return;
              if (Math.hypot(point.x - pose.x, point.y - pose.y) < 0.14) return;
              pick(beamAt(bearing(pose, point), count));
            }}
          >
            <WorldScene world={drawn} grid={scene.grid ?? 0.1} />
            {showRays && <Rays from={pose} beams={scan.beams} picked={picked} found={found} />}
            <RoverGlyph pose={pose} />
            {canDrag && (
              <>
                <Handle
                  at={pose}
                  label="The rover. Drag it, or use the arrow keys."
                  tone="accent"
                  r={5}
                  step={0.05}
                  hint={!moved}
                  onDrag={(p) => {
                    const next = { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 };
                    if (scanner.fits(next)) move({ ...pose, ...next });
                  }}
                />
                <Handle
                  at={{ x: pose.x + Math.cos(pose.theta) * NOSE, y: pose.y + Math.sin(pose.theta) * NOSE }}
                  label="The way the rover faces. Drag it round the rover, or use the arrow keys."
                  tone="accent"
                  shape="diamond"
                  r={7}
                  step={0.02}
                  onDrag={(p) => move({ ...pose, theta: rad(Math.round(deg(Math.atan2(p.y - pose.y, p.x - pose.x)))) })}
                />
              </>
            )}
          </World>
        </div>
        {showRing && (
          <div className="relative min-h-0 basis-0 border-t-2 border-line" style={{ flexGrow: 26 }}>
            <Ring beams={scan.beams} reach={scan.reach} picked={picked} found={found} onPick={pick} />
          </div>
        )}
      </div>
    </Stage>
  );
}
