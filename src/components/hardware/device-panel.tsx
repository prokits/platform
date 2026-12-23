"use client";

import { Bot, LoaderCircle, OctagonX, Unplug, Volume2 } from "lucide-react";
import Link from "next/link";
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import type { DeviceLink } from "@/lib/hardware/link";
import { type DeviceInfo, ticksToMetres } from "@/lib/hardware/protocol";
import { type DeviceHandle, useDevice, useTelemetry, useTelemetryHistory, useVirtualRover, useWheelCommand } from "@/lib/hardware/react";
import { fmt } from "@/lib/math/vec";
import { CONNECTION_NAME, ConnectButton } from "./connect-button";
import { JogPad } from "./jog-pad";
import { LineBars, Notice, RangePlot, Reading, StateDot, WheelBar } from "./parts";
import { VirtualRoom } from "./virtual-room";
import { WireMonitor } from "./wire-monitor";

export type DevicePanelProps = {
  /** Offer the "what is on the wire" view. Default true. */
  monitor?: boolean;
  className?: string;
};

/**
 * Everything about the connected robot in one place: drive it by hand, watch what it senses, and stop
 * it. Works the same for a real robot and the virtual rover, because both arrive through the same link.
 * With nothing connected it offers to connect.
 */
export function DevicePanel({ monitor = true, className }: DevicePanelProps) {
  const dev = useDevice();
  const { status, info } = dev;
  const connected = dev.isConnected && info !== null;
  const stopButton = useRef<HTMLButtonElement>(null);

  return (
    <section aria-label="Robot control panel" className={cn("@container/device rounded-xl border-2 border-line bg-surface", className)}>
      {connected && info ? (
        <>
          <header className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5 sm:px-5">
            <div className="min-w-0 flex-1 basis-40" role="status">
              <p className="flex items-center gap-2.5 text-[1.0625rem] font-bold text-ink">
                <StateDot state={status.state} stale={status.stale} />
                <span className="min-w-0 truncate">{dev.name ?? "Robot"}</span>
              </p>
              <p className="tabular mt-0.5 truncate text-sm text-ink-3">
                {status.transport ? `${CONNECTION_NAME[status.transport]}, ` : ""}
                {status.telemetryHz > 0 ? `${status.telemetryHz} readings a second` : "readings off"}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <Button variant="secondary" size="md" className="px-4" onClick={() => void dev.disconnect()}>
                Disconnect
              </Button>
              <Button ref={stopButton} variant="danger" size="md" className="px-4" onClick={dev.stop}>
                <OctagonX className="size-[1.125rem]" strokeWidth={2.5} aria-hidden />
                Stop
              </Button>
            </div>
          </header>
          <div className="border-t-2 border-line empty:hidden">
            {status.stopped && (
              <Notice tone="orange" title="Stopped.">
                Press the pad again when you are ready to drive.
              </Notice>
            )}
            {status.restarts > 0 && (
              <Notice tone="orange" title={`The robot restarted ${status.restarts === 1 ? "once" : `${status.restarts} times`} since you connected.`}>
                That is nearly always the battery sagging when the motors start.{" "}
                <Link href="/hardware#brown-out" className="font-semibold text-ink underline decoration-ink-4 decoration-[1.5px] underline-offset-[0.18em] hover:decoration-ink">
                  How to fix a brown-out
                </Link>
              </Notice>
            )}
            {status.stale && (
              <Notice tone="orange" title="The robot has gone quiet.">
                No readings for over a second. The page is asking whether it is still there.
              </Notice>
            )}
          </div>
          <Connected dev={dev} info={info} monitor={monitor} />
          <FloatingStop anchor={stopButton} onStop={dev.stop} />
        </>
      ) : (
        <Resting dev={dev} />
      )}
    </section>
  );
}

/* -------------------------------- connected -------------------------------- */

function Heading({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h3 className="display-sm text-lg text-ink">{children}</h3>
      {aside}
    </div>
  );
}

