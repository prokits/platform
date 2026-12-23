import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { ReactNode } from "react";
import type { Caption } from "@remotion/captions";
import { c, enter, font, ramp, show } from "./theme";
import { Trail } from "./world";
import type { Point } from "./motion";
export const safe = 120;
export function Scene({ children }: { children: ReactNode }) {
  return (
    <AbsoluteFill
      style={{
        background: c.bg,
        color: c.ink,
        fontFamily: font.body,
        fontWeight: 600,
        fontVariantNumeric: "tabular-nums",
        padding: safe,
      }}
    >
      {children}
    </AbsoluteFill>
  );
}
export const Canvas = ({
  children,
  opacity = 1,
}: {
  children: ReactNode;
  opacity?: number;
}) => (
  <svg
    width={1920}
    height={1080}
    style={{ position: "absolute", inset: 0, opacity }}
  >
    {children}
  </svg>
);
export function Captions({ cues }: { cues: Caption[] }) {
  const f = useCurrentFrame();
  return (
    <>
      {cues.map(({ startMs, endMs, text }) => {
        const a = startMs * 0.03,
          b = endMs * 0.03;
        if (f < a || f >= b) return null;
        return (
          <div
            key={a}
            style={{
              position: "absolute",
              left: safe,
              top: 920 + 16 * (1 - enter(f, a)),
              fontSize: 50,
              lineHeight: 1.25,
              letterSpacing: "-.02em",
              opacity: show(f, a, b, 9),
            }}
          >
            {text}
          </div>
        );
      })}
    </>
  );
}
export function Logo({ progress = 1 }: { progress?: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 20,
        fontFamily: font.title,
        fontWeight: 800,
        fontSize: 52,
        letterSpacing: "-.03em",
      }}
    >
      <svg width={76} height={76} viewBox="0 0 32 32">
        <rect width="32" height="32" rx="9.5" fill={c.blue} />
        <path
          d="M6 23.5c3.4 0 3.4-15 7.4-15 3.6 0 3.2 7.6 6.2 7.6 1.6 0 2-1.9 3.6-2.3"
          fill="none"
          stroke={c.bg}
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength="1"
          strokeDasharray={progress + " 2"}
        />
        <circle cx="25.2" cy="13.4" r="2.5" fill={c.bg} opacity={progress} />
      </svg>
      Setpoint
    </div>
  );
}
export function Card({ title, next }: { title: string; next?: string }) {
  const f = useCurrentFrame(),
    k = enter(f, 2, 16);
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        opacity: next ? 1 : 1 - ramp(f, 46, 54),
      }}
    >
      <div style={{ opacity: enter(f, 0, 8), marginBottom: 44 }}>
        <Logo progress={enter(f, 0, 20)} />
      </div>
      <div
        style={{
          fontFamily: font.title,
          fontWeight: 800,
          letterSpacing: "-.045em",
          fontSize: next ? 96 : 148,
          opacity: k,
          transform: `translateY(${24 * (1 - k)}px)`,
        }}
      >
        {title}
      </div>
      {next && (
        <div
          style={{
            fontSize: 68,
            color: c.blue,
            fontWeight: 700,
            marginTop: 12,
            opacity: enter(f, 5),
            transform: `translateY(${18 * (1 - enter(f, 5))}px)`,
          }}
        >
          {next}
        </div>
      )}
    </AbsoluteFill>
  );
}
export function Readout({
  value,
  unit = "",
  digits = 2,
}: {
  value: number;
  unit?: string;
  digits?: number;
}) {
  return (
    <span style={{ fontVariantNumeric: "tabular-nums" }}>
      {value.toFixed(digits)}
      {unit && " " + unit}
    </span>
  );
}
export function Plot({
  points,
  w,
  h,
  progress,
  color = c.blue,
}: {
  points: Point[];
  w: number;
  h: number;
  progress: number;
  color?: string;
}) {
  return (
    <g>
      <path d={`M0 0V${h}H${w}`} fill="none" stroke={c.muted} strokeWidth={3} />
      <Trail
        points={points.map((p) => ({ x: p.x * w, y: h * (1 - p.y) }))}
        progress={progress}
        color={color}
      />
    </g>
  );
}
export function CodePanel({
  lines,
  active,
  characters = Infinity,
}: {
  lines: string[];
  active: number;
  characters?: number;
}) {
  let remaining = characters;
  return (
    <div
      style={{
        position: "relative",
        padding: "20px 28px",
        borderRadius: 26,
        background: c.panel,
        fontFamily: font.code,
        fontWeight: 500,
        fontSize: 39,
        lineHeight: "64px",
        whiteSpace: "pre",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 12,
          right: 12,
          height: 64,
          borderRadius: 12,
          top: 20 + 64 * active,
          background: c.blue + "17",
          borderLeft: "7px solid " + c.blue,
        }}
      />
      {lines.map((line, i) => {
        const text = line.slice(0, Math.max(0, remaining));
        remaining -= line.length + 1;
        return (
          <div
            key={i}
            style={{ position: "relative", height: 64, paddingLeft: 12 }}
          >
            {text
              .split(
                /(\bwhile\b|\b(?:drive|range|stop|sleep)\b|\d+(?:\.\d+)?)/g,
              )
              .map((t, j) => (
                <span
                  key={j}
                  style={{
                    color:
                      t === "while"
                        ? c.violet
                        : /^\d/.test(t)
                          ? c.orange
                          : t === "range"
                            ? c.cyan
                            : /^(drive|stop|sleep)$/.test(t)
                              ? c.edge
                              : c.ink,
                  }}
                >
                  {t}
                </span>
              ))}
          </div>
        );
      })}
    </div>
  );
}
