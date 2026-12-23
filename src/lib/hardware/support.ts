/**
 * What this browser can do. Every function here is safe to call during server rendering (it answers
 * "no"), and none of them touches `navigator` until it is called.
 */

export function isWebSerialSupported(): boolean {
  return typeof navigator !== "undefined" && "serial" in navigator && typeof window !== "undefined" && window.isSecureContext;
}

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== "undefined" && "bluetooth" in navigator && typeof window !== "undefined" && window.isSecureContext;
}

export function isWebSocketSupported(): boolean {
  return typeof WebSocket !== "undefined";
}

export type BrowserName = "chrome" | "edge" | "opera" | "safari" | "firefox" | "other";

/** A best guess at the browser, only ever used to word advice. Feature checks decide what works. */
export function detectBrowser(): BrowserName {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return "edge";
  if (/OPR\//.test(ua)) return "opera";
  if (/Firefox\/|FxiOS\//.test(ua)) return "firefox";
  // Every browser on iOS is Safari underneath, and none of them has Web Serial.
  if (/iPhone|iPad|iPod/.test(ua)) return "safari";
  if (/Chrome\/|CriOS\//.test(ua)) return "chrome";
  if (/Safari\//.test(ua)) return "safari";
  return "other";
}

export function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod/.test(navigator.userAgent);
}

export type HardwareSupport = {
  /** Web Serial: USB cables. */
  readonly serial: boolean;
  /** Web Bluetooth. */
  readonly bluetooth: boolean;
  readonly websocket: boolean;
  /** False on plain http pages other than localhost, where browsers hide the hardware APIs. */
  readonly secure: boolean;
  readonly browser: BrowserName;
  readonly mobile: boolean;
};

export function detectSupport(): HardwareSupport {
  return {
    serial: isWebSerialSupported(),
    bluetooth: isWebBluetoothSupported(),
    websocket: isWebSocketSupported(),
    secure: typeof window !== "undefined" ? window.isSecureContext : false,
    browser: detectBrowser(),
    mobile: isMobileDevice(),
  };
}
