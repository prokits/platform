"use client";

import { type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { type DeviceInfo, ticksToMetres } from "@/lib/hardware/protocol";
import { useDevice, useTelemetry, useTelemetryHistory } from "@/lib/hardware/react";
import { fmt } from "@/lib/math/vec";
import { ConnectButton } from "./connect-button";
import { LineBars, RangePlot, Reading, StateDot } from "./parts";

/**
 * The frame every live widget shares. With a robot connected it shows the widget. With nothing
 * connected it stays quiet: one line and a small connect button, so a lesson reads the same for
 * the many learners who have no robot.
 */
function LiveFrame({
  title,
  missing,
  className,
  children,
}: {
  title: string;
  /** Given the connected robot, return why this widget has nothing to show, or null. */
  missing?: (info: DeviceInfo) => string | null;
  className?: string;
  children: (info: DeviceInfo) => ReactNode;
}) {
  const dev = useDevice();
  const info = dev.isConnected ? dev.info : null;
  const reason = info && missing ? missing(info) : null;

  return (
    <section aria-label={title} className={cn("rounded-lg border-2 border-line bg-surface px-4 py-3.5 sm:px-5 sm:py-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h4 className="flex min-w-0 items-center gap-2.5 font-bold text-ink">
          <StateDot state={dev.state} stale={dev.status.stale} />
          <span className="min-w-0 truncate">{title}</span>
        </h4>
        {info ? <span className="min-w-0 truncate text-sm font-semibold text-ink-3">{dev.name}</span> : <ConnectButton size="sm" variant="secondary" align="end" />}
      </div>
      {info ? (
        reason ? (
          <p className="mt-2 leading-snug text-ink-3">{reason}</p>
        ) : (
          <div className="mt-3.5">{children(info)}</div>
        )
      ) : (
        <p className="mt-1.5 leading-snug text-ink-3">{dev.state === "connecting" ? "Waiting for the robot to say hello." : "Connect a robot to see this live."}</p>
      )}
    </section>
  );
}

export type LiveRangeProps = {
  /** How many seconds the plot shows. Default 8. */
  seconds?: number;
  title?: string;
  className?: string;
};

/** The connected robot's range sensor: the reading now, and a plot of the last few seconds. */
export function LiveRange({ seconds = 8, title = "Range sensor, live", className }: LiveRangeProps) {
  return (
    <LiveFrame title={title} className={className}>
      {(info) => <RangeBody info={info} seconds={seconds} />}
    </LiveFrame>
  );
}

function RangeBody({ info, seconds }: { info: DeviceInfo; seconds: number }) {
  const telemetry = useTelemetry();
  const history = useTelemetryHistory();
  const range = telemetry?.range ?? null;
  return (
    <div className="grid items-center gap-x-6 gap-y-4 sm:grid-cols-[9.5rem_minmax(0,1fr)]">
      <div>
        <Reading label="Straight ahead" tone="cyan" value={range === null ? "–" : fmt(range, 2)} unit="m" />
        <p className="mt-1 h-5 text-sm font-semibold text-ink-3">{range !== null && range >= info.rangeMax - 0.005 ? "Nothing in range" : ""}</p>
      </div>
      <RangePlot history={history} seconds={seconds} max={info.rangeMax} className="h-24" />
    </div>
  );
}

export type LiveLineProps = { title?: string; className?: string };

/** The connected robot's line sensors as bars, left to right. */
export function LiveLine({ title = "Line sensors, live", className }: LiveLineProps) {
  return (
    <LiveFrame title={title} className={className} missing={(info) => (info.caps.line === 0 ? "This robot has no line sensors." : null)}>
      {() => <LineBody />}
    </LiveFrame>
  );
}

function LineBody() {
  const line = useTelemetry()?.line ?? null;
  if (!line) return <p className="leading-snug text-ink-3">Waiting for a reading.</p>;
  return (
    <div className="grid items-center gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
      <LineBars values={line} />
      <p className="text-sm leading-snug text-ink-3">Left to right, seen from behind the robot. A full bar is over dark tape.</p>
    </div>
  );
}

export type LiveEncodersProps = { title?: string; className?: string };

/** The connected robot's wheel encoders: raw ticks, and the distance each wheel has rolled. */
export function LiveEncoders({ title = "Wheel encoders, live", className }: LiveEncodersProps) {
  return (
    <LiveFrame title={title} className={className} missing={(info) => (info.caps.encoders ? null : "This robot has no wheel encoders.")}>
      {(info) => <EncoderBody info={info} />}
    </LiveFrame>
  );
}

function EncoderBody({ info }: { info: DeviceInfo }) {
  const encoders = useTelemetry()?.encoders ?? null;
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-1">
      {(["Left wheel", "Right wheel"] as const).map((label, i) => (
        <div key={label}>
          <Reading label={label} value={encoders ? encoders[i] : "–"} unit="ticks" />
          <p className="tabular mt-0.5 text-sm font-semibold text-ink-3">{encoders ? `${fmt(ticksToMetres(encoders[i], info), 2)} m rolled` : ""}</p>
        </div>
      ))}
    </div>
  );
}
