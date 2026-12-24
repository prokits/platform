import { type CorridorName, type Way, CORRIDOR_NAMES, corridorOf } from "./corridors";
import { type Network, KNOBS } from "./network";
import type { TestStart } from "./session";

/**
 * One run of a taught network, small enough to travel in an address: the network's 113 numbers, the start and the
 * world. Opening the link drives it again, which gives the same run. Everything sits after the #, which browsers do not
 * send to the server.
 *
 *   https://.../replay#drive=AQEA...
 */
export type SharedDrive = {
  /** The simulator version the run was made with (`SIM_VERSION`). */
  sim: number;
  scene: CorridorName;
  way: Way;
  knobs: Network;
  start: TestStart["start"];
  seed: number;
  world: number | null;
};

const FORMAT = 1;
const HEAD = 11;
const SIZE = HEAD + 8 * (3 + KNOBS);

/** The run as text for an address: about 1,250 letters. */
export function packDrive(drive: SharedDrive): string {
  const bytes = new Uint8Array(SIZE);
  const view = new DataView(bytes.buffer);
  bytes[0] = FORMAT;
  bytes[1] = drive.sim;
  bytes[2] = CORRIDOR_NAMES.indexOf(drive.scene) * 2 + (drive.way === "clockwise" ? 1 : 0);
  view.setUint32(3, drive.seed);
  view.setInt32(7, drive.world ?? -1);
  [drive.start.x, drive.start.y, drive.start.theta, ...drive.knobs].forEach((value, i) => view.setFloat64(HEAD + 8 * i, value));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** What `packDrive` made, read back. Null when the text is something else, or was cut short on the way. */
export function unpackDrive(text: string): SharedDrive | null {
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0));
  } catch {
    return null;
  }
  const scene = CORRIDOR_NAMES[bytes[2] >> 1];
  if (bytes.length !== SIZE || bytes[0] !== FORMAT || !scene) return null;
  const view = new DataView(bytes.buffer);
  const numbers = Float64Array.from({ length: 3 + KNOBS }, (_, i) => view.getFloat64(HEAD + 8 * i));
  if (!numbers.every(Number.isFinite)) return null;
  const world = view.getInt32(7);
  return {
    sim: bytes[1],
    scene,
    way: bytes[2] & 1 ? "clockwise" : "anticlockwise",
    knobs: numbers.slice(3),
    start: { x: numbers[0], y: numbers[1], theta: numbers[2] },
    seed: view.getUint32(3),
    world: world < 0 ? null : world,
  };
}

export const startOf = ({ scene, way, start, seed, world }: SharedDrive): TestStart => ({ corridor: corridorOf(scene, way), start, seed, world });

/** The address of the replay page with this run in its fragment. `page` is any address on the site. */
export function driveLink(page: string, drive: SharedDrive): string {
  const url = new URL("/replay", page);
  url.hash = `drive=${packDrive(drive)}`;
  return url.href;
}

/** The packed run in a replay address's fragment, or null when it carries none. */
export const readDriveLink = (hash: string): string | null => new URLSearchParams(hash.replace(/^#/, "")).get("drive");
