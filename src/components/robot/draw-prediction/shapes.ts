import { type Vec2 } from "@/lib/math/vec";
import { type Pose, stepUnicycle } from "@/lib/sim/diffdrive";

/**
 * Ready-made paths a learner can choose instead of drawing one: the way to commit a prediction from a
 * keyboard or a screen reader, and the only way to say "it does not go anywhere".
 */
export type ShapeKind = "straight" | "curve-left" | "curve-right" | "circle-left" | "circle-right" | "square-left" | "square-right" | "spin";

export const SHAPES: { kind: ShapeKind; label: string }[] = [
  { kind: "straight", label: "Straight ahead" },
  { kind: "curve-left", label: "Curve to the left" },
  { kind: "curve-right", label: "Curve to the right" },
  { kind: "circle-left", label: "Circle to the left" },
  { kind: "circle-right", label: "Circle to the right" },
  { kind: "square-left", label: "Square to the left" },
  { kind: "square-right", label: "Square to the right" },
  { kind: "spin", label: "Spin on the spot" },
];

function arc(start: Pose, length: number, turn: number, pieces = 48): { points: Vec2[]; end: Pose } {
  const points: Vec2[] = [];
  let p = start;
  for (let i = 1; i <= pieces; i++) {
    p = stepUnicycle(start, 1, turn / length, (length * i) / pieces);
    points.push({ x: p.x, y: p.y });
  }
  return { points, end: p };
}

/**
 * The points of a shape that starts at `start` (the rover, facing its heading) and is `length` metres long.
 * A spin is a single point: the rover stays where it is.
 */
export function shapePoints(kind: ShapeKind, start: Pose, length: number): Vec2[] {
  const origin = { x: start.x, y: start.y };
  const side = kind.endsWith("right") ? -1 : 1;
  switch (kind) {
    case "spin":
      return [origin];
    case "straight":
      return [origin, ...arc(start, length, 0, 2).points];
    case "curve-left":
    case "curve-right":
      return [origin, ...arc(start, length, (side * Math.PI) / 2).points];
    case "circle-left":
    case "circle-right":
      return [origin, ...arc(start, length, side * Math.PI * 2, 72).points];
    case "square-left":
    case "square-right": {
      const points = [origin];
      let at = start;
      for (let i = 0; i < 4; i++) {
        const edge = arc(at, length / 4, 0, 2);
        points.push(...edge.points);
        at = { ...edge.end, theta: edge.end.theta + (side * Math.PI) / 2 };
      }
      return points;
    }
  }
}

/** The same shape at thumbnail size: points in a 0..1 box, y down, for a small picture on its button. */
export function shapeThumb(kind: ShapeKind): Vec2[] {
  if (kind === "spin") return [];
  const points = shapePoints(kind, { x: 0, y: 0, theta: Math.PI / 2 }, 1);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const span = Math.max(maxX - minX, maxY - minY, 1e-6);
  const padX = (span - (maxX - minX)) / 2;
  const padY = (span - (maxY - minY)) / 2;
  return points.map((p) => ({ x: (p.x - minX + padX) / span, y: 1 - (p.y - minY + padY) / span }));
}
