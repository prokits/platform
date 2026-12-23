"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { LinkProblem } from "./errors";
import type { DeviceLink, LinkState, LinkStatus, Telemetry, WheelCommand } from "./link";
import type { DeviceInfo } from "./protocol";
import { type ConnectRequest, type RememberedDevice, type WireLine, device } from "./store";
import type { HardwareSupport } from "./support";
import type { TransportKind } from "./transport";
import type { VirtualRoverTransport } from "./virtual";

const SERVER_STATUS: LinkStatus = {
  state: "idle",
  transport: null,
  label: null,
  info: null,
  error: null,
  stale: false,
  restarts: 0,
  holding: false,
  suspended: false,
  stopped: false,
  telemetryHz: 0,
};
const SERVER_COMMAND: WheelCommand = { left: 0, right: 0 };
const NO_WIRE: readonly WireLine[] = [];

const serverStatus = (): LinkStatus => SERVER_STATUS;
const serverNull = (): null => null;
const serverCommand = (): WheelCommand => SERVER_COMMAND;
const serverWire = (): readonly WireLine[] => NO_WIRE;

export type DeviceHandle = {
  /** `unsupported | idle | connecting | connected | lost | error`. */
  state: LinkState;
  isConnected: boolean;
  /** Everything about the connection. `state`, `info` and `error` are also lifted out below for convenience. */
  status: LinkStatus;
  /** The robot's spec sheet and optional parts, once connected. */
  info: DeviceInfo | null;
  /** What went wrong and what to do, when `state` is `error`, `lost` or `unsupported`. */
  error: LinkProblem | null;
  /** How the robot is connected. */
  transport: TransportKind | null;
  /** The robot's name for the UI: its firmware name once connected, otherwise the port's. */
  name: string | null;
  /** What this browser can do. Null during server rendering and the first client render. */
  support: HardwareSupport | null;
  /** The last robot connected from this browser. */
  remembered: RememberedDevice | null;
  /** Never throws. Resolves true when connected; otherwise the reason is in `error`. */
  connect: (request: ConnectRequest) => Promise<boolean>;
  reconnect: () => Promise<boolean>;
  disconnect: () => Promise<void>;
  /** Emergency stop. */
  stop: () => void;
  /** The link itself, for commands: `link.wheels(l, r)`, `link.hold()`, `link.beep()`. */
  link: DeviceLink;
};

/** The app's robot connection. Re-renders when the connection changes, not on every telemetry line. */
export function useDevice(): DeviceHandle {
  const status = useSyncExternalStore(device.subscribeStatus, device.getStatus, serverStatus);
  const support = useSyncExternalStore(device.subscribeSupport, device.getSupport, serverNull);
  const remembered = useSyncExternalStore(device.subscribeRemembered, device.getRemembered, serverNull);
  const connect = useCallback((request: ConnectRequest) => device.connect(request), []);
  const reconnect = useCallback(() => device.reconnect(), []);
  const disconnect = useCallback(() => device.disconnect(), []);
  const stop = useCallback(() => device.link.emergencyStop(), []);
  return useMemo(
    () => ({
      state: status.state,
      isConnected: status.state === "connected",
      status,
      info: status.info,
      error: status.error,
      transport: status.transport,
      name: status.transport === "virtual" ? "Virtual rover" : (status.info?.name ?? status.label),
      support,
      remembered,
      connect,
      reconnect,
      disconnect,
      stop,
      link: device.link,
    }),
    [status, support, remembered, connect, reconnect, disconnect, stop],
  );
}

/** The latest telemetry, or null when nothing is connected. Re-renders on every line the robot sends. */
export function useTelemetry(): Telemetry | null {
  return useSyncExternalStore(device.subscribeTelemetry, device.getTelemetry, serverNull);
}

/**
 * Recent telemetry, oldest first, for plots. Re-renders on every line. The array is the store's own
 * and is reused between renders: read from it while rendering, do not hold on to it.
 */
export function useTelemetryHistory(): readonly Telemetry[] {
  useSyncExternalStore(device.subscribeTelemetry, device.getTelemetry, serverNull);
  return device.history;
}

/** What this browser can do. Null on the server and during the first client render. */
export function useHardwareSupport(): HardwareSupport | null {
  return useSyncExternalStore(device.subscribeSupport, device.getSupport, serverNull);
}

/** The wheel command the link is holding right now, each side −1 to 1. */
export function useWheelCommand(): WheelCommand {
  return useSyncExternalStore(device.subscribeCommand, device.getCommand, serverCommand);
}

/** The last couple of hundred lines that crossed the wire, oldest first. */
export function useWireLog(): readonly WireLine[] {
  return useSyncExternalStore(device.subscribeWire, device.getWire, serverWire);
}

/**
 * The virtual rover, while it is the connected robot, otherwise null. Lets a page draw where the rover
 * really is (`rover.pose()`, `rover.world`) or put it back at the start (`rover.reset()`).
 */
export function useVirtualRover(): VirtualRoverTransport | null {
  const status = useSyncExternalStore(device.subscribeStatus, device.getStatus, serverStatus);
  return status.state === "connected" && status.transport === "virtual" ? device.virtual : null;
}
