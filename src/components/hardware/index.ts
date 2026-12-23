/**
 * UI for the real-hardware connection. Everything here reads the one shared connection in
 * `@/lib/hardware`, so any number of these can be on a page and they always agree.
 *
 * - `ConnectButton`      connect, see what is connected, disconnect.
 * - `DevicePanel`        drive by hand, live sensors, Stop.
 * - `UnsupportedNotice`  what to use instead, in browsers that cannot reach a USB robot.
 * - `LiveRange`, `LiveLine`, `LiveEncoders`  small live readouts to drop into a lesson.
 */
export { ConnectButton, type ConnectButtonProps, CONNECTION_NAME, describeParts, unavailableReason } from "./connect-button";
export { DevicePanel, type DevicePanelProps } from "./device-panel";
export { UnsupportedNotice, type UnsupportedNoticeProps, adviceFor } from "./unsupported-notice";
export { LiveRange, type LiveRangeProps, LiveLine, type LiveLineProps, LiveEncoders, type LiveEncodersProps } from "./live";
export { JogPad, type JogPadProps, mixStick } from "./jog-pad";
export { WireMonitor } from "./wire-monitor";
export { VirtualRoom } from "./virtual-room";
export { LineBars, RangePlot, Reading, StateDot, WheelBar, stateLabel } from "./parts";