function Connected({ dev, info, monitor }: { dev: DeviceHandle; info: DeviceInfo; monitor: boolean }) {
  const rover = useVirtualRover();
  const [limit, setLimit] = useState(0.5);
  const [wire, setWire] = useState(false);
  const { link } = dev;

  return (
    <div className="border-t-2 border-line">
      {/* The columns follow the panel's own width, not the window's: in a lesson it sits in the text column. */}
      <div className="grid gap-x-10 gap-y-8 p-4 sm:p-5 @5xl/device:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="min-w-0">
          <Heading>Drive</Heading>
          {rover && <VirtualRoom rover={rover} link={link} className="mb-6" />}
          <div className="grid items-start gap-x-6 gap-y-6 @md/device:grid-cols-[minmax(0,12.5rem)_minmax(0,1fr)]">
            <JogPad link={link} limit={limit} disabled={dev.status.suspended} className="mx-auto w-full max-w-56 @md/device:mx-0" />
            <div className="flex min-w-0 flex-col gap-5">
              <Slider label="Top speed" value={limit} onChange={setLimit} min={0.1} max={1} step={0.05} tone="orange" format={(value) => `${Math.round(value * 100)}%`} />
              <WheelCommands />
              <Outputs link={link} info={info} />
            </div>
          </div>
        </div>
        <Sensors info={info} link={link} />
      </div>
      {monitor && (
        <div className="border-t-2 border-line px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <Switch checked={wire} onChange={setWire} label="Show what is on the wire" />
            <p className="tabular text-sm text-ink-3">
              {info.name} {info.firmware}, wheels {Math.round(info.wheelBase * 1000)} mm apart, top speed {Number(info.maxSpeed.toFixed(2))} m/s
            </p>
          </div>
          {wire && (
            <div className="fade-enter mt-3.5">
              <WireMonitor />
              <p className="mt-2.5 max-w-[68ch] text-sm leading-snug text-ink-3">
                Every line is plain text. <span className="font-semibold text-orange">Orange lines</span> are commands from this page; the rest is the robot talking. You
                would see the same in any serial monitor at 115200 baud.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** What the page is asking each wheel to do right now. */
function WheelCommands() {
  const command = useWheelCommand();
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-ink-2">Wheel commands</p>
      <div className="flex flex-col gap-2">
        <WheelBar label="Left" value={command.left} />
        <WheelBar label="Right" value={command.right} />
      </div>
    </div>
  );
}

/** Try the robot's light and buzzer, when it has them. */
function Outputs({ link, info }: { link: DeviceLink; info: DeviceInfo }) {
  const [light, setLight] = useState(false);
  if (!info.caps.led && !info.caps.beep) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      {info.caps.beep && (
        <Button variant="secondary" size="sm" onClick={() => void link.beep(880, 0.15).catch(() => undefined)}>
          <Volume2 className="size-4" strokeWidth={2.25} aria-hidden />
          Beep
        </Button>
      )}
      {info.caps.led && (
        <Switch
          checked={light}
          onChange={(on) => {
            setLight(on);
            void link.led(on ? 1 : 0, on ? 1 : 0, on ? 1 : 0).catch(() => setLight(!on));
          }}
          label="Light"
        />
      )}
    </div>
  );
}

/** Live readings. Kept apart from the driving controls so that twenty updates a second redraw only this. */
function Sensors({ info, link }: { info: DeviceInfo; link: DeviceLink }) {
  const telemetry = useTelemetry();
  const history = useTelemetryHistory();
  const range = telemetry?.range ?? null;
  const outOfRange = range !== null && range >= info.rangeMax - 0.005;
  const encoders = telemetry?.encoders ?? null;
  const line = telemetry?.line ?? null;

  const missing: string[] = [];
  if (!info.caps.encoders) missing.push("wheel encoders");
  if (info.caps.line === 0) missing.push("line sensors");
  if (!info.caps.bumper) missing.push("a bumper");

  return (
    <div className="flex min-w-0 flex-col gap-7">
      <div>
        <Heading>Sensors</Heading>
        <div className="flex items-end justify-between gap-4">
          <Reading label="Range, straight ahead" tone="cyan" value={range === null ? "–" : fmt(range, 2)} unit="m" />
          <p className={cn("pb-1 text-sm font-semibold text-ink-3 transition-opacity duration-150", outOfRange ? "opacity-100" : "opacity-0")} aria-hidden={!outOfRange}>
            Nothing within {Number(info.rangeMax.toFixed(1))} m
          </p>
        </div>
        <RangePlot history={history} seconds={8} max={info.rangeMax} className="mt-4 h-28" />
        <p className="mt-2.5 text-right text-xs font-semibold text-ink-3">The last 8 seconds</p>
      </div>

      {info.caps.line > 0 && (
        <div>
          <p className="text-sm font-semibold text-ink-3">Line sensors, left to right</p>
          {line ? <LineBars values={line} className="mt-2.5" /> : <p className="mt-2 text-sm text-ink-3">Waiting for a reading.</p>}
          <p className="mt-2 text-sm leading-snug text-ink-3">A full bar is over dark tape. The number is the raw reading: 1 on bright floor, 0 on tape.</p>
        </div>
      )}

      {info.caps.encoders && (
        <div>
          <div className="flex items-end justify-between gap-4">
            <div className="grid flex-1 grid-cols-2 gap-4">
              <Reading label="Left wheel" value={encoders ? encoders[0] : "–"} unit="ticks" />
              <Reading label="Right wheel" value={encoders ? encoders[1] : "–"} unit="ticks" />
            </div>
            <Button variant="secondary" size="sm" onClick={() => void link.zero().catch(() => undefined)}>
              Zero
            </Button>
          </div>
          <p className="tabular mt-2 text-sm leading-snug text-ink-3">
            {encoders
              ? `That is ${fmt(ticksToMetres(encoders[0], info), 2)} m and ${fmt(ticksToMetres(encoders[1], info), 2)} m of rolling, at ${info.ticksPerRev} ticks a turn.`
              : "Waiting for a reading."}
          </p>
        </div>
      )}

      {(info.caps.bumper || info.caps.heading || info.caps.battery) && (
        <div className="grid grid-cols-3 gap-4">
          {info.caps.bumper && <Reading label="Bumper" tone={telemetry?.bumper ? "red" : "ink"} value={telemetry?.bumper == null ? "–" : telemetry.bumper ? "Pressed" : "Clear"} />}
          {info.caps.heading && <Reading label="Heading" value={telemetry?.heading == null ? "–" : `${fmt((telemetry.heading * 180) / Math.PI, 0)}°`} />}
          {info.caps.battery && <Reading label="Battery" value={telemetry?.battery == null ? "–" : fmt(telemetry.battery, 1)} unit="V" />}
        </div>
      )}

      {missing.length > 0 && <p className="text-sm leading-snug text-ink-3">Not fitted on this robot: {missing.join(", ")}. Lessons that need them will say so.</p>}
    </div>
  );
}

/**
 * A second Stop that floats at the bottom of the window whenever the one in the panel has scrolled
 * out of sight, so that stopping a connected robot never takes scrolling.
 */
function FloatingStop({ anchor, onStop }: { anchor: RefObject<HTMLButtonElement | null>; onStop: () => void }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const target = anchor.current;
    if (!target || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setHidden(!entry.isIntersecting), { threshold: 0.6 });
    observer.observe(target);
    return () => observer.disconnect();
  }, [anchor]);

  if (!hidden) return null;
  return createPortal(
    <div className="rise-enter pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 sm:bottom-6 sm:justify-end sm:px-6">
      <div className="pointer-events-auto rounded-2xl bg-bg shadow-pop">
        <Button variant="danger" size="lg" onClick={onStop}>
          <OctagonX className="size-5" strokeWidth={2.5} aria-hidden />
          Stop robot
        </Button>
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------- not connected ------------------------------ */

function Resting({ dev }: { dev: DeviceHandle }) {
  const { state, error, remembered } = dev;
  const failed = (state === "error" || state === "lost") && error !== null;
  const connecting = state === "connecting";
  const canReconnect = state === "lost" && remembered !== null;

  const title = failed && error ? error.message : connecting ? "Waiting for the robot to say hello" : "No robot connected";
  const body =
    failed && error
      ? (error.hint ?? "Check the cable and the battery, then connect again.")
      : connecting
        ? "Many boards restart when their port opens, so this can take a couple of seconds."
        : state === "unsupported"
          ? "This browser cannot reach a robot over USB or Bluetooth. The virtual rover works here, and sends the same readings a real one does."
          : "Connect yours to drive it and watch what it senses. No robot yet? The virtual rover sends the same readings a real one does.";

  return (
    <div className="flex flex-col items-center px-5 py-12 text-center sm:py-14" role={failed ? "alert" : "status"}>
      <span aria-hidden className={cn("mb-5 inline-flex size-14 items-center justify-center rounded-full", failed ? "bg-red-soft text-red" : "bg-sunken text-ink-3")}>
        {failed ? (
          <Unplug className="size-6" strokeWidth={2.25} />
        ) : connecting ? (
          <LoaderCircle className="size-6 motion-safe:animate-spin" strokeWidth={2.25} />
        ) : (
          <Bot className="size-7" strokeWidth={2} />
        )}
      </span>
      <h3 className="display-sm max-w-lg text-xl text-ink text-balance">{title}</h3>
      <p className="mt-2 max-w-md leading-relaxed text-ink-2 text-pretty">{body}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {connecting ? (
          <Button variant="secondary" onClick={() => void dev.disconnect()}>
            Cancel
          </Button>
        ) : (
          <>
            {canReconnect && (
              <Button variant="primary" onClick={() => void dev.reconnect()}>
                Reconnect
              </Button>
            )}
            <ConnectButton variant={canReconnect || state === "unsupported" ? "secondary" : "primary"} align="center" />
            <Button variant={state === "unsupported" ? "primary" : "secondary"} onClick={() => void dev.connect({ kind: "virtual" })}>
              Try the virtual rover
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
