"use client";

import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { type Vec2 } from "@/lib/math/vec";
import { cn } from "@/lib/cn";

export type View = { x: [number, number]; y: [number, number] };

export type WorldApi = {
  /** Size of the viewport in CSS pixels. */
  width: number;
  height: number;
  /** Pixels per metre. */
  scale: number;
  /** World x (m) to pixel x. */
  x: (wx: number) => number;
  /** World y (m) to pixel y. World y points up; pixels go down. */
  y: (wy: number) => number;
  /** World length (m) to pixels. */
  s: (length: number) => number;
  /** World point to pixel point. */
  p: (point: Vec2) => Vec2;
  /** Mouse/touch position (clientX, clientY) to world coordinates. */
  toWorld: (clientX: number, clientY: number) => Vec2;
  /** The visible region in metres, after fitting the requested view to the viewport's shape. */
  view: View;
  /** Where <CanvasLayer> mounts its canvas. */
  layers: HTMLDivElement | null;
};

const WorldContext = createContext<WorldApi | null>(null);

/** Coordinate helpers for anything drawn inside a <World>. */
export function useWorld(): WorldApi {
  const api = useContext(WorldContext);
  if (!api) throw new Error("useWorld() must be used inside <World>.");
  return api;
}

export type PointerPhase = "down" | "move" | "up" | "hover" | "leave";

export type WorldProps = {
  /** The region that must be visible, in metres. It is centred and padded out to the viewport's shape. */
  view: View;
  children?: ReactNode;
  /** Grid spacing in metres. `false` hides the grid. Defaults to a spacing that suits the view. */
  grid?: number | false;
  /** Every n-th grid line is drawn stronger. Defaults to 5. */
  gridMajor?: number;
  /** Draw the x axis (red) and y axis (green) through the origin. */
  axes?: boolean;
  /** Show a scale bar in the corner. Defaults to true. */
  scaleBar?: boolean;
  /** Pixels kept clear around the view. Defaults to 16. */
  padding?: number;
  /**
   * Pointer events on the background, in world coordinates. "down", "move" (while pressed) and "up" form a drag;
   * "hover" fires when moving without pressing; "leave" when the pointer exits.
   */
  onPointer?: (point: Vec2, phase: PointerPhase, event: ReactPointerEvent<SVGSVGElement>) => void;
  cursor?: "default" | "crosshair" | "grab" | "pointer";
  /** Describe the picture for people who cannot see it. */
  label?: string;
  className?: string;
};

function niceStep(span: number, target = 12): number {
  const raw = span / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const nice = n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10;
  return nice * pow;
}

function formatMetres(m: number): string {
  if (m >= 1) return `${Number(m.toFixed(2))} m`;
  if (m >= 0.01) return `${Number((m * 100).toFixed(1))} cm`;
  return `${Number((m * 1000).toFixed(1))} mm`;
}

/**
 * A drawing surface in metres. Children draw in world coordinates (x right, y up) through useWorld()
 * or the primitives in this folder; strokes and text stay a constant size on screen.
 */
export function World({
  view,
  children,
  grid,
  gridMajor = 5,
  axes = false,
  scaleBar = true,
  padding = 16,
  onPointer,
  cursor = "default",
  label,
  className,
}: WorldProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [layers, setLayers] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const pressed = useRef<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const [x0, x1] = view.x;
  const [y0, y1] = view.y;

  const api = useMemo<WorldApi | null>(() => {
    if (!size || size.width === 0 || size.height === 0) return null;
    const { width, height } = size;
    const spanX = x1 - x0;
    const spanY = y1 - y0;
    const scale = Math.min((width - 2 * padding) / spanX, (height - 2 * padding) / spanY);
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const x = (wx: number) => width / 2 + (wx - cx) * scale;
    const y = (wy: number) => height / 2 - (wy - cy) * scale;
    return {
      width,
      height,
      scale,
      x,
      y,
      s: (length) => length * scale,
      p: (point) => ({ x: x(point.x), y: y(point.y) }),
      toWorld: (clientX, clientY) => {
        const rect = svgRef.current?.getBoundingClientRect();
        const px = clientX - (rect?.left ?? 0);
        const py = clientY - (rect?.top ?? 0);
        return { x: cx + (px - width / 2) / scale, y: cy - (py - height / 2) / scale };
      },
      view: {
        x: [cx - width / 2 / scale, cx + width / 2 / scale],
        y: [cy - height / 2 / scale, cy + height / 2 / scale],
      },
      layers,
    };
  }, [size, x0, x1, y0, y1, padding, layers]);

  const handle = useCallback(
    (phase: PointerPhase) => (event: ReactPointerEvent<SVGSVGElement>) => {
      if (!onPointer || !api) return;
      if (phase === "down") {
        if (pressed.current !== null) return;
        pressed.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
      } else if (phase === "move") {
        if (pressed.current === null) {
          onPointer(api.toWorld(event.clientX, event.clientY), "hover", event);
          return;
        }
        if (pressed.current !== event.pointerId) return;
      } else if (phase === "up") {
        if (pressed.current !== event.pointerId) return;
        pressed.current = null;
      }
      onPointer(api.toWorld(event.clientX, event.clientY), phase, event);
    },
    [onPointer, api],
  );

  return (
    <div ref={containerRef} className={cn("absolute inset-0 overflow-hidden", className)}>
      <div ref={setLayers} className="pointer-events-none absolute inset-0" />
      <svg
        ref={svgRef}
        className="absolute inset-0 block size-full select-none"
        width={size?.width ?? 0}
        height={size?.height ?? 0}
        role={label ? "img" : undefined}
        aria-label={label}
        style={{ cursor, touchAction: onPointer ? "none" : undefined }}
        onPointerDown={onPointer ? handle("down") : undefined}
        onPointerMove={onPointer ? handle("move") : undefined}
        onPointerUp={onPointer ? handle("up") : undefined}
        onPointerCancel={onPointer ? handle("up") : undefined}
        onPointerLeave={onPointer ? handle("leave") : undefined}
      >
        {api && (
          <WorldContext.Provider value={api}>
            {grid !== false && <Grid api={api} spacing={grid} major={gridMajor} />}
            {axes && <Axes api={api} />}
            {children}
            {scaleBar && <ScaleBar api={api} />}
          </WorldContext.Provider>
        )}
      </svg>
    </div>
  );
}

