import { createContext, useContext, useId, type ReactNode } from "react";
import { c, font } from "./theme";
import {
  along,
  range,
  radius,
  type Point,
  type Pose,
  type Box,
} from "./motion";
const Scale = createContext(0);
export function World({
  x,
  y,
  w,
  h,
  scale,
  grid = 0.1,
  camera,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;
  camera?: { x: number; y: number; zoom: number };
  grid?: number;
  children: ReactNode;
}) {
  const id = useId(),
    zoom = camera?.zoom ?? 1,
    dx = camera?.x ?? 0,
    dy = camera?.y ?? 0,
    s = grid * scale * zoom;
  return (
    <Scale.Provider value={scale}>
      <g transform={`translate(${x} ${y})`}>
        <defs>
          <pattern
            id={id}
            x={dx * scale}
            y={h - dy * scale}
            width={s}
            height={s}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M0 ${s}V0H${s}`}
              fill="none"
              stroke={c.ink}
              strokeOpacity=".09"
              strokeWidth="3"
            />
          </pattern>
          <clipPath id={id + "clip"}>
            <rect width={w} height={h} rx={36} />
          </clipPath>
        </defs>
        <rect width={w} height={h} rx={36} fill={c.panel} />
        <rect
          width={w}
          height={h}
          rx={36}
          fill={`url(#${id})`}
          stroke={c.line}
          strokeWidth={4}
        />
        <g clipPath={`url(#${id}clip)`}>
          <g
            transform={`translate(0 ${h}) scale(${scale} ${-scale}) translate(${dx} ${dy}) scale(${zoom})`}
          >
            {children}
          </g>
        </g>
      </g>
    </Scale.Provider>
  );
}
export function Wall({ box, hatch = false }: { box: Box; hatch?: boolean }) {
  const s = useContext(Scale) || 1,
    id = useId(),
    [x, y, w, h] = box;
  return (
    <g>
      <pattern
        id={id}
        width={18 / s}
        height={18 / s}
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width={18 / s} height={18 / s} fill={c.bg} />
        <path d={`M0 0V${18 / s}`} stroke={c.muted} strokeWidth={5 / s} />
      </pattern>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={4 / s}
        strokeWidth={4 / s}
        stroke={c.ink}
        fill={hatch ? `url(#${id})` : c.ink}
      />
    </g>
  );
}
export function Goal({
  x,
  y,
  r = 0.14,
  done = 0,
}: Point & { r?: number; done?: number }) {
  const s = useContext(Scale) || 1;
  return (
    <g>
      <circle
        cx={x}
        cy={y}
        r={r}
        fill={c.blue}
        fillOpacity=".09"
        stroke={c.secondary}
        strokeWidth={4 / s}
        strokeDasharray={`${13 / s} ${10 / s}`}
        opacity={1 - done}
      />
      <circle
        cx={x}
        cy={y}
        r={r}
        fill={c.green}
        fillOpacity=".19"
        stroke={c.green}
        strokeWidth={6 / s}
        opacity={done}
      />
    </g>
  );
}
export function Arrow({
  a,
  b,
  color = c.ink,
  width = 5,
  progress = 1,
}: {
  a: Point;
  b: Point;
  color?: string;
  width?: number;
  progress?: number;
}) {
  const s = useContext(Scale) || 1,
    len = Math.hypot(b.x - a.x, b.y - a.y) * progress,
    t = Math.atan2(b.y - a.y, b.x - a.x),
    d = Math.min((width * 3) / s, len * 0.45);
  return (
    <path
      transform={`translate(${a.x} ${a.y}) rotate(${(t * 180) / Math.PI})`}
      d={`M0 0H${len}m${-d} ${-d * 0.72}L${len} 0l${-d} ${d * 0.72}`}
      stroke={color}
      fill="none"
      strokeWidth={width / s}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={Math.min(progress * 5, 1)}
    />
  );
}
export function Label({
  x,
  y,
  children,
  color = c.ink,
  size = 42,
}: Point & { children: ReactNode; color?: string; size?: number }) {
  const world = useContext(Scale),
    s = world || 1;
  return (
    <text
      transform={`translate(${x} ${y}) scale(${1 / s} ${world ? -1 / s : 1})`}
      fill={color}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={size}
      fontWeight="700"
      fontFamily={font.body}
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      {children}
    </text>
  );
}
export function Dimension({
  x,
  y,
  to,
  children,
  progress = 1,
  color = c.ink,
}: Point & {
  to: number;
  children: ReactNode;
  progress?: number;
  color?: string;
}) {
  const s = useContext(Scale) || 1,
    t = 13 / s,
    end = x + (to - x) * progress;
  return (
    <g opacity={Math.min(1, progress * 4)}>
      <path
        d={`M${x} ${y}H${end}m0 ${-t}v${2 * t}M${x} ${y - t}v${2 * t}`}
        stroke={color}
        strokeWidth={4 / s}
      />
      <g opacity={progress}>
        <Label x={(x + to) / 2} y={y + 43 / s} color={color}>
          {children}
        </Label>
      </g>
    </g>
  );
}
export function Ray({
  p,
  a = p.theta,
  boxes,
  max = 3,
  progress = 1,
  width = 5,
}: {
  p: Pose;
  a?: number;
  boxes: Box[];
  max?: number;
  progress?: number;
  width?: number;
}) {
  const s = useContext(Scale) || 1,
    o = along(p, p.theta, radius),
    d = range(o, a, boxes, max),
    q = along(o, a, d * progress);
  return (
    <g stroke={c.cyan} strokeWidth={width / s}>
      <line x1={o.x} y1={o.y} x2={q.x} y2={q.y} />
      {d < max && (
        <circle
          cx={q.x}
          cy={q.y}
          r={(width * 1.6) / s}
          fill={c.bg}
          opacity={progress}
        />
      )}
    </g>
  );
}
export function Scan({
  p,
  boxes,
  spread = 1,
  count = 7,
  max = 0.65,
  progress = 1,
}: {
  p: Pose;
  boxes: Box[];
  spread?: number;
  count?: number;
  max?: number;
  progress?: number;
}) {
  return (
    <g>
      {Array.from({ length: count }, (_, i) => (
        <Ray
          key={i}
          p={p}
          boxes={boxes}
          a={p.theta + spread * (i / Math.max(1, count - 1) - 0.5)}
          max={max}
          width={3}
          progress={Math.max(0, Math.min(1, progress * 2 - i / count))}
        />
      ))}
    </g>
  );
}
export function Trail({
  points,
  color = c.blue,
  width = 6,
  progress = 1,
}: {
  points: Point[];
  color?: string;
  width?: number;
  progress?: number;
}) {
  const s = useContext(Scale) || 1;
  return (
    <polyline
      points={points.map((p) => p.x + "," + p.y).join(" ")}
      stroke={color}
      fill="none"
      strokeWidth={width / s}
      pathLength={1}
      strokeDasharray={`${progress} 2`}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}
export function Rover({
  p,
  ghost = false,
  bumper = 0,
  speeds,
  trail,
}: {
  p: Pose;
  ghost?: boolean;
  bumper?: number;
  speeds?: [number, number];
  trail?: Point[];
}) {
  const s = useContext(Scale) || 1,
    ink = ghost ? c.violet : c.ink;
  return (
    <>
      {trail && (
        <g opacity=".33">
          <Trail points={trail} />
        </g>
      )}
      <g
        transform={`translate(${p.x} ${p.y}) rotate(${(p.theta * 180) / Math.PI})`}
      >
        <circle
          r={radius}
          fill={ghost ? c.violet : c.blue}
          fillOpacity={ghost ? 0.09 : 1}
          stroke={ink}
          strokeWidth={4 / s}
          strokeDasharray={ghost ? `${10 / s} ${7 / s}` : undefined}
        />
        {[1, -1].map((sign, i) => {
          const offset = (((i ? p.right : p.left) % 0.016) + 0.016) % 0.016;
          return (
            <g key={i}>
              <rect
                x={-0.033}
                y={sign * 0.07 - 0.012}
                width={0.066}
                height={0.024}
                rx={0.005}
                fill={ink}
              />
              {!ghost &&
                [0, 1, 2, 3].map((j) => (
                  <rect
                    key={j}
                    x={-0.033 + offset + j * 0.016}
                    y={sign * 0.07 - 0.008}
                    width={0.003}
                    height={0.016}
                    fill={c.strong}
                    opacity=".8"
                  />
                ))}
              {speeds && (
                <Arrow
                  a={{ x: -0.033, y: sign * 0.118 }}
                  b={{ x: -0.033 + speeds[i] * 0.42, y: sign * 0.118 }}
                  color={c.orange}
                  width={6}
                  progress={Math.min(1, Math.abs(speeds[i]) * 20)}
                />
              )}
            </g>
          );
        })}
        <path d="M.07 0L.027 -.027V.027Z" fill={ink} />
        <path
          d="M.051 -.074A.09 .09 0 0 1 .051 .074"
          fill="none"
          stroke={c.red}
          strokeWidth={12 / s}
          strokeLinecap="round"
          opacity={bumper}
        />
      </g>
    </>
  );
}
export const Ghost = ({ p }: { p: Pose }) => <Rover p={p} ghost />;
