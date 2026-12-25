/**
 * Replay links: one run of a program, small enough to travel in an address.
 *
 * A link carries what the run was made from (the code, the scene by name with its overrides, the case, the seed,
 * the toolbox functions it imported and the simulator's version), never the recording. Opening it simulates the run
 * again, which gives the same run because the simulator is deterministic. Nothing is uploaded: everything sits after
 * the #, which browsers do not send to the server.
 *
 *   https://.../replay#run=zH4sIAAAAA...
 */
import type { Behaviour } from "@/lib/sim";
import { COURSE_TOOLBOX } from "./course-toolbox";
import { SCENES, placed, resolveScene, resolveWorlds, withAutopilot, withRover } from "./scenes";
import { type ToolboxEntry, courseVersions, toolboxImports, usesToolbox } from "./toolbox";
import type { LabVariant, LabWorld, NoiseInput, ProgramKind, RoverInput, Scene, SceneInput } from "./types";

/**
 * Goes up whenever a change to the simulator can alter how an old program plays back (the rover's physics, the
 * sensors, the clock). A link made under another number still opens; the page says the run may differ.
 */
export const SIM_VERSION = 1;

export type ReplaySpec = {
  /** The simulator version the run was made with. */
  sim: number;
  kind: ProgramKind;
  code: string;
  /** The lab's scene as the lesson wrote it: a name, or a name with overrides. */
  scene?: SceneInput;
  /** The case the run was in, when the lab has several. */
  variant?: LabVariant;
  noise?: NoiseInput;
  /** The lab's own rover, in every case: changes to the reference rover, "cargo" or "arm". */
  rover?: RoverInput;
  /** A race on generated tracks: the seeds of all its tracks, in order. The run in the link is on the one its `variant` names. */
  tracks?: number[];
  /** A project in generated rooms: the seeds of all its rooms, in order. The run in the link is in the one its `variant` names. */
  rooms?: number[];
  /** Seeds the simulator's noise and Python's `random`. Left out, the simulator's own. */
  seed?: number;
  /** Cap on simulated seconds. */
  maxTime?: number;
  pen?: boolean;
  show?: { range?: boolean; heading?: boolean; coverage?: boolean };
  /** The lab's `autopilot`: the lesson drove. */
  autopilot?: Behaviour;
  /** The toolbox functions the program needs, those its functions import included, as they were when it ran. */
  toolbox?: { name: string; source: string; lesson: string }[];
  /** The lab the run was made in. */
  lab?: string;
  /** A moment in the run to open at, in seconds. */
  t?: number;
  /** How the lab's recorder looked: the states of its machine in order, the colours it gave them, and the distance its `estimate` check allows, m. */
  states?: string[];
  colours?: Record<string, string>;
  within?: number;
};

/** What the lab called the world of this run, when the scene's own name would mean nothing to a reader: "Room 3", for "Generated room 18". */
export function replayName(spec: ReplaySpec): string | undefined {
  return spec.rooms || spec.tracks ? spec.variant?.label : undefined;
}

/** What a `ClipQuiz` is given: a short failing run of a rover or of the arm, written out by the lesson. */
export type ClipSpec = {
  /** The scene's name says which robot it is about: "sorting-bench", or `{ base: "arm-bench", items: [...] }`, is a clip of the arm. */
  scene: SceneInput;
  code: string;
  seed?: number;
  /** Seconds of the run to keep. */
  duration: number;
  payload?: boolean;
  rover?: LabVariant["rover"];
  noise?: NoiseInput;
  /** The lab's `autopilot`: a built-in behaviour drives while the program runs beside it, as 7.5's filter does. */
  autopilot?: Behaviour;
};

/* -------------------------------------------------------------------------- */
/*  Packing                                                                   */
/* -------------------------------------------------------------------------- */

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array | null {
  try {
    return Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0));
  } catch {
    return null;
  }
}

async function throughStream(bytes: Uint8Array, stream: { readable: ReadableStream<Uint8Array>; writable: WritableStream<BufferSource> }): Promise<Uint8Array> {
  const writer = stream.writable.getWriter();
  // The write only settles once the other end is read, so do not wait for it here.
  void writer.write(bytes as BufferSource).then(() => writer.close()).catch(() => {});
  const chunks: Uint8Array[] = [];
  const reader = stream.readable.getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  const out = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

/**
 * A run as text for an address: "z" and the JSON deflated, or "j" and the JSON as it is where the browser cannot
 * compress. Both are base64url.
 */
export async function packReplay(spec: ReplaySpec): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(spec));
  if (typeof CompressionStream !== "undefined") {
    try {
      return "z" + toBase64Url(await throughStream(json, new CompressionStream("deflate-raw") as unknown as { readable: ReadableStream<Uint8Array>; writable: WritableStream<BufferSource> }));
    } catch {
      // Fall through to the plain form.
    }
  }
  return "j" + toBase64Url(json);
}

