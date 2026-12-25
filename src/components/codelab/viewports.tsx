"use client";

import { Bot } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { cn } from "@/lib/cn";
import { ArmGlyph, Box, Disc, Dot, Label, Path, Plot, type PlotSeries, RoverGlyph, Trail, World, useFrame, useRedraw, useWorld } from "@/components/stage";
import { type Vec2, fmt } from "@/lib/math/vec";
import { type ArmScene, type MotorScene, type PlotSample, type Recording, type RoverSample, type RoverScene, type Scene, countUntil, isBench, motorShown, roverParams, roverView, trailPieces } from "@/lib/python";
import { benchOf } from "@/lib/python/arm-bench";
import { restingMounted } from "@/lib/python/arm-rover";
import { handOf } from "@/lib/sim/bench-arm";
import { parkedAt } from "@/lib/sim/stations";
import { DEFAULT_MOTOR, Rover, compileWorld, forwardKinematics, robotToWorld, softWorld, ultrasonic, worldAt } from "@/lib/sim";
import { RangeBeam, SoundCone } from "./beams";
import { BenchView } from "./bench";
import { BeliefGhost, DrawnClouds, DrawnGrids, DrawnRoutes, PlacedDots } from "./belief";
import { type Ghost, type LabController, useLab, useLabFrame } from "./controller";
import { floorCover, shareBy } from "./cover";
import { BeepMark, Checkpoints, CoverTint, Drops, FallingBoxes, GoalNames, Items, StoolSeats } from "./floor";
import { ArmTop, DockNames, PackageTop, Room } from "./building";
import { MountedArmPanel } from "./mounted-arm";
import type { Playback } from "./playback";
import { ghostSignal, ghostTake, ghostTrail } from "./ghosts";
import { LiftPicture } from "./lift";

/* -------------------------------------------------------------------------- */
/*  Rover                                                                     */
/* -------------------------------------------------------------------------- */

/** A small cross where the rover ran into something. */
function HitMark({ at }: { at: Vec2 }) {
  const w = useWorld();
  const x = w.x(at.x);
  const y = w.y(at.y);
  return (
    <g stroke="var(--red)" strokeWidth={2.5} strokeLinecap="round" aria-hidden>
      <line x1={x - 5} y1={y - 5} x2={x + 5} y2={y + 5} />
      <line x1={x - 5} y1={y + 5} x2={x + 5} y2={y - 5} />
    </g>
  );
}

/** The status light on top of the rover. Its colour is the program's own data, not a design colour. */
function Led({ at, color }: { at: Vec2; color: [number, number, number] }) {
  const w = useWorld();
  const channel = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255);
  return <circle cx={w.x(at.x)} cy={w.y(at.y)} r={Math.max(3, w.s(0.022))} fill={`rgb(${channel(color[0])} ${channel(color[1])} ${channel(color[2])})`} stroke="var(--ink)" strokeWidth={1.5} />;
}

function ScanPoints({ scan, rangeMax }: { scan: { x: number; y: number; theta: number; d: number[] }; rangeMax: number }) {
  const w = useWorld();
  const n = scan.d.length;
  return (
    <g aria-hidden>
      {scan.d.map((d, i) => {
        if (d >= rangeMax - 1e-3) return null;
        const a = scan.theta + (i * 2 * Math.PI) / n;
        const px = w.x(scan.x + d * Math.cos(a));
        const py = w.y(scan.y + d * Math.sin(a));
        return (
          <g key={i}>
            <line x1={w.x(scan.x)} y1={w.y(scan.y)} x2={px} y2={py} stroke="var(--cyan)" strokeWidth={1} opacity={0.22} />
            <circle cx={px} cy={py} r={2.25} fill="var(--cyan)" />
          </g>
        );
      })}
    </g>
  );
}

/** What the distance sensor reads from the start pose, before anything has run. */
const idleRanges = new WeakMap<RoverScene, number>();
function idleRange(scene: RoverScene): number {
  let range = idleRanges.get(scene);
  if (range === undefined) {
    range = new Rover(scene.world, roverParams(scene)).range();
    idleRanges.set(scene, range);
  }
  return range;
}

/**
 * Which of the rover's sensors a program reads, as a short key for the lab's picture: "r" when it calls
 * robot.range(), "h" for robot.heading(). Give every piece of code the run will use (the toolbox's functions too).
 */
