import { LinkError, unsupportedError } from "./errors";
import { toBytes } from "./protocol";
import type { Transport, TransportEvents } from "./transport";

const LOOPBACK = /^(localhost|127(?:\.\d{1,3}){3}|\[::1\])$/i;

/**
 * Tidy what a learner typed into a `ws://` or `wss://` address: "192.168.1.42:81" gets the `ws://`
 * it is missing, and `http://` becomes `ws://`. Throws a `LinkError` that says what is wrong.
 */
export function normaliseSocketUrl(input: string): string {
  const text = input.trim();
  if (!text) throw new LinkError("open-failed", "Type the robot's address first.", "It looks like ws://192.168.1.42:81");
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `ws://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new LinkError("open-failed", "That is not an address this page understands.", "It looks like ws://192.168.1.42:81");
  }
  if (url.protocol === "http:") url.protocol = "ws:";
  if (url.protocol === "https:") url.protocol = "wss:";
  if (url.protocol !== "ws:" && url.protocol !== "wss:") {
    throw new LinkError("open-failed", "The address has to start with ws:// or wss://.", "It looks like ws://192.168.1.42:81");
  }
  return url.toString();
}

/** True when a secure page is asked to open an insecure socket to another machine, which browsers refuse. */
export function isBlockedMixedContent(url: string, pageProtocol: string): boolean {
  try {
    const parsed = new URL(url);
    return pageProtocol === "https:" && parsed.protocol === "ws:" && !LOOPBACK.test(parsed.hostname);
  } catch {
    return false;
  }
}

export type WebSocketLike = {
  binaryType: string;
  readonly readyState: number;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
  send(data: string | Uint8Array): void;
  close(): void;
};

export type WebSocketOptions = {
  /** Send binary frames instead of text. Default false: text frames suit most small web servers. */
  binary?: boolean;
  /** How long to wait for the socket to open, ms. Default 5000. */
  timeoutMs?: number;
  /** Swap in a socket implementation, for tests. Defaults to the global `WebSocket`. */
  create?: (url: string) => WebSocketLike;
};

/**
 * A robot, or a bridge to one, on the network. The socket carries the same bytes as a serial cable:
 * text or binary frames, cut wherever the sender likes.
 */
export class WebSocketTransport implements Transport {
  readonly kind = "websocket" as const;
  readonly url: string;
  readonly label: string;
  private options: WebSocketOptions;
  private socket: WebSocketLike | null = null;
  private events: TransportEvents | null = null;

  constructor(url: string, options: WebSocketOptions = {}) {
    this.url = normaliseSocketUrl(url);
    this.options = options;
    let host = this.url;
    try {
      host = new URL(this.url).host;
    } catch {
      // Keep the whole address as the label.
    }
    this.label = host;
  }

  open(events: TransportEvents): Promise<void> {
    if (!this.options.create && typeof WebSocket === "undefined") return Promise.reject(unsupportedError("websocket"));
    if (typeof location !== "undefined" && isBlockedMixedContent(this.url, location.protocol)) {
      return Promise.reject(
        new LinkError(
          "insecure",
          "A secure page cannot open a plain ws:// connection to another machine.",
          "Use a wss:// address, run a bridge on this computer and connect to ws://localhost, or open the course over http on your own network.",
        ),
      );
    }
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      let socket: WebSocketLike;
      try {
        socket = this.options.create ? this.options.create(this.url) : (new WebSocket(this.url) as unknown as WebSocketLike);
      } catch {
        reject(new LinkError("open-failed", "The browser refused that address.", "It looks like ws://192.168.1.42:81"));
        return;
      }
      socket.binaryType = "arraybuffer";
      const unreachable = () =>
        new LinkError(
          "open-failed",
          "Could not reach the robot on the network.",
          "Check the address, that the robot is switched on, and that it is on the same Wi-Fi as this computer.",
        );
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
        try {
          socket.close();
        } catch {
          // Never opened.
        }
        reject(unreachable());
      }, this.options.timeoutMs ?? 5000);

      socket.onopen = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.socket = socket;
        this.events = events;
        resolve();
      };
      socket.onmessage = (event) => {
        const data = event.data;
        if (typeof data === "string") this.events?.onData(toBytes(data));
        else if (data instanceof ArrayBuffer) this.events?.onData(new Uint8Array(data));
        else if (ArrayBuffer.isView(data)) this.events?.onData(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
      };
      socket.onerror = () => {
        // Browsers say nothing useful here on purpose; onclose follows and carries the outcome.
      };
      socket.onclose = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(unreachable());
          return;
        }
        const current = this.events;
        this.events = null;
        this.socket = null;
        current?.onClose(null);
      };
    });
  }

  async write(data: Uint8Array): Promise<void> {
    const socket = this.socket;
    if (!socket || socket.readyState !== 1) throw new LinkError("lost", "The network connection is closed.");
    if (this.options.binary) socket.send(data);
    else socket.send(String.fromCharCode(...data));
  }

  async close(): Promise<void> {
    const socket = this.socket;
    this.events = null;
    this.socket = null;
    if (!socket) return;
    socket.onclose = null;
    socket.onmessage = null;
    try {
      socket.close();
    } catch {
      // Already closed.
    }
  }
}
