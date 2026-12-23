"use client";

import { type CSSProperties } from "react";
import { Label, Line, RoverGlyph, World, WorldScene, useWorld } from "@/components/stage";
import type { Pose, World as SimWorld } from "@/lib/sim";
import { type Cloud, type ParticleRun, fan } from "./model";

/** What the cloud is doing this frame. `k` runs from 0 to 1 through a press being played. */
export type Showing = { did: "nothing" | "move" | "weigh" | "resample"; k: number };

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** The shorter way round from one heading to another. */
const turnTo = (from: number, to: number, k: number): number => {
  let d = to - from;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return from + d * k;
};

/** One small arrowhead, as a piece of an SVG path: a guess at this pixel, facing this way. */
function head(x: number, y: number, theta: number, size: number): string {
  const c = Math.cos(theta);
  const s = -Math.sin(theta);
  const tipX = x + c * size;
  const tipY = y + s * size;
  const backX = x - c * size * 0.7;
  const backY = y - s * size * 0.7;
  const wing = size * 0.62;
  return `M${tipX.toFixed(1)} ${tipY.toFixed(1)}L${(backX - s * wing).toFixed(1)} ${(backY + c * wing).toFixed(1)}L${(backX + s * wing).toFixed(1)} ${(backY - c * wing).toFixed(1)}Z`;
}

const ring = (x: number, y: number, r: number): string => `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0Z`;

/**
 * Every guess as an arrowhead, and after a weigh a disc on each whose area follows its weight. The whole cloud is
 * three paths, however many guesses there are, so a press can be played frame by frame.
 */
function Guesses({ run, showing }: { run: ParticleRun; showing: Showing }) {
  const w = useWorld();
  const p = run.particles;
  const n = p.n;
  const size = Math.max(3.2, Math.min(5.5, w.s(0.022)));
  const k = smooth(showing.k);
  const weighed = run.next === "resample";
  const resampled = run.next === "move" && run.round > 0;
  const arriving = showing.did === "resample" && showing.k < 1;

  // Where each guess is drawn: where it is, plus its place in the fan if it is one of several copies.
  const spot = (cloud: Cloud, i: number, fanned: number) => {
    const offset = fanned > 0 ? fan(run.copy[i]) : { x: 0, y: 0 };
    return { x: cloud.x[i] + offset.x * fanned, y: cloud.y[i] + offset.y * fanned, theta: cloud.theta[i] };
  };

  let kept = "";
  let dropped = "";
  let fresh = "";
  let discs = "";
  const top = Math.max(run.heaviest, 1e-9);
  const most = Math.max(7, Math.min(13, w.s(0.05)));

  if (arriving) {
    // The old cloud fades where nothing was copied; each new guess leaves its parent for its place in the fan.
    const copied = new Uint8Array(n);
    for (let m = 0; m < n; m++) if (run.parents[m] >= 0) copied[run.parents[m]] = 1;
    for (let i = 0; i < n; i++) if (!copied[i]) dropped += head(w.x(run.from.x[i]), w.y(run.from.y[i]), run.from.theta[i], size);
    for (let m = 0; m < n; m++) {
      const at = spot(p, m, k);
      if (run.parents[m] < 0) fresh += head(w.x(at.x), w.y(at.y), at.theta, size);
      else kept += head(w.x(at.x), w.y(at.y), at.theta, size);
    }
  } else if (showing.did === "move" && showing.k < 1) {
    // From where it stood (in its fan, after a resample) to where the wheels and its wobble put it.
    const fanned = run.round > 0 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const a = { x: run.from.x[i] + (fanned ? fan(run.copy[i]).x : 0), y: run.from.y[i] + (fanned ? fan(run.copy[i]).y : 0) };
      kept += head(w.x(a.x + (p.x[i] - a.x) * k), w.y(a.y + (p.y[i] - a.y) * k), turnTo(run.from.theta[i], p.theta[i], k), size);
    }
  } else {
    for (let i = 0; i < n; i++) {
      const at = spot(p, i, resampled ? 1 : 0);
      if (resampled && run.parents[i] < 0) fresh += head(w.x(at.x), w.y(at.y), at.theta, size);
      else kept += head(w.x(at.x), w.y(at.y), at.theta, size);
    }
  }
  if (weighed) {
    const grow = showing.did === "weigh" ? k : 1;
    for (let i = 0; i < n; i++) {
      const r = most * Math.sqrt(p.weight[i] / top) * grow;
      if (r > 0.6) discs += ring(w.x(p.x[i]), w.y(p.y[i]), r);
    }
  }
  return (
    <g>
      {discs && <path d={discs} fill="var(--violet)" fillOpacity={0.28} stroke="var(--violet)" strokeWidth={1} strokeOpacity={0.7} />}
      {dropped && <path d={dropped} fill="var(--violet)" opacity={0.75 * (1 - k)} />}
      {kept && <path d={kept} fill="var(--violet)" opacity={0.75} />}
      {fresh && <path d={fresh} fill="var(--violet)" opacity={0.75 * (arriving ? k : 1)} />}
    </g>
  );
}

