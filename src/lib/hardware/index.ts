/**
 * Real-hardware connection layer.
 *
 * - `protocol`  the Setpoint Link codec: pure functions, no DOM.
 * - `link`      `DeviceLink`, the client: handshake, commands, telemetry, safety.
 * - `serial` / `bluetooth` / `websocket` / `virtual`  transports.
 * - `store`     the app's one shared connection, `device`.
 * - `robot`     `HardwareRobot`, the learner-facing robot API on top of a link, for the code lab.
 *
 * React hooks live in `@/lib/hardware/react` so that this entry point stays free of React and can be
 * imported from a worker or a Node script.
 */
export * from "./protocol";
export * from "./errors";
export * from "./transport";
export * from "./support";
export * from "./link";
export * from "./serial";
export * from "./bluetooth";
export * from "./websocket";
export * from "./virtual";
export * from "./store";
export * from "./robot";