function Grid({ api, spacing, major }: { api: WorldApi; spacing?: number; major: number }) {
  const spanX = api.view.x[1] - api.view.x[0];
  const step = spacing ?? niceStep(spanX, 24);
  const lines: ReactNode[] = [];
  const countX = spanX / step;
  const countY = (api.view.y[1] - api.view.y[0]) / step;
  // Too dense to be useful: fall back to major lines only.
  const stride = countX > 80 || countY > 80 ? major : 1;
  const firstX = Math.ceil(api.view.x[0] / step);
  const lastX = Math.floor(api.view.x[1] / step);
  for (let i = firstX; i <= lastX; i++) {
    if (i % stride !== 0) continue;
    const px = Math.round(api.x(i * step)) + 0.5;
    lines.push(
      <line key={`x${i}`} x1={px} x2={px} y1={0} y2={api.height} stroke={i % major === 0 ? "var(--grid-strong)" : "var(--grid)"} strokeWidth={1} />,
    );
  }
  const firstY = Math.ceil(api.view.y[0] / step);
  const lastY = Math.floor(api.view.y[1] / step);
  for (let i = firstY; i <= lastY; i++) {
    if (i % stride !== 0) continue;
    const py = Math.round(api.y(i * step)) + 0.5;
    lines.push(
      <line key={`y${i}`} y1={py} y2={py} x1={0} x2={api.width} stroke={i % major === 0 ? "var(--grid-strong)" : "var(--grid)"} strokeWidth={1} />,
    );
  }
  return <g aria-hidden>{lines}</g>;
}

function Axes({ api }: { api: WorldApi }) {
  const ox = api.x(0);
  const oy = api.y(0);
  return (
    <g aria-hidden>
      <line x1={0} x2={api.width} y1={oy} y2={oy} stroke="var(--red)" strokeWidth={1.25} opacity={0.55} />
      <line y1={0} y2={api.height} x1={ox} x2={ox} stroke="var(--green)" strokeWidth={1.25} opacity={0.55} />
      <text x={api.width - 10} y={oy - 7} textAnchor="end" className="fill-red text-xs font-semibold italic">
        x
      </text>
      <text x={ox + 8} y={14} className="fill-green text-xs font-semibold italic">
        y
      </text>
    </g>
  );
}

function ScaleBar({ api }: { api: WorldApi }) {
  const metres = niceStep((api.view.x[1] - api.view.x[0]) * 0.9, 6);
  const px = api.s(metres);
  if (px < 24 || px > api.width * 0.5) return null;
  const right = api.width - 14;
  const yy = api.height - 14;
  return (
    <g aria-hidden className="pointer-events-none">
      <path
        d={`M${right - px} ${yy - 4} V${yy} H${right} V${yy - 4}`}
        fill="none"
        stroke="var(--ink-3)"
        strokeWidth={1.25}
      />
      <text x={right - px / 2} y={yy - 7} textAnchor="middle" stroke="var(--sunken)" strokeWidth={3.5} paintOrder="stroke" className="tabular fill-ink-3 text-2xs font-medium">
        {formatMetres(metres)}
      </text>
    </g>
  );
}
