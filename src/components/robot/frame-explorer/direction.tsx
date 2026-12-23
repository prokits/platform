import { AngleArc, Arrow, Dot, Line, useWorld } from "@/components/stage";
import { type Vec2 } from "@/lib/math/vec";
import { directionOf, tidy } from "./geometry";
import { type Clutter, type LabelRequest, besideSegment, keepInside, placeLabels, textSize } from "./labels";
import { PxLabel } from "./px-label";

export type Bounds = { minX: number; maxX: number; minY: number; maxY: number };

/** How far from the origin a line in direction (dx, dy) can run before it leaves the mat, less a little. */
function reach(bounds: Bounds, dx: number, dy: number): number {
  let t = Infinity;
  if (dx > 1e-9) t = Math.min(t, bounds.maxX / dx);
  else if (dx < -1e-9) t = Math.min(t, bounds.minX / dx);
  if (dy > 1e-9) t = Math.min(t, bounds.maxY / dy);
  else if (dy < -1e-9) t = Math.min(t, bounds.minY / dy);
  return Math.max(0, t - 0.05);
}

/**
 * Which way a point is from a rover at the origin facing along x: its share across and its share up, the quarter
 * of the floor it lies in, and the angle atan2 gives. A dashed line runs through the rover and the point to both
 * edges of the mat: every point on it has the same up ÷ across, and the hollow dot is the one opposite.
 */
export function Direction({ point, bounds }: { point: Vec2; bounds: Bounds }) {
  const w = useWorld();
  const origin = { x: 0, y: 0 };
  const corner = { x: point.x, y: 0 };
  const { across, up, angle } = directionOf(point);
  const length = Math.hypot(across, up);
  const ux = length > 0 ? across / length : 1;
  const uy = length > 0 ? up / length : 0;
  const ahead = reach(bounds, ux, uy);
  const behind = reach(bounds, -ux, -uy);
  const mirror = { x: -point.x, y: -point.y };

  const o = w.p(origin);
  const c = w.p(corner);
  const e = w.p(point);
  const rightward = across >= 0;
  const upward = up >= 0;
  const big = Math.abs(across) > 0.12 && Math.abs(up) > 0.12;
  const arc = Math.min(w.s(0.26), 44);
  const degrees = `${tidy((angle * 180) / Math.PI, 0)}°`;
  const acrossText = `across ${tidy(across)}`;
  const upText = `up ${tidy(up)}`;

  const tipX = w.p({ x: bounds.maxX - 0.06, y: 0 });
  const tipY = w.p({ x: 0, y: bounds.maxY - 0.06 });
  const clutter: Clutter = {
    width: w.width,
    height: w.height,
    segments: [
      { a: o, b: e },
      { a: o, b: c },
      { a: c, b: e },
      { a: w.p({ x: bounds.minX, y: 0 }), b: tipX, faint: true },
      { a: w.p({ x: 0, y: bounds.minY }), b: tipY, faint: true },
      { a: w.p({ x: -ux * behind, y: -uy * behind }), b: w.p({ x: ux * ahead, y: uy * ahead }), faint: true },
    ],
    circles: [
      { ...o, r: w.s(0.09) + 4 },
      { ...e, r: 13 },
      { ...w.p(mirror), r: 8 },
    ],
  };
  const requests: LabelRequest[] = [];
  if (Math.abs(across) >= 0.2) {
    const size = textSize(acrossText);
    requests.push({ key: "across", ...size, candidates: besideSegment(o, c, size, { toward: { x: 0, y: upward ? 1 : -1 }, ts: [0.55, 0.75, 0.35], gap: 8 }) });
  }
  if (Math.abs(up) >= 0.12) {
    const size = textSize(upText);
    const beyond = keepInside({ x: e.x, y: e.y + (upward ? -27 : 27) }, size, w);
    requests.push({ key: "up", ...size, candidates: [...besideSegment(c, e, size, { toward: { x: rightward ? 1 : -1, y: 0 }, gap: 8 }), beyond] });
  }
  if (length > 0.15) {
    const size = textSize(degrees);
    const mid = angle / 2;
    requests.push({
      key: "angle",
      ...size,
      candidates: [
        { x: o.x + (arc + 15) * Math.cos(mid), y: o.y - (arc + 15) * Math.sin(mid) },
        { x: o.x + (arc + 30) * Math.cos(mid), y: o.y - (arc + 30) * Math.sin(mid) },
        { x: o.x + arc + 8, y: o.y + (upward ? 14 : -14) },
      ],
    });
  }
  const places = placeLabels(requests, clutter);

  // The quarter the point is in, tinted out to the corner of the mat.
  const qx = w.x(rightward ? bounds.maxX : bounds.minX);
  const qy = w.y(upward ? bounds.maxY : bounds.minY);
  const inQuarter = across !== 0 && up !== 0;

  return (
    <g>
      {inQuarter && <rect x={Math.min(o.x, qx)} y={Math.min(o.y, qy)} width={Math.abs(qx - o.x)} height={Math.abs(qy - o.y)} fill="var(--accent)" opacity={0.07} />}
      {/* across runs along x, up along y; both are measured from the rover */}
      <Arrow from={{ x: bounds.minX + 0.05, y: 0 }} to={{ x: bounds.maxX - 0.06, y: 0 }} tone="ink-3" width={2} head={8} />
      <Arrow from={{ x: 0, y: bounds.minY + 0.05 }} to={{ x: 0, y: bounds.maxY - 0.06 }} tone="ink-3" width={2} head={8} />
      <text x={tipX.x - 4} y={tipX.y + 15} textAnchor="end" className="text-xs font-semibold italic" fill="var(--ink-3)">
        across
      </text>
      <text x={tipY.x + 9} y={tipY.y + 12} className="text-xs font-semibold italic" fill="var(--ink-3)">
        up
      </text>
      {/* every point on this line has the same up ÷ across */}
      {length > 0 && <Line a={{ x: -ux * behind, y: -uy * behind }} b={{ x: ux * ahead, y: uy * ahead }} tone="ink-3" width={2} dashed="1 6" />}
      {length > 0 && <Dot at={mirror} r={5.5} tone="ink-3" ring />}
      {big && <path d={`M${o.x} ${o.y}L${c.x} ${c.y}L${e.x} ${e.y}Z`} fill="var(--accent)" opacity={0.13} />}
      {big && <path d={`M${c.x - (rightward ? 10 : -10)} ${c.y}v${upward ? -10 : 10}h${rightward ? 10 : -10}`} fill="none" stroke="var(--ink-2)" strokeWidth={2} strokeLinejoin="round" />}
      <Line a={origin} b={corner} tone="ink-2" width={4} />
      <Line a={corner} b={point} tone="ink-2" width={4} />
      {length > 0.15 && Math.abs(angle) > 0.05 && <AngleArc at={origin} from={0} to={angle} radius={arc} tone="accent" />}
      <Arrow from={origin} to={point} tone="accent" width={4} head={12} />
      <PxLabel at={places.angle} tone="accent">
        {degrees}
      </PxLabel>
      <PxLabel at={places.across}>{acrossText}</PxLabel>
      <PxLabel at={places.up}>{upText}</PxLabel>
    </g>
  );
}