function isSpec(value: unknown): value is ReplaySpec {
  if (!value || typeof value !== "object") return false;
  const spec = value as Record<string, unknown>;
  return typeof spec.code === "string" && typeof spec.sim === "number" && (spec.kind === "rover" || spec.kind === "arm" || spec.kind === "motor");
}

/** What `packReplay` made, read back. Null when the text is something else, or was cut short on the way. */
export async function unpackReplay(packed: string): Promise<ReplaySpec | null> {
  const bytes = fromBase64Url(packed.slice(1));
  if (!bytes) return null;
  try {
    let json = bytes;
    if (packed[0] === "z") {
      if (typeof DecompressionStream === "undefined") return null;
      json = await throughStream(bytes, new DecompressionStream("deflate-raw") as unknown as { readable: ReadableStream<Uint8Array>; writable: WritableStream<BufferSource> });
    } else if (packed[0] !== "j") return null;
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(json));
    return isSpec(value) ? value : null;
  } catch {
    return null;
  }
}

/** Longest link worth making. Past this, messaging apps and some browsers start cutting addresses short. */
export const REPLAY_LIMIT = 8000;

/** The address of the replay page with this run in its fragment. `page` is any address on the site. Null when the run is too long to send this way. */
export async function replayLink(page: string, spec: ReplaySpec): Promise<string | null> {
  const packed = await packReplay(spec);
  if (packed.length > REPLAY_LIMIT) return null;
  const url = new URL("/replay", page);
  url.hash = `run=${packed}`;
  return url.href;
}

/** The packed run in a replay link, in the fragment of one, or in the bare text itself. Null when there is none. */
export function readReplayLink(text: string): string | null {
  const trimmed = text.trim();
  const hash = trimmed.includes("#") ? trimmed.slice(trimmed.indexOf("#") + 1) : trimmed;
  const packed = hash.includes("=") ? new URLSearchParams(hash).get("run") : hash;
  return packed && /^[zj][A-Za-z0-9_-]+$/.test(packed) ? packed : null;
}

/* -------------------------------------------------------------------------- */
/*  From a link back to a world to run in                                     */
/* -------------------------------------------------------------------------- */

/**
 * The world a replay runs in, worked out the way the lab that made it worked it out.
 * Throws a SceneError when the link names a scene this version of the course does not have.
 */
export function replayWorld(spec: ReplaySpec): LabWorld {
  const scene = withRover(resolveScene(spec.kind, spec.scene), spec.rover);
  const variant = spec.variant ? [{ ...spec.variant, label: spec.variant.label ?? spec.variant.call ?? "Replay" }] : undefined;
  const found = resolveWorlds(spec.kind, scene, variant, spec.noise)[0];
  const seed = spec.seed ?? found.seed;
  const world = placed({ ...found, seed, scene: withAutopilot(found.scene, spec.autopilot) });
  if (world.scene.kind !== "rover" || (spec.pen === undefined && spec.show === undefined)) return { ...world, seed };
  return { ...world, seed, scene: { ...world.scene, ...(spec.pen === undefined ? {} : { pen: spec.pen }), ...(spec.show === undefined ? {} : { show: { ...world.scene.show, ...spec.show } }) } };
}

/** Whether a clip is about the arm: its scene, or the one it starts from, is an arm's. */
function clipKind(scene: SceneInput): "rover" | "arm" {
  const name = typeof scene === "string" ? scene : scene?.base;
  return name !== undefined && (SCENES as Record<string, Scene>)[name]?.kind === "arm" ? "arm" : "rover";
}

/** The world a clip runs in: a rover scene with the clip's own rover, package, noise and seed, or an arm's scene. */
export function clipWorld(clip: ClipSpec): LabWorld {
  const kind = clipKind(clip.scene);
  const scene = withAutopilot(resolveScene(kind, clip.scene), clip.autopilot);
  const world = resolveWorlds(kind, scene, [{ label: "Clip", rover: clip.rover, payload: clip.payload, noise: clip.noise, seed: clip.seed }])[0];
  return { ...world, label: "" };
}

/**
 * The toolbox functions a clip's program imports: always the course's own, newest version. A clip shows everyone the
 * same run, and its question is about that run, so a learner's `bfs` is no part of it.
 */
export function clipToolbox(clip: ClipSpec): ToolboxEntry[] | undefined {
  return usesToolbox(clip.code) ? courseVersions(toolboxImports(clip.code), null, COURSE_TOOLBOX).entries : undefined;
}