export function sensorsRead(...sources: string[]): string {
  // A call in a comment is not a call.
  const code = sources.join("\n").replace(/#.*$/gm, "");
  return (/\brobot\s*\.\s*range\b/.test(code) ? "r" : "") + (/\brobot\s*\.\s*heading\b/.test(code) ? "h" : "");
}

/**
 * What the picture shows of the rover's sensors. A sensor nobody reads is not drawn: the beam and the Range readout
 * appear for a program that calls robot.range() (in its text now, or in its last run), Heading for one that calls
 * robot.heading(). A scene's `show` settles either question outright.
 */
function sensorsShown(scene: RoverScene, lab: Playback, reads: string | undefined): { range: boolean; heading: boolean } {
  const used = lab.recording?.outcome?.used ?? [];
  return {
    range: scene.show?.range ?? (reads === undefined || reads.includes("r") || used.includes("range")),
    heading: scene.show?.heading ?? (reads?.includes("h") || used.includes("heading")),
  };
}

/** Earlier runs to draw faintly behind the one on screen: a lab's own, read fresh on every frame. */
type GhostSource = { readonly ghosts: Ghost[]; readonly shown: number; readonly emphasis: number | null };

/**
 * A trail longer than this many points shows only its newest part: a ten-minute run lays down some fifteen thousand,
 * and redrawing them all on every frame is what makes a long run stutter. Where the floor is tinted, the tint says
 * where the rover has been; the trail says where it has just come from.
 */
const TRAIL_POINTS = 6000;
/** Where the floor is tinted, the trail is only the last few metres: the tint is the record of the rest, and a scribble over it hides both. */
const TRAIL_POINTS_TINTED = 500;
/** The picture marks this many of the latest bumps. */
const HIT_MARKS = 12;
/** A beep is drawn for at least this long, s, so a short one is still seen at 1× speed. */
const BEEP_SHOWN = 0.35;

/** A rover being carried fades out where it was and in where it is set down, over this long each, s. */
const CARRY_FADE = 0.3;

/** How solidly the rover is drawn: all of it, but for the moment somebody picks it up. */
function carriedAway(recording: Recording | null, t: number): number {
  let shown = 1;
  for (const one of recording?.pickups ?? []) shown = Math.min(shown, Math.abs(t - one.t) / CARRY_FADE);
  return shown;
}

/** Whether the picture tints the floor the rover has covered: what the scene says, or else what the lab's checks ask for. */
const coverShown = (scene: RoverScene, cover: boolean | undefined): boolean => scene.show?.coverage ?? cover ?? false;

function RoverView({ lab, scene, reads, behind, over, cover }: { lab: Playback; scene: RoverScene; reads?: string; behind?: GhostSource; over?: ReactNode; cover?: boolean }) {
  useLabFrame(lab);
  const params = useMemo(() => roverParams(scene), [scene]);
  // Checkpoints are drawn here, as faint rings: the shared room would give each a target pad.
  const faint = useMemo(() => (scene.world.goals ?? []).filter((goal) => goal.faint), [scene]);
  const idle: RoverSample = { t: 0, pose: scene.world.start, left: 0, right: 0, cmdLeft: 0, cmdRight: 0, range: idleRange(scene), bumper: false, line: [] };

  const recording = lab.recording?.layout?.kind === "rover" ? lab.recording : null;
  const t = lab.t;
  const sample = recording?.rover(t) ?? idle;
  const reached = recording ? recording.goals.slice(0, countUntil(recording.goals, t)).map((goal) => goal.id) : [];
  // Every bump so far, up to a dozen: a vacuum bumps a hundred times in ten minutes, and a floor of crosses says nothing.
  const hitCount = recording ? countUntil(recording.hits, t) : 0;
  const hits = recording ? recording.hits.slice(Math.max(0, hitCount - HIT_MARKS), hitCount) : [];
  const led = recording && recording.leds.length > 0 ? recording.leds[countUntil(recording.leds, t) - 1] : undefined;
  const lastScan = recording && recording.scans.length > 0 ? recording.scans[countUntil(recording.scans, t) - 1] : undefined;
  const scan = lastScan && t - lastScan.t < 0.35 ? lastScan : undefined;
  const sensor = robotToWorld(sample.pose, { x: params.bodyRadius, y: 0 });
  const sees = sample.range < params.rangeMax - 1e-3;
  // Obstacles that move on a script are drawn where they have got to. A world without any comes back as it is.
  const moved = worldAt(scene.world, recording ? t : 0);
  const world = useMemo(() => (faint.length > 0 ? { ...moved, goals: (moved.goals ?? []).filter((goal) => !goal.faint) } : moved), [moved, faint]);
  const tinted = coverShown(scene, cover) && recording ? floorCover(recording, scene) : null;
  const lastBeep = recording && recording.beeps.length > 0 ? recording.beeps[countUntil(recording.beeps, t) - 1] : undefined;
  const beeping = lastBeep !== undefined && t - lastBeep.t < Math.max(BEEP_SHOWN, lastBeep.seconds);
  const fall = recording && recording.falls.length > 0 && recording.falls[0].t <= t + 1e-6 ? recording.falls[0] : undefined;
  const allTrail = recording ? recording.trailUntil(t) : [];
  const most = tinted ? TRAIL_POINTS_TINTED : TRAIL_POINTS;
  const trail = !scene.pen && allTrail.length > most ? allTrail.slice(allTrail.length - most) : allTrail;
  // A rover that was carried did not drive the way between: its trail stops there and starts again.
  const trails = recording && recording.pickups.length > 0 ? trailPieces(trail) : [trail];
  const solid = carriedAway(recording, t);
  const beam = sensorsShown(scene, lab, reads).range && solid === 1;
  // A sonar's sound is worked out again from where the rover is now. Only a room with moving things changes between frames.
  const sonar = beam && params.rangeModel === "sonar";
  const heard = useMemo(() => (sonar ? { solid: compileWorld(world), soft: softWorld(world) } : null), [sonar, world]);
  // The outlines a "trail-near" check compared the line with, known once the program has run.
  const outlines = recording?.outcome?.checks.flatMap((check) => (check.outline ? [check.outline] : [])) ?? [];
  // Chapter 11's rover: the arm on it, the package wherever it is, and which docks have done their work.
  const upArm = useMemo(() => restingMounted(scene), [scene]);
  const arm = recording?.mounted(t) ?? upArm;
  const docked = arm ? (scene.stations ?? []).filter((station) => parkedAt(station, sample.pose).docked || (station.id === "shelf" ? arm.package.place !== "shelf" : arm.package.place === "table")).map((station) => station.id) : [];
  const riding = arm !== null && (arm.package.place === "held" || arm.package.place === "rover" || arm.package.place === "falling");

  const picture = (
    <World view={roverView(scene)} grid={false} scaleBar={false} label={`Top view of the rover in ${scene.stations ? `“${scene.title}”` : `the scene “${scene.title}”`}.`}>
      <Room scene={scene} world={world} reached={reached} grid={scene.grid ?? 0.1} docked={docked} delivered={arm?.package.place === "table"} />
      {tinted && <CoverTint cover={tinted} t={t} />}
      <Drops world={scene.world} />
      <StoolSeats world={scene.world} />
      {recording && <DrawnGrids recording={recording} scene={scene} t={t} />}
      {arm ? !riding && <PackageTop at={arm.package} lost={arm.package.place === "floor"} raised={arm.package.place !== "floor"} /> : <Items items={scene.items} />}
      <Checkpoints goals={faint} reached={reached} />
      {scene.track && <StartLine at={scene.world.start} />}
      {/* Earlier runs, faint, under the one on screen. The one picked out in the row below is drawn boldly. */}
      {(behind?.ghosts ?? []).map((ghost) => {
        const take = ghostTake(ghost, behind?.shown ?? 0);
        if (take?.layout?.kind !== "rover") return null;
        const bold = ghost.run === behind?.emphasis;
        const trail = ghostTrail(take);
        return (
          <g key={ghost.run} data-lab-ghost={ghost.run}>
            <Path points={trail} tone={bold ? "ink" : "ink-3"} width={bold ? 2.25 : 1.5} opacity={bold ? 0.85 : 0.55} />
            {trail.length > 0 && <Dot at={trail[trail.length - 1]} r={bold ? 4 : 3} tone={bold ? "ink" : "ink-3"} />}
          </g>
        );
      })}
      {/* What the line was meant to follow, in the colour of plans, like paint on the floor under the line itself. */}
      {outlines.map((outline, i) => (
        <g key={i} data-lab-outline={outline.points.length}>
          <Path points={outline.points.map(([x, y]) => ({ x, y }))} closed={outline.closed} tone="violet" width={7} opacity={0.32} />
        </g>
      ))}
      {recording && <DrawnRoutes recording={recording} t={t} />}
      {!arm && recording && recording.routes.size > 0 && <GoalNames goals={world.goals ?? []} reached={reached} />}
      {recording &&
        (scene.pen ? (
          // Pen down: the whole path stays, as a line of ink.
          <g data-lab-pen>
            {trails.map((piece, i) => (
              <Path key={i} points={piece} tone="ink" width={3} />
            ))}
          </g>
        ) : (
          trails.map((piece, i) => <Trail key={i} points={piece} tone="accent" width={2.5} />)
        ))}
      {arm && <DockNames scene={scene} world={world} docked={docked} />}
      {scan && <ScanPoints scan={scan} rangeMax={params.rangeMax} />}
      {heard && <SoundCone from={sensor} cone={ultrasonic(heard.solid, { ...sensor, theta: sample.pose.theta }, { maxRange: params.rangeMax }, undefined, heard.soft)} />}
      {beam && !heard && <RangeBeam from={sensor} angle={sample.pose.theta} length={sample.range} spread={params.rangeBeam ?? 0} hit={sees} />}
      {hits.map((hit, i) => (
        <HitMark key={i} at={hit} />
      ))}
      {recording && <PlacedDots recording={recording} t={t} />}
      {recording && <DrawnClouds recording={recording} t={t} />}
      <g opacity={solid < 1 ? solid : undefined} data-lab-carried={solid < 1 ? "" : undefined}>
        <RoverGlyph pose={sample.pose} params={params} wheelSpeeds={{ left: sample.left, right: sample.right }} lineSensors={(scene.world.tapes?.length ?? 0) > 0} bumper={sample.bumper} />
        {led && led.r + led.g + led.b > 0 && <Led at={robotToWorld(sample.pose, { x: -params.bodyRadius * 0.42, y: 0 })} color={[led.r, led.g, led.b]} />}
        {arm && <ArmTop pose={sample.pose} arm={arm} radius={params.bodyRadius} />}
        {arm && riding && <PackageTop at={arm.package} />}
      </g>
      {/* Again over the rover, faintly: a cloud that has gathered on it tints it and does not hide it. */}
      {recording && <DrawnClouds recording={recording} t={t} faint />}
      {recording && <BeliefGhost recording={recording} t={t} params={params} />}
      {recording && <FallingBoxes world={scene.world} t={t} />}
      {beeping && <BeepMark at={sample.pose} radius={params.bodyRadius} />}
      {/* Over the edge: a red ring round the rover where it went down. */}
      {fall && (
        <g data-lab-fall={fall.t.toFixed(2)}>
          <Disc at={fall} radius={params.bodyRadius + 0.025} tone="red" width={3} />
        </g>
      )}
      {over}
    </World>
  );
  if (!arm) return picture;
  // The arm beside the building where there is room for both, and under it where there is not.
  return (
    <div className="@container/scene absolute inset-0">
      <div className="flex size-full flex-col @min-[35rem]/scene:flex-row">
        <div className="relative min-h-0 min-w-0 flex-1">{picture}</div>
        <MountedArmPanel
          scene={scene}
          recording={recording}
          t={t}
          arm={arm}
          sample={sample}
          className="h-(--arm-panel) shrink-0 border-t border-line @min-[35rem]/scene:h-auto @min-[35rem]/scene:w-[38%] @min-[35rem]/scene:max-w-80 @min-[35rem]/scene:border-l @min-[35rem]/scene:border-t-0"
        />
      </div>
    </div>
  );
}

/** Where laps are counted from: a bar across the tape at the place the rover starts. */
export function StartLine({ at }: { at: { x: number; y: number; theta: number } }) {
  const reach = 0.11;
  const nx = -Math.sin(at.theta);
  const ny = Math.cos(at.theta);
  const ends = [
    { x: at.x + nx * reach, y: at.y + ny * reach },
    { x: at.x - nx * reach, y: at.y - ny * reach },
  ];
  return (
    <g data-lab-start-line>
      <Path points={ends} tone="surface" width={5} />
      <Path points={ends} tone="ink" width={2.5} dashed />
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/*  Arm                                                                       */
/* -------------------------------------------------------------------------- */

function TargetMark({ at, radius, reached, label }: { at: Vec2; radius: number; reached: boolean; label?: string }) {
  const w = useWorld();
  const x = w.x(at.x);
  const y = w.y(at.y);
  const r = Math.max(7, w.s(radius));
  const tone = reached ? "var(--green)" : "var(--ink-2)";
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={reached ? "var(--green-soft)" : "var(--accent-soft)"} stroke={tone} strokeWidth={reached ? 2 : 1.5} strokeDasharray={reached ? undefined : "4 3"} />
      <path d={`M${x - 3.5} ${y}h7M${x} ${y - 3.5}v7`} stroke={tone} strokeWidth={1.5} strokeLinecap="round" />
      {label && (
        <text x={x} y={y - r - 7} textAnchor="middle" fill={tone} stroke="var(--sunken)" strokeWidth={3.5} paintOrder="stroke" className="pointer-events-none text-xs font-semibold">
          {label}
        </text>
      )}
    </g>
  );
}

/** The older arm, seen from above. Chapter 9's bench is `BenchView`. */
function ArmView({ lab, scene, over }: { lab: Playback; scene: ArmScene; over?: ReactNode }) {
  useLabFrame(lab);
  const recording = lab.recording?.layout?.kind === "arm" ? lab.recording : null;
  const t = lab.t;
  const sample = recording?.arm(t) ?? { t: 0, q: scene.start, gripper: 1, held: -1, objects: scene.objects.map((o) => ({ x: o.x, y: o.y })) };
  const points = forwardKinematics(sample.q, scene.links);
  const reach = scene.links.reduce((sum, length) => sum + length, 0);
  const reached = new Set(recording ? recording.goals.slice(0, countUntil(recording.goals, t)).map((goal) => goal.id) : []);

  return (
    <World view={scene.view} grid={0.1} label={`Top view of the arm in the scene “${scene.title}”.`}>
      {/* How far the arm can reach, and the plate it is bolted to. */}
      <Disc at={{ x: 0, y: 0 }} radius={reach} tone="ink-4" dashed="2 5" width={1.25} />
      <Box center={{ x: 0, y: 0 }} w={0.085} h={0.085} radius={5} tone="ink" fill="surface" width={1.75} />
      {scene.zones.map((zone) => {
        const filled = scene.objects.some((_, i) => sample.held !== i && sample.objects[i] && Math.hypot(sample.objects[i].x - zone.x, sample.objects[i].y - zone.y) <= zone.r);
        return (
          <g key={zone.id}>
            <Disc at={zone} radius={zone.r} tone={filled ? "green" : "ink-2"} fill="soft" dashed={filled ? undefined : "5 4"} width={filled ? 2 : 1.5} />
            {zone.label && (
              <Label at={{ x: zone.x, y: zone.y + zone.r }} dy={-10} tone={filled ? "green" : "ink-2"}>
                {zone.label}
              </Label>
            )}
          </g>
        );
      })}
      {scene.targets.map((target) => (
        <TargetMark key={target.id} at={target} radius={target.r} reached={reached.has(target.id)} label={target.label} />
      ))}
      <ArmGlyph points={points} gripper={sample.gripper} thickness={13} mount={false} />
      {scene.objects.map((object, i) => {
        const at = sample.objects[i] ?? object;
        return <Disc key={object.id} at={at} radius={object.r} tone={object.tone ?? "orange"} fill="soft" width={2} />;
      })}
      {over}
    </World>
  );
}

/* -------------------------------------------------------------------------- */
/*  Motor                                                                     */
/* -------------------------------------------------------------------------- */

const polar = (cx: number, cy: number, r: number, angle: number) => ({ x: cx + r * Math.cos(angle), y: cy - r * Math.sin(angle) });

/** The motor's shaft seen end-on. Angles are drawn the way the course measures them: 0 to the right, counter-clockwise positive. */
function Dial({ angle, scene }: { angle: number; scene: MotorScene }) {
  const position = scene.mode === "position";
  const weight = scene.visual === "weight";
  const cx = 60;
  const cy = weight ? 44 : 60;
  const R = weight ? 30 : 44;
  const tolerance = scene.tolerance ?? 0;
  const tip = polar(cx, cy, R - 9, angle);
  const target = polar(cx, cy, R + 7, scene.target);
  const targetIn = polar(cx, cy, R - 2, scene.target);
  const bandA = polar(cx, cy, R, scene.target - tolerance);
  const bandB = polar(cx, cy, R, scene.target + tolerance);
  // The weight hangs from a cord wound on the shaft, so it rises by (drum radius x angle).
  const cord = 13;
  const rest = 132;
  const weightY = Math.max(cy + R + 4, Math.min(146, rest - cord * angle));
  const targetY = rest - cord * scene.target;

  return (
    <svg viewBox={weight ? "0 0 120 164" : "0 0 120 120"} className="block size-full" role="img" aria-label={weight ? "The motor shaft lifting a weight." : "The motor shaft."}>
      {weight && (
        <g>
          <line x1={cx + cord} y1={cy} x2={cx + cord} y2={weightY} stroke="var(--ink-2)" strokeWidth={1.5} />
          <line x1={cx + cord - 16} x2={cx + cord + 16} y1={targetY + 7} y2={targetY + 7} stroke="var(--ink-3)" strokeWidth={1.5} strokeDasharray="4 3" />
          <rect x={cx + cord - 9} y={weightY} width={18} height={14} rx={3} fill="var(--orange-soft)" stroke="var(--orange)" strokeWidth={1.75} />
        </g>
      )}
      <circle cx={cx} cy={cy} r={R} fill="var(--surface)" stroke="var(--ink)" strokeWidth={2} />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        const outer = polar(cx, cy, R - 3, a);
        const inner = polar(cx, cy, R - (i % 3 === 0 ? 9 : 6), a);
        return <line key={i} x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y} stroke={i % 3 === 0 ? "var(--ink-3)" : "var(--ink-4)"} strokeWidth={1.5} strokeLinecap="round" />;
      })}
      {position && (
        <g>
          {tolerance > 0 && <path d={`M${cx} ${cy}L${bandA.x} ${bandA.y}A${R} ${R} 0 0 0 ${bandB.x} ${bandB.y}Z`} fill="var(--green-soft)" />}
          <line x1={targetIn.x} y1={targetIn.y} x2={target.x} y2={target.y} stroke="var(--ink-2)" strokeWidth={2.5} strokeLinecap="round" />
        </g>
      )}
      <line x1={cx} y1={cy} x2={tip.x} y2={tip.y} stroke="var(--accent)" strokeWidth={5} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={5.5} fill="var(--ink)" />
    </svg>
  );
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

