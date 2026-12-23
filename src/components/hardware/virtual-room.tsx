"use client";

import { RotateCcw } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { DeviceLink } from "@/lib/hardware/link";
import type { VirtualRoverTransport } from "@/lib/hardware/virtual";
import { rectCorners } from "@/lib/sim";

const DEG = 180 / Math.PI;

/**
 * The virtual rover's room, seen from above. This is the one thing a real robot cannot give you: the
 * page knows where the virtual rover really is, so it can draw it. Everything else on the panel comes
 * through the same telemetry a real robot sends.
 */
export function VirtualRoom({ rover, link, className }: { rover: VirtualRoverTransport; link: DeviceLink; className?: string }) {
  const body = useRef<SVGGElement>(null);
  const ray = useRef<SVGLineElement>(null);
  const hit = useRef<SVGCircleElement>(null);

  const { bounds, obstacles, tapes = [], start } = rover.world;
  const params = rover.rover.params;
  const pad = 0.06;
  const width = bounds.maxX - bounds.minX;
  const height = bounds.maxY - bounds.minY;

  // The rover moves every frame, far more often than anything else here changes, so its position is
  // written straight to the SVG instead of going through React.
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const pose = rover.pose();
      body.current?.setAttribute("transform", `translate(${pose.x.toFixed(4)} ${pose.y.toFixed(4)}) rotate(${(pose.theta * DEG).toFixed(2)})`);
      const range = link.telemetry?.range ?? null;
      const seen = range !== null && range < params.rangeMax - 0.005;
      const end = params.bodyRadius + (range ?? 0);
      ray.current?.setAttribute("x2", end.toFixed(4));
      ray.current?.setAttribute("opacity", range === null ? "0" : seen ? "1" : "0.35");
      hit.current?.setAttribute("cx", end.toFixed(4));
      hit.current?.setAttribute("opacity", seen ? "1" : "0");
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [rover, link, params.bodyRadius, params.rangeMax]);

  const gridLines: number[] = [];
  for (let x = Math.ceil(bounds.minX / 0.2) * 0.2; x < bounds.maxX - 1e-6; x += 0.2) gridLines.push(x);
  const gridRows: number[] = [];
  for (let y = Math.ceil(bounds.minY / 0.2) * 0.2; y < bounds.maxY - 1e-6; y += 0.2) gridRows.push(y);

  return (
    <figure className={cn("min-w-0", className)}>
      <div className="relative overflow-hidden rounded-lg border-2 border-line bg-sunken">
        <svg
          viewBox={`${bounds.minX - pad} ${-bounds.maxY - pad} ${width + pad * 2} ${height + pad * 2}`}
          className="block h-auto w-full"
          role="img"
          aria-label="The virtual rover in its room, seen from above"
        >
          {/* World coordinates have y pointing up; SVG has it pointing down. */}
          <g transform="scale(1 -1)">
            <rect x={bounds.minX} y={bounds.minY} width={width} height={height} className="fill-surface" />
            {gridLines.map((x) => (
              <line key={`x${x}`} x1={x} x2={x} y1={bounds.minY} y2={bounds.maxY} className="stroke-grid" strokeWidth={0.004} />
            ))}
            {gridRows.map((y) => (
              <line key={`y${y}`} x1={bounds.minX} x2={bounds.maxX} y1={y} y2={y} className="stroke-grid" strokeWidth={0.004} />
            ))}
            {tapes.map((tape, i) => {
              const points = tape.points.map((p) => `${p.x},${p.y}`).join(" ");
              return tape.closed ? (
                <polygon key={i} points={points} fill="none" className="stroke-ink" strokeWidth={tape.width} strokeLinejoin="round" />
              ) : (
                <polyline key={i} points={points} fill="none" className="stroke-ink" strokeWidth={tape.width} strokeLinejoin="round" strokeLinecap="round" />
              );
            })}
            {obstacles.map((o, i) =>
              o.kind === "circle" ? (
                <circle key={i} cx={o.x} cy={o.y} r={o.r} className="fill-line-strong stroke-ink-3" strokeWidth={0.012} />
              ) : o.kind === "rect" ? (
                <polygon key={i} points={rectCorners(o).map((p) => `${p.x},${p.y}`).join(" ")} className="fill-line-strong stroke-ink-3" strokeWidth={0.012} strokeLinejoin="round" />
              ) : (
                <line key={i} x1={o.a.x} y1={o.a.y} x2={o.b.x} y2={o.b.y} className="stroke-ink-3" strokeWidth={0.02} strokeLinecap="round" />
              ),
            )}
            <rect x={bounds.minX} y={bounds.minY} width={width} height={height} fill="none" className="stroke-ink-2" strokeWidth={0.024} />

            <g ref={body} transform={`translate(${start.x} ${start.y}) rotate(${start.theta * DEG})`}>
              <line ref={ray} x1={params.bodyRadius} y1={0} x2={params.bodyRadius} y2={0} className="stroke-cyan" strokeWidth={0.012} strokeLinecap="round" />
              <circle ref={hit} cx={params.bodyRadius} cy={0} r={0.022} className="fill-cyan" opacity={0} />
              <rect x={-0.03} y={params.wheelBase / 2 - 0.012} width={0.06} height={0.024} rx={0.008} className="fill-ink" />
              <rect x={-0.03} y={-params.wheelBase / 2 - 0.012} width={0.06} height={0.024} rx={0.008} className="fill-ink" />
              <circle r={params.bodyRadius} className="fill-accent" />
              {/* A notch at the front, so you can see which way it faces. */}
              <path d={`M${params.bodyRadius * 0.25},${-params.bodyRadius * 0.34} L${params.bodyRadius * 0.72},0 L${params.bodyRadius * 0.25},${params.bodyRadius * 0.34}`} fill="none" className="stroke-on-accent" strokeWidth={0.018} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </g>
        </svg>
      </div>
      <div className="mt-2.5 flex items-start justify-between gap-4">
        <figcaption className="min-w-0 text-sm leading-snug text-ink-3">
          The virtual room from above, {fmtSize(width)} by {fmtSize(height)}. The <span className="font-semibold text-cyan">cyan line</span> is what the range sensor
          measures. A real robot cannot show you this view.
        </figcaption>
        <Button variant="secondary" size="sm" className="shrink-0" onClick={() => rover.reset()}>
          <RotateCcw className="size-4" strokeWidth={2.25} aria-hidden />
          Put it back
        </Button>
      </div>
    </figure>
  );
}

function fmtSize(metres: number): string {
  return `${Number(metres.toFixed(1))} m`;
}
