"use client";

import { Bluetooth, Bot, ChevronDown, LoaderCircle, type LucideIcon, Plug, RotateCw, Usb, Wifi } from "lucide-react";
import { Popover } from "radix-ui";
import { type FormEvent, type ReactNode, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { LinkError } from "@/lib/hardware/errors";
import type { DeviceInfo } from "@/lib/hardware/protocol";
import { type DeviceHandle, useDevice } from "@/lib/hardware/react";
import type { ConnectRequest } from "@/lib/hardware/store";
import type { HardwareSupport } from "@/lib/hardware/support";
import type { TransportKind } from "@/lib/hardware/transport";
import { isBlockedMixedContent, normaliseSocketUrl } from "@/lib/hardware/websocket";
import { StateDot, stateLabel } from "./parts";

/** How a robot is connected, in the words the menu uses. */
export const CONNECTION_NAME: { readonly [K in TransportKind]: string } = {
  serial: "USB cable",
  bluetooth: "Bluetooth",
  websocket: "Wi-Fi or network",
  virtual: "In this page",
};

/** The parts a robot says it has, as a sentence fragment: "Range sensor, encoders, 3 line sensors". */
export function describeParts(info: DeviceInfo): string {
  const parts = ["range sensor"];
  if (info.caps.encoders) parts.push("encoders");
  if (info.caps.line > 0) parts.push(`${info.caps.line} line ${info.caps.line === 1 ? "sensor" : "sensors"}`);
  if (info.caps.bumper) parts.push("bumper");
  if (info.caps.heading) parts.push("gyro");
  if (info.caps.scan > 0) parts.push("scanner");
  if (info.caps.led) parts.push("light");
  if (info.caps.beep) parts.push("buzzer");
  if (info.caps.battery) parts.push("battery sense");
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Why a kind of connection is not on offer in this browser, or null when it is. */
export function unavailableReason(kind: "serial" | "bluetooth", support: HardwareSupport | null): string | null {
  if (!support || support[kind]) return null;
  if (!support.secure) return "Needs a page on https or localhost";
  if (kind === "serial" && support.mobile) return "Not on phones or tablets. Use a computer";
  return "Needs Chrome or Edge on a computer";
}

export type ConnectButtonProps = {
  size?: "sm" | "md" | "lg";
  /** How loud the button is while nothing is connected. Once connected it is always quiet. */
  variant?: "primary" | "secondary";
  /** Which edge of the button the menu lines up with. */
  align?: "start" | "center" | "end";
  /** The words on the button while nothing is connected. */
  label?: string;
  className?: string;
};

/**
 * The one way to connect a robot, anywhere in the course. Nothing connected: it opens a menu of ways
 * to connect. Connected: it shows the robot's name, and the menu has its details and Disconnect.
 * Every copy of this button shows the same shared connection.
 */
export function ConnectButton({ size = "md", variant = "primary", align = "start", label = "Connect robot", className }: ConnectButtonProps) {
  const dev = useDevice();
  const [open, setOpen] = useState(false);

  const connect = async (request: ConnectRequest) => {
    // Close first: the browser's own device chooser is about to open on top.
    setOpen(false);
    const ok = await dev.connect(request);
    // A failure needs reading. Bring the menu back with the reason in it.
    if (!ok && dev.link.status.state === "error") setOpen(true);
  };
  const reconnect = async () => {
    setOpen(false);
    const ok = await dev.reconnect();
    if (!ok && dev.link.status.state === "error") setOpen(true);
  };

  const { state } = dev;
  const quiet = state === "connected" || state === "connecting";
  const iconSize = size === "sm" ? "size-4" : "size-[1.125rem]";

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button variant={quiet ? "secondary" : variant} size={size} className={cn("max-w-full", className)} aria-label={state === "connected" ? `${dev.name ?? "Robot"}, connected. Connection details` : undefined}>
          {state === "connected" ? (
            <>
              <StateDot state={state} stale={dev.status.stale} />
              <span className="min-w-0 truncate">{dev.name ?? "Robot"}</span>
              <ChevronDown className={cn(iconSize, "shrink-0 text-ink-3")} strokeWidth={2.5} aria-hidden />
            </>
          ) : state === "connecting" ? (
            <>
              <LoaderCircle className={cn(iconSize, "shrink-0 motion-safe:animate-spin")} strokeWidth={2.5} aria-hidden />
              Connecting
            </>
          ) : (
            <>
              <Plug className={cn(iconSize, "shrink-0")} strokeWidth={2.25} aria-hidden />
              {label}
            </>
          )}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align={align}
          sideOffset={10}
          collisionPadding={12}
          aria-label={state === "connected" ? "Connected robot" : "Connect a robot"}
          className={cn(
            "z-50 w-[min(23rem,calc(100vw-1.5rem))] origin-(--radix-popover-content-transform-origin) rounded-lg bg-raised p-2 shadow-pop outline-none",
            "data-[state=open]:animate-pop-in",
          )}
        >
          {state === "connected" ? (
            <Connected dev={dev} onDone={() => setOpen(false)} />
          ) : state === "connecting" ? (
            <Connecting dev={dev} />
          ) : (
            <Choices dev={dev} connect={connect} reconnect={reconnect} />
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/* --------------------------------- the menu -------------------------------- */

function Choice({ icon: Icon, title, note, unavailable, tone = "cyan", onClick }: { icon: LucideIcon; title: string; note: string; unavailable?: string | null; tone?: "cyan" | "accent"; onClick: () => void }) {
  const off = Boolean(unavailable);
  return (
    <button
      type="button"
      // Stays focusable when unavailable, so the reason can be read out.
      aria-disabled={off || undefined}
      onClick={off ? undefined : onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-md px-2.5 py-2.5 text-left transition-[background-color,transform] duration-150 ease-out",
        off ? "cursor-not-allowed" : "hover:bg-sunken active:scale-[0.98]",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "inline-flex size-10 shrink-0 items-center justify-center rounded-full",
          off ? "bg-sunken text-ink-4" : tone === "accent" ? "bg-accent-soft text-accent" : "bg-cyan-soft text-cyan",
        )}
      >
        <Icon className="size-5" strokeWidth={2.25} />
      </span>
      <span className="min-w-0">
        <span className={cn("block font-bold", off ? "text-ink-3" : "text-ink")}>{title}</span>
        <span className="block text-sm leading-snug text-ink-3">{unavailable ?? note}</span>
      </span>
    </button>
  );
}

function Problem({ dev }: { dev: DeviceHandle }) {
  const problem = dev.error;
  if (!problem || (dev.state !== "error" && dev.state !== "lost")) return null;
  return (
    <div role="alert" className="mb-1.5 rounded-md bg-red-soft px-3.5 py-3 text-[0.9375rem] leading-snug">
      <p className="font-bold text-red">{problem.message}</p>
      {problem.hint && <p className="mt-1 text-ink-2">{problem.hint}</p>}
    </div>
  );
}

function Choices({ dev, connect, reconnect }: { dev: DeviceHandle; connect: (request: ConnectRequest) => void; reconnect: () => void }) {
  const { support, remembered } = dev;
  const [network, setNetwork] = useState(false);
  const serialOff = unavailableReason("serial", support);
  const bluetoothOff = unavailableReason("bluetooth", support);
  const canReconnect =
    remembered !== null &&
    ((remembered.kind === "serial" && !serialOff) || (remembered.kind === "bluetooth" && !bluetoothOff) || (remembered.kind === "websocket" && Boolean(remembered.url)));

  if (network) return <NetworkForm initial={remembered?.kind === "websocket" ? (remembered.url ?? "") : ""} onBack={() => setNetwork(false)} onConnect={(url) => connect({ kind: "websocket", url })} />;

  return (
    <div>
      <Problem dev={dev} />
      {canReconnect && remembered && (
        <>
          <Choice icon={RotateCw} tone="accent" title={`Reconnect to ${remembered.label}`} note={`The robot you used last time, over ${CONNECTION_NAME[remembered.kind].toLowerCase()}`} onClick={reconnect} />
          <div className="mx-2.5 my-1.5 border-t border-line" />
        </>
      )}
      <Choice icon={Usb} title="USB cable" note="Arduino, ESP32 or Pico, plugged into this computer" unavailable={serialOff} onClick={() => connect({ kind: "serial" })} />
      <Choice icon={Bluetooth} title="Bluetooth" note="An ESP32 robot, with no cable trailing behind it" unavailable={bluetoothOff} onClick={() => connect({ kind: "bluetooth" })} />
      <Choice icon={Wifi} title="Wi-Fi or network" note="A robot or bridge with a ws:// address" onClick={() => setNetwork(true)} />
      <div className="mx-2.5 my-1.5 border-t border-line" />
      <Choice icon={Bot} tone="accent" title="Virtual rover" note="No robot yet? This one lives in the page" onClick={() => connect({ kind: "virtual" })} />
    </div>
  );
}

function NetworkForm({ initial, onBack, onConnect }: { initial: string; onBack: () => void; onConnect: (url: string) => void }) {
  const id = useId();
  const [url, setUrl] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    try {
      const clean = normaliseSocketUrl(url);
      if (isBlockedMixedContent(clean, window.location.protocol)) {
        setError("This page is on https, and browsers will not let it open a plain ws:// address on another machine. Use a wss:// address, or run the course on localhost.");
        return;
      }
      onConnect(clean);
    } catch (cause) {
      setError(cause instanceof LinkError ? [cause.message, cause.hint].filter(Boolean).join(" ") : "That address did not work.");
    }
  };

  return (
    <form onSubmit={submit} className="p-2.5">
      <label htmlFor={id} className="block font-bold text-ink">
        Robot address
      </label>
      <p className="mt-0.5 text-sm leading-snug text-ink-3">The robot, or a bridge to it, has to speak Setpoint Link over a WebSocket.</p>
      <input
        id={id}
        value={url}
        onChange={(event) => {
          setUrl(event.target.value);
          setError(null);
        }}
        placeholder="ws://192.168.1.42:81"
        autoFocus
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        inputMode="url"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="mt-3 h-11 w-full rounded-md border-2 border-line-strong bg-surface px-3 font-mono text-[0.9375rem] text-ink placeholder:text-ink-4 aria-invalid:border-red"
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm leading-snug text-red">
          {error}
        </p>
      )}
      <div className="mt-3.5 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}>
          Back
        </Button>
        <Button variant="primary" size="sm" type="submit">
          Connect
        </Button>
      </div>
    </form>
  );
}

function Connecting({ dev }: { dev: DeviceHandle }) {
  return (
    <div className="p-2.5">
      <p className="font-bold text-ink">Waiting for the robot to say hello</p>
      <p className="mt-1 text-sm leading-snug text-ink-3">Many boards restart when their port opens, so this can take a couple of seconds.</p>
      <div className="mt-3.5 flex justify-end">
        <Button variant="secondary" size="sm" onClick={() => void dev.disconnect()}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-1.5">
      <dt className="w-24 shrink-0 text-ink-3">{label}</dt>
      <dd className="tabular min-w-0 font-semibold text-ink">{children}</dd>
    </div>
  );
}

function Connected({ dev, onDone }: { dev: DeviceHandle; onDone: () => void }) {
  const { info, status } = dev;
  return (
    <div className="p-2.5">
      <p className="flex items-center gap-2 font-bold text-ink">
        <StateDot state={status.state} stale={status.stale} />
        <span className="min-w-0 truncate">{dev.name ?? "Robot"}</span>
      </p>
      <p className="mt-0.5 text-sm text-ink-3">{stateLabel(status.state, status.stale)}</p>
      {info && (
        <dl className="mt-2.5 border-y border-line py-1.5 text-sm leading-snug">
          <Fact label="Connection">{status.transport ? CONNECTION_NAME[status.transport] : "Unknown"}</Fact>
          <Fact label="Firmware">
            {info.name} {info.firmware}
          </Fact>
          <Fact label="Parts">{describeParts(info)}</Fact>
          <Fact label="Wheels">
            {Math.round(info.wheelBase * 1000)} mm apart, {Number((info.wheelRadius * 1000).toFixed(1))} mm radius
          </Fact>
          <Fact label="Top speed">{Number(info.maxSpeed.toFixed(2))} m/s</Fact>
        </dl>
      )}
      <div className="mt-3 flex justify-end">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            onDone();
            void dev.disconnect();
          }}
        >
          Disconnect
        </Button>
      </div>
    </div>
  );
}