function MotorView({ lab, scene, behind }: { lab: Playback; scene: MotorScene; behind?: GhostSource }) {
  useLabFrame(lab);
  const recording = lab.recording?.layout?.kind === "motor" ? lab.recording : null;
  const t = lab.t;
  const sample = recording?.motor(t) ?? { t: 0, angle: 0, speed: 0, input: 0 };
  const position = scene.mode === "position";
  const column = position ? 0 : 1;
  // A scene that says its angle another way (the lift: a height in centimetres) has its plot drawn that way.
  const shown = motorShown(scene);
  const k = shown?.scale ?? 1;
  const scaled = (points: PlotSample[]): PlotSample[] => (k === 1 ? points : points.map((point) => ({ t: point.t, y: point.y * k })));
  const target = scene.target * k;
  const tolerance = (scene.tolerance ?? 0) * k;
  const all = scaled(recording ? recording.motorSeries(column, recording.duration) : []);
  const drawn = scaled(recording ? recording.motorSeries(column, t) : []);
  let span = Math.max(scene.duration ?? 4, recording?.duration ?? 0);

  let lo = Math.min(0, target - tolerance);
  let hi = Math.max(0, target + tolerance);
  const fit = (points: { y: number }[]) => {
    for (const point of points) {
      if (point.y < lo) lo = point.y;
      if (point.y > hi) hi = point.y;
    }
  };
  fit(all);
  // Earlier runs, as thin grey lines under the one on screen. The axes hold all of them, so nothing jumps.
  const series: PlotSeries[] = [];
  for (const ghost of behind?.ghosts ?? []) {
    const take = ghostTake(ghost, behind?.shown ?? 0);
    if (take?.layout?.kind !== "motor") continue;
    const bold = ghost.run === behind?.emphasis;
    const points = scaled(ghostSignal(take, column));
    fit(points);
    span = Math.max(span, take.duration);
    series.push({ id: `ghost-${ghost.run}`, tone: bold ? "ink" : "ink-3", points, width: bold ? 2 : 1.25 });
  }
  const pad = (hi - lo || 1) * 0.14;
  series.push({ id: "signal", tone: "blue", points: drawn, width: 2.25 });
  const spool = scene.visual === "spool";
  const what = shown?.name ?? (position ? "angle" : "speed");
  const max = scene.params?.maxInput ?? DEFAULT_MOTOR.maxInput;

  return (
    <div className="absolute inset-0 flex items-stretch" data-lab-ghost-lines={series.length - 1}>
      {spool ? (
        // The lift is a scene of its own, on the stage's floor like the rover's rooms, and wider than a dial: it has a ruler to read.
        <div className="relative w-[40%] min-w-[9.25rem] max-w-[14rem] shrink-0 border-r border-line bg-stage">
          <LiftPicture angle={sample.angle} target={scene.target} drive={Math.min(1, Math.abs(sample.input) / max)} loaded={(scene.params?.load ?? 0) > 0} reached={recording !== null && Math.abs(sample.angle - scene.target) <= (scene.tolerance ?? 0)} />
        </div>
      ) : (
        <div className="flex w-[30%] min-w-[6.5rem] max-w-[12rem] shrink-0 items-center justify-center border-r border-line p-3">
          <Dial angle={sample.angle} scene={scene} />
        </div>
      )}
      <div className="relative min-w-0 flex-1">
        <Plot
          x={[0, span]}
          y={[lo - pad, hi + pad]}
          yLabel={shown ? `${capital(shown.name)} (${shown.unit})` : position ? "Angle (rad)" : "Speed (rad/s)"}
          series={series}
          lines={scene.targetLabel === false ? [] : [{ y: target, label: scene.targetLabel ?? "Target", tone: "ink-3" }]}
          bands={tolerance > 0 ? [{ from: target - tolerance, to: target + tolerance, tone: "green" }] : []}
          // What is still missing, for as long as it is missing: the space between the line and the target.
          areas={scene.shade && position ? [{ id: "gap", points: drawn, to: target, tone: "violet" }] : []}
          cursor={recording ? t : undefined}
          legend={false}
          label={`${shown ? capital(what) : `Shaft ${what}`} over time${scene.targetLabel === false ? "" : `, with ${scene.targetLabel ? `a line at ${scene.targetLabel}` : "the target"}`}${scene.shade && position ? ". The gap between the two is shaded" : ""}.`}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  A real robot                                                              */
/* -------------------------------------------------------------------------- */

function CommandBar({ label, value }: { label: string; value: number }) {
  const width = Math.min(1, Math.abs(value)) * 50;
  return (
    <div className="flex items-center gap-3">
      <span className="w-10 text-xs font-semibold text-ink-3">{label}</span>
      <div className="relative h-2.5 flex-1 rounded-full bg-line">
        <div className="absolute inset-y-0 left-1/2 w-px bg-ink-4" />
        <div className="absolute inset-y-0 rounded-full bg-orange" style={{ width: `${width}%`, left: value >= 0 ? "50%" : `${50 - width}%` }} />
      </div>
      <span className="tabular w-11 text-right text-xs font-bold text-ink">{fmt(value, 2)}</span>
    </div>
  );
}

function RobotView({ lab }: { lab: LabController }) {
  const redraw = useRedraw();
  const phase = useLab(lab, (l) => l.phase);
  const name = useLab(lab, (l) => l.robotName);
  // Commands and telemetry change without the lab's state changing, so poll them while a run is live.
  useFrame(redraw, phase === "live");
  const commands = lab.commands;
  const telemetry = phase === "live" ? (lab.config.hardware?.telemetry() ?? null) : null;
  const led = commands.led;
  const channel = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255);

  let status: ReactNode = "Press Run code to send your program's commands to the robot.";
  if (phase === "starting") status = "Getting ready.";
  if (phase === "live") status = "Your program is driving the robot. Stop is always one press away.";
  if (phase === "ended") status = "The run is over and the robot is stopped.";

  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-y-auto p-4">
      <div className="flex w-full max-w-[22rem] flex-col gap-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface text-ink ring-[1.5px] ring-line">
            <Bot className="size-5" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-ink">{name ?? "Robot"}</div>
            <div className="text-[0.8125rem] leading-snug text-ink-3">{status}</div>
          </div>
        </div>
        <div className="flex flex-col gap-2.5 rounded-lg bg-surface p-3.5 ring-[1.5px] ring-line">
          <CommandBar label="Left" value={commands.left} />
          <CommandBar label="Right" value={commands.right} />
          <div className="flex items-center gap-3 pt-0.5">
            <span className="w-10 text-xs font-semibold text-ink-3">Light</span>
            <span
              className={cn("size-4 rounded-full border-[1.5px] border-ink-3", !led && "bg-sunken")}
              style={led ? { backgroundColor: `rgb(${channel(led[0])} ${channel(led[1])} ${channel(led[2])})` } : undefined}
            />
            <span className="ml-auto text-xs font-semibold text-ink-3">Range</span>
            <span className="tabular w-14 text-right text-xs font-bold text-ink">{telemetry?.range != null ? `${fmt(telemetry.range, 2)} m` : "–"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Choosing one                                                              */
/* -------------------------------------------------------------------------- */

/** The picture for a lab: the scene before a run, the recording during and after one. Fills its (relative, sized) parent. */
/**
 * The lab's picture. `reads` is what `sensorsRead()` makes of the program as it stands: a rover's distance sensor is
 * drawn only for a program that reads it. Without `reads` the beam is always drawn.
 */
export function LabViewport({ lab, scene, reads, cover }: { lab: LabController; scene: Scene; reads?: string; /** Tint the floor the rover has covered: the lab has a `coverage` check. */ cover?: boolean }) {
  const target = useLab(lab, (l) => l.target);
  if (target === "hardware") return <RobotView lab={lab} />;
  return <ReplayViewport play={lab} scene={scene} reads={reads} behind={lab} cover={cover} />;
}

/**
 * The world replay: a scene with a recording played into it at the playback's time. The lab's own picture is this,
 * and so is the picture of every widget that replays a run. `behind` is earlier runs, drawn faintly; `over` is
 * drawn inside the world, on top of everything (a ring round a place, an author's pins).
 */
export function ReplayViewport({ play, scene, reads, behind, over, cover }: { play: Playback; scene: Scene; reads?: string; behind?: GhostSource; over?: ReactNode; cover?: boolean }) {
  if (scene.kind === "rover") return <RoverView lab={play} scene={scene} reads={reads} behind={behind} over={over} cover={cover} />;
  if (isBench(scene)) return <BenchView lab={play} scene={scene} behind={behind} over={over} />;
  if (scene.kind === "arm") return <ArmView lab={play} scene={scene} over={over} />;
  // A program about numbers has nothing to look at.
  if (scene.kind === "python") return null;
  return <MotorView lab={play} scene={scene} behind={behind} />;
}

/* -------------------------------------------------------------------------- */
/*  Live values for the header                                                */
/* -------------------------------------------------------------------------- */

function Value({ label, value, unit, tone, width, className }: { label: string; value: string; unit?: string; tone?: "cyan" | "blue" | "orange" | "green" | "red"; width: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline gap-1.5 whitespace-nowrap text-xs", className)}>
      <span className="inline-flex items-center gap-1.5 font-semibold text-ink-3">
        {tone && <span className={cn("size-2 translate-y-[-0.5px] rounded-full", tone === "cyan" && "bg-cyan", tone === "blue" && "bg-blue", tone === "orange" && "bg-orange", tone === "green" && "bg-green", tone === "red" && "bg-red")} />}
        {label}
      </span>
      {/* A steady width, so the label does not shuffle as the number changes. */}
      <span className="tabular inline-block font-bold text-ink" style={{ minWidth: `${width}ch` }}>
        {value}
        {unit && <span className="ml-0.5 font-semibold text-ink-3">{unit}</span>}
      </span>
    </span>
  );
}

/** A rover that crossed the line this long before its run ended is shown at the finish, s: it covers the moment the wheels take to stop. */
const FINISH_SECONDS = 1.5;

/** Two or three numbers that tie the picture to what the program can read. */
export function ViewportValues({ lab, scene, reads, cover }: { lab: LabController; scene: Scene; reads?: string; /** Show how much of the floor is covered: the lab has a `coverage` check. */ cover?: boolean }) {
  useLabFrame(lab);
  const t = lab.t;
  if (lab.target === "hardware") return null;
  const recording = lab.recording;
  if (scene.kind === "rover") {
    const sample = recording?.rover(t);
    const range = sample ? sample.range : idleRange(scene);
    const max = roverParams(scene).rangeMax;
    // A number the program never asks for is noise to someone reading the picture: each shows only once it is read.
    const shown = sensorsShown(scene, lab, reads);
    // The gyro's own number: the turn since the program started, which is what robot.heading() gives the program.
    const turned = (sample?.pose.theta ?? scene.world.start.theta) - scene.world.start.theta;
    if (scene.track) {
      // A track: the stopwatch is the number to watch. Each lap counts from the line, the first from a standing start.
      const laps = recording?.laps ?? [];
      const finished = countUntil(laps, t);
      const last = finished > 0 ? laps[finished - 1] : undefined;
      // A run that ends just past the line stays on the lap it finished, where the first moments of another would show.
      const atLine = last !== undefined && recording !== null && recording !== undefined && recording.done && t >= recording.duration - 1e-6 && recording.duration - last.t < FINISH_SECONDS;
      const lap = atLine ? last.lap : finished + 1;
      const seconds = atLine ? last.seconds : Math.max(0, t - (last?.t ?? 0));
      const par = scene.track.par;
      const before = atLine ? (finished > 1 ? laps[finished - 2] : undefined) : last;
      return (
        <>
          {before && <Value label={`Lap ${before.lap}`} value={before.seconds.toFixed(1)} unit="s" width={6} className="@max-xl/lab:hidden" />}
          <span data-lab-lap={lap} data-lab-lap-time={seconds.toFixed(1)} data-lab-lap-done={atLine ? "" : undefined} className="contents">
            <Value label={`Lap ${lap}`} value={seconds.toFixed(1)} unit="s" tone="blue" width={6} />
          </span>
          {par !== undefined && (
            <span data-lab-par={par} className="contents">
              <Value label="Par" value={par.toFixed(1)} unit="s" width={6} />
            </span>
          )}
        </>
      );
    }
    // The share of the floor covered, cut down to a whole percent as the check's own sentence cuts it: 79.6% is not yet 80%.
    const covered = coverShown(scene, cover) ? Math.floor((recording?.layout?.kind === "rover" ? shareBy(floorCover(recording, scene), t) : 0) * 100 + 1e-9) : null;
    return (
      <>
        {shown.heading && <Value label="Heading" value={fmt(turned, 2)} unit="rad" width={8} className="@max-md/lab:hidden" />}
        {shown.range && <Value label="Range" value={range >= max - 1e-3 ? "max" : fmt(range, 2)} unit={range < max - 1e-3 ? "m" : undefined} tone="cyan" width={6} className={covered !== null ? "@max-md/lab:hidden" : undefined} />}
        {covered !== null && (
          <span data-lab-covered={covered} className="contents">
            <Value label="Covered" value={`${covered}%`} tone="green" width={4} />
          </span>
        )}
      </>
    );
  }
  if (isBench(scene)) {
    const now = recording?.bench(t);
    const hand = handOf(now?.q ?? benchOf(scene).start);
    const place = <Value label="Hand" value={`${fmt(hand.x, 2)}, ${fmt(hand.y, 2)}`} unit="m" width={12} className={scene.feed ? "@max-xl/lab:hidden" : undefined} />;
    if (!scene.feed) return place;
    // With both counts of what went wrong there is no room left for the scene's name on a phone: see the lab's header.
    const crowded = now !== null && now !== undefined && now.wrong > 0 && now.dropped > 0;
    return (
      <>
        {place}
        <span data-lab-sorted={now?.sorted ?? 0} data-lab-wrong={now?.wrong ?? 0} data-lab-dropped={now?.dropped ?? 0} data-lab-crowded={crowded || undefined} className="contents">
          {now !== null && now !== undefined && now.wrong > 0 && <Value label="Wrong bin" value={String(now.wrong)} width={1} tone="red" />}
          {now !== null && now !== undefined && now.dropped > 0 && <Value label="Dropped" value={String(now.dropped)} width={1} tone="red" />}
          <Value label="Sorted" value={`${now?.sorted ?? 0} of ${scene.feed.count ?? 10}`} width={7} tone="green" />
        </span>
      </>
    );
  }
  if (scene.kind === "arm") {
    const q = recording?.arm(t)?.q ?? scene.start;
    const points = forwardKinematics(q, scene.links);
    const tip = points[points.length - 1];
    return <Value label="Tip" value={`${fmt(tip.x, 2)}, ${fmt(tip.y, 2)}`} unit="m" width={12} />;
  }
  if (scene.kind === "python") return null;
  const sample = recording?.motor(t) ?? { angle: 0, speed: 0, input: 0 };
  const max = scene.params?.maxInput ?? DEFAULT_MOTOR.maxInput;
  // The lift's angle is read as a height in centimetres, here as everywhere else in its lab.
  const shown = motorShown(scene);
  return (
    <>
      <Value label="Input" value={fmt(Math.max(-max, Math.min(max, sample.input)), 1)} unit="V" tone="orange" width={6} className="@max-md/lab:hidden" />
      {shown ? (
        <span data-lab-shown={fmt(sample.angle * shown.scale, 2)} className="contents">
          <Value label={capital(shown.name)} value={fmt(sample.angle * shown.scale, 2)} unit={shown.unit} tone="blue" width={8} />
        </span>
      ) : scene.mode === "position" ? (
        <Value label="Angle" value={fmt(sample.angle, 2)} unit="rad" tone="blue" width={8} />
      ) : (
        <Value label="Speed" value={fmt(sample.speed, 1)} unit="rad/s" tone="blue" width={10} />
      )}
    </>
  );
}