/** The real rover's scan, drawn in the room once the rover may be seen. */
function ScanRays({ pose, scan, scored, count }: { pose: Pose; scan: number[]; scored: number[]; count: number }) {
  return (
    <g>
      {scored.map((i) => {
        const a = pose.theta + (i / count) * Math.PI * 2;
        return <Line key={i} a={pose} b={{ x: pose.x + Math.cos(a) * scan[i], y: pose.y + Math.sin(a) * scan[i] }} tone="cyan" width={1.5} opacity={0.55} />;
      })}
    </g>
  );
}

export type RoomProps = {
  world: SimWorld;
  run: ParticleRun;
  showing: Showing;
  /** The real rover is drawn. */
  found: boolean;
  label: string;
};

/** The room from above, the cloud of guesses, and the rover itself once the cloud has found it. */
export function Room({ world, run, showing, found, label }: RoomProps) {
  const b = world.bounds;
  const weighed = run.next === "resample";
  return (
    <World view={{ x: [b.minX, b.maxX], y: [b.minY, b.maxY] }} grid={false} scaleBar={false} padding={14} label={label}>
      <g style={{ "--sunken": "var(--mat)" } as CSSProperties}>
        <WorldScene world={world} />
        {world.obstacles.map((o, i) =>
          o.label && o.kind !== "wall" ? (
            <Label key={i} at={{ x: o.x, y: o.y }} dy={o.kind === "circle" ? -14 : 4} size="xs" tone="ink-2">
              {o.label}
            </Label>
          ) : null,
        )}
        <g style={{ opacity: found ? 1 : 0, transition: "opacity 300ms var(--ease-out)" }}>
          {found && weighed && run.scan && <ScanRays pose={run.rover.pose} scan={run.scan} scored={run.setup.beams} count={run.setup.scanner} />}
          <RoverGlyph pose={run.rover.pose} />
        </g>
        <Guesses run={run} showing={showing} />
      </g>
    </World>
  );
}

/**
 * "What the scanner sees": the rover's latest scan on its own, the rover at the middle facing up the picture,
 * because where it is in the room is the thing not known. The readings the guesses are scored against are bold.
 */
export function ScanDial({ scan, scored, maxRange, grow }: { scan: number[] | null; scored: number[]; maxRange: number; grow: number }) {
  const R = 46;
  const picked = new Set(scored);
  return (
    <svg viewBox="-56 -56 112 112" className="size-full" role="img" aria-label={scan ? `The rover's scan: ${scan.length} distances all round it, ${scored.length} of them used for scoring.` : "No scan yet."}>
      <circle r={R} fill="var(--mat)" stroke="var(--line-strong)" strokeWidth={1.5} />
      <circle r={R / 2} fill="none" stroke="var(--line)" strokeWidth={1} strokeDasharray="2 3" />
      {scan?.map((d, i) => {
        // Straight ahead is up the picture; readings go round anticlockwise, as the rover's do.
        const a = Math.PI / 2 + (i / scan.length) * Math.PI * 2;
        const r = (Math.min(d, maxRange) / maxRange) * R * grow;
        const x = Math.cos(a) * r;
        const y = -Math.sin(a) * r;
        const bold = picked.has(i);
        return (
          <g key={i} opacity={bold ? 1 : 0.4}>
            <line x1={0} y1={0} x2={x} y2={y} stroke="var(--cyan)" strokeWidth={bold ? 1.75 : 1} strokeLinecap="round" />
            <circle cx={x} cy={y} r={bold ? 2.4 : 1.4} fill="var(--cyan)" />
          </g>
        );
      })}
      <circle r={6.5} fill="var(--accent)" />
      <path d="M0 -10.5L3.2 -6.5L-3.2 -6.5Z" fill="var(--accent)" />
    </svg>
  );
}
