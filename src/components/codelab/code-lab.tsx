"use client";

import { Check, Eye, EyeOff, Link2, LoaderCircle, Lock, Play, RotateCcw, Square, TextCursorInput, TriangleAlert, Wrench } from "lucide-react";
import { Popover } from "radix-ui";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { usePredictionLock } from "@/components/robot/prediction";
import { StageBadge, useConst, useFrame } from "@/components/stage";
import { Button, IconButton } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import {
  type CheckSpec,
  DEFAULT_MAX_TIME,
  type LabKind,
  type LabResult,
  type LabVariant,
  type LabWorld,
  type ReplaySpec,
  type RobotAdapter,
  type RunTarget,
  SIM_VERSION,
  SceneError,
  type SceneInput,
  type SharedLab,
  findBlanks,
  readShareLink,
  replayLink,
  resolveScene,
  resolveWorlds,
  runtime,
  shareLink,
  toolboxImports,
  toolboxStore,
} from "@/lib/python";
import type { RoverNoise } from "@/lib/sim";
import { ChecksPanel } from "./checks-panel";
import { Cell, LabController, TextStore, useLab } from "./controller";
import { CodeEditor, type EditorError, type EditorHandle } from "./editor";
import { Hints } from "./hints";
import { CodeText } from "./inline";
import { useDelayed, useLessonLabel, useRuntimeStatus, useStable } from "./hooks";
import { OutputPanel } from "./output";
import { LaptopStrip, PhoneCode, type PhoneCodeHandle, useNarrowScreen } from "./phone";
import { type Lane, RecorderStrip, lanesFor, recorderHeight } from "./recorder";
import { type SharedRun, registerLab } from "./registry";
import { ToolboxPane, useToolbox } from "./toolbox-pane";
import { Transport } from "./transport";
import { VariantChips } from "./variants";
import { GhostChips } from "./ghosts";
import { LabViewport, ViewportValues, sensorsRead } from "./viewports";

/**
 * A number a run can be summed up by, for a prediction to be compared with: how things stood when it was over.
 * "time" is the program's own seconds. A rover lab also has "distance" (metres driven), "x", "y", "heading" and
 * "range"; a motor lab "angle" and "speed". "plot:<name>" is the last value the program sent to plot() under that name.
 */
export type Measure = "time" | "distance" | "x" | "y" | "heading" | "range" | "angle" | "speed" | `plot:${string}`;

export type CodeLabProps = {
  /** A unique name for this lab. It comes back in results and names the learner's saved code. */
  id: string;
  /** What the program controls: the rover, the planar arm or the single motor. */
  kind: LabKind;
  /** The name of a scene, or an object describing one. Defaults to the plainest scene of this kind. */
  scene?: SceneInput;
  /** The code the learner starts from. A leading blank line and shared indentation are removed. */
  starter: string;
  /** A working answer. "Show solution" unlocks after three runs that do not pass. */
  solution?: string;
  /** What a passing run looks like. Without any, every run that finishes counts as a pass. */
  checks?: CheckSpec[];
  /** Cap on simulated seconds. Defaults to 60. */
  maxTime?: number;
  /** Rover only: sensor and wheel imperfections. */
  noise?: RoverNoise;
  /**
   * Run the program once in each of these cases instead of once in `scene`: the same room with the wall somewhere
   * else, a heavier rover, another seed. Each gets a chip under the picture; choosing one shows that run.
   */
  variants?: LabVariant[];
  /** How many of the `variants` have to pass. Defaults to all of them. */
  require?: number;
  /** Up to three hints, from a nudge to nearly the answer. The learner opens them one at a time; they cost nothing. Write code between backticks. */
  hints?: string[];
  /** On a phone a blank (`___` in the starter) is a field to type in. Give a list for a blank, in the order the blanks appear, to offer choices instead. */
  blankChoices?: string[][];
  /** The lanes of the recorder strip under the picture. Rover labs show `["wheels"]` unless told otherwise; `[]` hides the strip. */
  recorder?: Lane[];
  /** Inside a `<PredictPanel>` whose answer is measured: the number of the run to hand back to it. */
  measure?: Measure;
  /**
   * Keep this many earlier runs in the picture, faint, behind the newest: their trails and their plot lines. A row
   * under the picture names them by the number that changed ("KP 3", "KP 30"). For labs where the learner tries values.
   */
  ghosts?: number;
  /** Rover labs: put the rover's pen down, so its path stays as a solid ink line. For labs that draw a shape. A scene can also say `pen: true`. */
  pen?: boolean;
  /**
   * Rover labs: what the picture shows of the sensors. Left out, the distance sensor's beam and the Range readout
   * appear when the program reads `robot.range()`, and the Heading readout when it reads `robot.heading()`.
   * `show={{ range: true }}` draws the beam whatever the program does; `false` hides it. A scene can say `show` too.
   */
  show?: { range?: boolean; heading?: boolean };
  /**
   * Functions to keep when this lab passes: the names of top-level functions in the learner's program. Each is
   * stored in the learner's toolbox with the helpers it calls and the module-level values it reads, under this lesson.
   */
  saves?: string[];
  /**
   * Functions from earlier labs this lab's programs may import: `toolbox={["forward", "turn"]}` makes
   * `from toolbox import forward, turn` work, and adds a Toolbox tab beside main.py. A lab gets the newest version
   * written before its own lesson; "forward@3.2" asks for one lesson's version.
   */
  toolbox?: string[];
  /** The lesson this lab belongs to, as "3.4". Read from the page inside a lesson; give it only where there is none. */
  lesson?: string;
  /**
   * Height of the editor and the simulation, in pixels, when they sit side by side. Defaults to 500, plus the
   * height of the recorder strip and the row of variant chips when the lab has them, so the picture keeps its size.
   */
  height?: number;
  /** The code can be run but not changed, and nothing is saved. */
  readOnly?: boolean;
  /** Run once, by itself, the first time the lab scrolls into view. */
  autoRun?: boolean;
  /** Save the learner's code under this name instead of `id`. */
  storageKey?: string;
  /** Called when a run passes: it finished without an error and every check passed. */
  onPass?: (result: LabResult) => void;
  /** Called at the end of every run, once playback has reached the end. */
  onResult?: (result: LabResult) => void;
  /** A real robot to run on. When given, a Simulator / Robot switch appears. Rover labs only. */
  hardware?: RobotAdapter | null;
  /** Instructions, shown above the editor. */
  children?: ReactNode;
  className?: string;
};

const STORAGE_PREFIX = "setpoint:codelab:";
const UNLOCK_AFTER = 3;
const DEFAULT_HEIGHT = 500;

/**
 * How tall the code pane has to be to show this program whole, as a CSS length: the pane's 40 px bar, the editor's
 * 24 px of padding, its lines (1.7 × 0.84375 rem each, see the editor's theme) and 10 px for a scrollbar under a
 * line too long for the screen. At least three lines, so a one-line program still looks like a program.
 */
function heightToRead(code: string): string {
  const lines = Math.max(3, code.split("\n").length);
  return `calc(74px + ${lines} * 1.434375rem)`;
}
/** The row of variant chips, px. */
const CHIPS_HEIGHT = 44;

type Saved = { code?: string; failed?: number; passed?: boolean; hints?: number };

function readSaved(key: string): Saved | null {
  try {
    const raw = window.localStorage.getItem(key);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return value && typeof value === "object" ? (value as Saved) : null;
  } catch {
    return null;
  }
}

function writeSaved(key: string, saved: Saved): void {
  try {
    if (saved.code === undefined && !saved.failed && !saved.passed && !saved.hints) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(saved));
  } catch {
    // Storage is full or blocked: the lab still works, it just will not remember.
  }
}

/** Code written inside an MDX template literal arrives indented, with a blank first line. Straighten it. */
export function tidyCode(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(/^(?:[ ]*\n)+/, "").replace(/\s+$/, "").split("\n");
  const indents = lines.filter((line) => line.trim() !== "").map((line) => line.length - line.trimStart().length);
  const cut = indents.length > 0 ? Math.min(...indents) : 0;
  return lines.map((line) => line.slice(Math.min(cut, line.length - line.trimStart().length)).trimEnd()).join("\n") + "\n";
}

const never = () => () => {};
/** True on Apple keyboards, where the run shortcut is Command rather than Control. False on the server. */
function useIsMac(): boolean {
  return useSyncExternalStore(
    never,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );
}

/** A "Send me a link" address this page was opened with, read before anything else can change the address. */
let arrived: SharedLab | null = typeof window === "undefined" ? null : readShareLink(window.location.hash);

/** The code a link brought for this lab, once. Takes the code out of the address bar, so a reload does not bring it back over later work. */
function claimShared(id: string): string | null {
  const live = readShareLink(window.location.hash);
  const found = live?.lab === id ? live : arrived?.lab === id ? arrived : null;
  if (!found) return null;
  arrived = null;
  if (live?.lab === id) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  return found.code;
}

type Notice = { kind: "blank" | "link" | "toolbox"; text: string };

/** "`forward()`", "`forward()` and `turn()`", "`a()`, `b()` and `c()`". */
function callList(names: readonly string[]): string {
  const calls = names.map((name) => `\`${name}()\``);
  return calls.length < 2 ? calls.join("") : `${calls.slice(0, -1).join(", ")} and ${calls[calls.length - 1]}`;
}

/**
 * A place to write Python and watch it drive a simulated robot.
 *
 *   <CodeLab id="first-drive" kind="rover" scene="open-floor" starter={`robot.wheels(0.5, 0.5)\nsleep(2)\nrobot.stop()`}>
 *     Drive forward for two seconds.
 *   </CodeLab>
 */
export function CodeLab(props: CodeLabProps) {
  const { kind, scene, variants, noise, require, pen, show } = props;
  const worldsKey = JSON.stringify([scene ?? null, variants ?? null, noise ?? null, require ?? null, pen ?? null, show ?? null]);
  const resolved = useMemo<{ worlds: LabWorld[] } | { problem: string }>(() => {
    try {
      const made = resolveWorlds(kind, resolveScene(kind, scene), variants, noise);
      // The lab's own pen and sensor settings go for every world it runs in.
      const worlds =
        pen === undefined && show === undefined
          ? made
          : made.map((world) => (world.scene.kind === "rover" ? { ...world, scene: { ...world.scene, ...(pen === undefined ? {} : { pen }), ...(show === undefined ? {} : { show: { ...world.scene.show, ...show } }) } } : world));
      if (require !== undefined && (!variants?.length || !Number.isInteger(require) || require < 1 || require > worlds.length)) {
        return { problem: variants?.length ? `require is ${require}, but this lab has ${worlds.length} variants. Give a whole number from 1 to ${worlds.length}, or leave it out to ask for all of them.` : "require only means something with variants." };
      }
      return { worlds };
    } catch (error) {
      if (error instanceof SceneError) return { problem: error.message };
      throw error;
    }
    // Inline scene and variant objects are new on every render; their JSON says whether they really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, worldsKey]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const origin = useMemo<LabOrigin>(() => ({ scene, variants, noise, pen, show }), [worldsKey]);

  if ("problem" in resolved) {
    return (
      <div className="not-prose rounded-xl border-2 border-line bg-surface px-5 py-4" data-codelab-problem>
        <div className="text-sm font-bold text-red">This code lab is set up wrong</div>
        <div className="mt-1 text-sm leading-snug text-ink-2">{resolved.problem}</div>
      </div>
    );
  }
  // A different lab (or a different save slot) starts from scratch.
  return <Lab key={`${props.storageKey ?? props.id}:${kind}`} {...props} worlds={resolved.worlds} origin={origin} />;
}

/** What the lesson wrote to say where a lab runs: the stuff a replay link carries, since the worlds made from it are far too big to. */
type LabOrigin = Pick<CodeLabProps, "scene" | "variants" | "noise" | "pen" | "show">;

function Lab({
  id,
  kind,
  worlds,
  origin,
  starter: rawStarter,
  solution: rawSolution,
  checks: rawChecks,
  maxTime = DEFAULT_MAX_TIME,
  require,
  hints: rawHints,
  blankChoices,
  recorder,
  measure,
  ghosts: rawGhosts = 0,
  saves: rawSaves,
  toolbox: rawToolbox,
  lesson: givenLesson,
  height,
  readOnly = false,
  autoRun = false,
  storageKey,
  onPass,
  onResult,
  hardware,
  children,
  className,
}: Omit<CodeLabProps, "scene" | "variants" | "noise" | "pen" | "show"> & { worlds: LabWorld[]; origin: LabOrigin }) {
  const starter = useMemo(() => tidyCode(rawStarter), [rawStarter]);
  const solution = useMemo(() => (rawSolution === undefined ? undefined : tidyCode(rawSolution)), [rawSolution]);
  // More than a handful of grey lines cannot be told apart.
  const ghosts = Math.max(0, Math.min(8, Math.floor(rawGhosts)));
  const checksKey = JSON.stringify(rawChecks ?? []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const checks = useMemo<CheckSpec[]>(() => rawChecks ?? [], [checksKey]);
  const hintsKey = JSON.stringify(rawHints ?? []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const hints = useMemo<string[]>(() => (rawHints ?? []).filter((hint) => typeof hint === "string" && hint.trim() !== ""), [hintsKey]);
  const lanesKey = JSON.stringify(recorder ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const lanes = useMemo<Lane[]>(() => lanesFor(kind, recorder), [kind, lanesKey]);
  const key = STORAGE_PREFIX + (storageKey ?? id);
  const robot = kind === "rover" ? (hardware ?? null) : null;
  const saves = useStable(rawSaves);
  const toolboxNames = useStable(rawToolbox);
  const pageLesson = useLessonLabel();
  const lesson = givenLesson ?? pageLesson;
  const toolbox = useToolbox(toolboxNames, lesson);

  const lab = useConst(() => new LabController({ id, kind, worlds, require, checks, maxTime }));
  const doc = useConst(() => new TextStore(starter));
  /** What the lab has to say about the last thing the learner did, on the status line until they do something else. */
  const notice = useConst(() => new Cell<Notice | null>(null));
  const root = useRef<HTMLElement>(null);
  const mainEditor = useRef<EditorHandle>(null);
  const phoneCode = useRef<PhoneCodeHandle>(null);
  const saved = useRef<Saved>({});
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fromLink = useRef(false);
  /** What the lab shares with the other widgets on the page: see registry.ts. */
  const lastRun = useRef<SharedRun | null>(null);
  const shared = useRef<{ changed: () => void } | null>(null);

  const [file, setFile] = useState<"main" | "solution" | "toolbox">("main");
  const [solutionOpen, setSolutionOpen] = useState(false);
  const [ranFile, setRanFile] = useState<"main" | "solution">("main");
  const [pane, setPane] = useState<"code" | "sim">("code");
  const [editHere, setEditHere] = useState(false);

  const phase = useLab(lab, (l) => l.phase);
  const busy = useLab(lab, (l) => l.busy);
  const animating = useLab(lab, (l) => l.animating);
  const outcome = useLab(lab, (l) => l.outcome);
  const failedRuns = useLab(lab, (l) => l.failedRuns);
  const target = useLab(lab, (l) => l.target);
  const shown = useLab(lab, (l) => l.shown);
  const passed = useLab(lab, (l) => l.result?.passed ?? false);
  const passedBefore = useLab(lab, (l) => l.passedBefore);
  const watching = useLab(lab, (l) => l.phase === "live" && l.duration > 0.05);
  const computeMs = useLab(lab, (l) => l.computeMs);
  const ranCode = useLab(lab, (l) => l.code);
  const hintsOpen = useLab(lab, (l) => l.hintsOpen);
  const said = useSyncExternalStore(notice.subscribe, notice.get, notice.get);
  const docVersion = useSyncExternalStore(doc.subscribe, doc.getVersion, doc.getVersion);
  const starting = useDelayed(phase === "starting", 160);
  const dirty = useSyncExternalStore(
    doc.subscribe,
    () => doc.value !== starter,
    () => false,
  );
  const blanksLeft = useSyncExternalStore(
    doc.subscribe,
    () => findBlanks(doc.value).length > 0,
    () => false,
  );
  // Which sensors the program reads, toolbox functions included: the picture draws a sensor only for a program that looks.
  const toolText = useMemo(() => (toolbox?.entries ?? []).map((entry) => entry.source).join("\n"), [toolbox]);
  const reads = useSyncExternalStore(
    doc.subscribe,
    () => sensorsRead(doc.value, toolText),
    () => sensorsRead(starter, toolText),
  );
  // A starter with blanks keeps its fields on a phone after they are filled in, so it stays something to fill in.
  const hasBlanks = useMemo(() => findBlanks(starter).length > 0, [starter]) || blanksLeft;

  // A screen too narrow for a keyboard gets the program to read and run, not an editor.
  const narrow = useNarrowScreen();
  const phone = narrow && !readOnly && !editHere;
  const lock = usePredictionLock();

  // The world in the picture: the case the learner chose, or the lab's own scene. A real robot has just the one.
  const onSim = target === "sim";
  const cases = worlds.length > 1 || worlds[0].label !== "";
  const world = worlds[onSim ? Math.min(shown, worlds.length - 1) : 0];
  const scene = world.scene;
  const open = Math.min(hintsOpen, hints.length);

  useFrame((dt) => lab.advance(dt), animating);

  /* ---- saving ---------------------------------------------------------- */

  const persist = useCallback(() => {
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (readOnly) return;
    writeSaved(key, { code: doc.value === starter ? undefined : doc.value, failed: lab.failedRuns || undefined, passed: saved.current.passed || undefined, hints: saved.current.hints || undefined });
  }, [key, lab, doc, readOnly, starter]);

  /** What it takes to make the run on screen again, in one of its worlds: what a replay link carries. */
  const replayOf = useCallback(
    (code: string, index: number): ReplaySpec => {
      const names = toolboxImports(code);
      const tools = (lab.toolbox()?.entries ?? []).filter((entry) => names.includes(entry.name)).map(({ name, source, lesson }) => ({ name, source, lesson }));
      return {
        sim: SIM_VERSION,
        kind,
        code,
        lab: id,
        ...(origin.scene === undefined ? {} : { scene: origin.scene }),
        ...(origin.variants?.[index] ? { variant: origin.variants[index] } : {}),
        ...(origin.noise === undefined ? {} : { noise: origin.noise }),
        ...(lab.config.worlds[index]?.seed === undefined ? {} : { seed: lab.config.worlds[index].seed }),
        ...(origin.pen === undefined ? {} : { pen: origin.pen }),
        ...(origin.show === undefined ? {} : { show: origin.show }),
        ...(maxTime === DEFAULT_MAX_TIME ? {} : { maxTime }),
        ...(tools.length > 0 ? { toolbox: tools } : {}),
      };
    },
    [lab, kind, id, origin, maxTime],
  );

  /** "Copy a link to this run": the address that plays the run on screen again, on the clipboard. False when it could not be put there. */
  const copyReplayLink = useCallback(async () => {
    try {
      const link = await replayLink(window.location.href, replayOf(lab.code, lab.shown));
      if (!link) return false;
      await navigator.clipboard.writeText(link);
      return true;
    } catch {
      return false;
    }
  }, [lab, replayOf]);

  // The controller reads these when a run starts and when it ends, so they only need to be current by then.
  useEffect(() => {
    lab.configure({
      id,
      kind,
      worlds,
      require,
      checks,
      maxTime,
      hints: open,
      ghosts,
      toolbox: toolboxNames,
      saves,
      lesson,
      hardware: robot,
      onPass,
      onResult: (result) => {
        if (result.passed) saved.current.passed = true;
        persist();
        // A lab that saves functions: a passing run of the learner's own code puts them in the toolbox.
        if (saves?.length && result.passed && !result.usedSolution && !readOnly) {
          const gone = saves.filter((name) => !result.saved?.[name]);
          for (const name of saves) if (result.saved?.[name]) toolboxStore.save(name, lesson ?? "", result.saved[name], id);
          if (gone.length > 0) notice.set({ kind: "toolbox", text: `Passed, but your program has no function called ${gone.map((name) => `\`${name}\``).join(" or ")} to save to your toolbox.` });
        }
        // Inside a <PredictPanel>: the outcome is out, so the panel can say how the prediction did. A run stopped by
        // hand shows no outcome. Nor does one of the learner's own edits that died with an error: they fix it and
        // run again. The lesson's own program ending in an error is an outcome like any other.
        const ran = result.status === "ok" || result.status === "time-limit";
        const given = readOnly || result.usedSolution || result.code.trim() === starter.trim();
        if (ran || (given && result.status !== "stopped" && result.status !== "unavailable")) {
          const value = measure ? (lab.recording?.measure(measure) ?? NaN) : NaN;
          if (Number.isFinite(value)) lock.report(value);
          lock.finish();
        }
        lastRun.current = {
          code: result.code,
          worlds: lab.config.worlds,
          takes: lab.takes,
          shown: lab.shown,
          result,
          replays: result.target === "sim" ? lab.config.worlds.map((_, index) => replayOf(result.code, index)) : undefined,
        };
        shared.current?.changed();
        onResult?.(result);
      },
    });
  });

  const saveSoon = useCallback(() => {
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(persist, 400);
  }, [persist]);

  /** Every edit to the program comes through here, from the editor or from a blank's field on a phone. */
  const changed = useCallback(
    (text: string) => {
      doc.set(text);
      notice.set(null);
      saveSoon();
    },
    [doc, notice, saveSoon],
  );

  /** Put a whole new program in place: the saved one, the starter, the one a link brought. */
  const replaceDoc = useCallback(
    (text: string, undoable = false) => {
      mainEditor.current?.setDoc(text, { undoable });
      doc.replace(text);
      saveSoon();
    },
    [doc, saveSoon],
  );

  // After hydration, bring back what the learner had. The first paint always shows the starter, like the server did.
  useEffect(() => {
    if (readOnly) return;
    const stored = readSaved(key);
    if (stored) {
      saved.current = stored;
      if (typeof stored.code === "string" && stored.code !== doc.value) replaceDoc(stored.code);
      if (typeof stored.failed === "number" && stored.failed > 0) lab.restoreFailedRuns(stored.failed);
      if (stored.passed) lab.restorePassed();
      if (typeof stored.hints === "number" && stored.hints > 0) lab.showHints(stored.hints);
    }
    // "Send me a link" from a phone: the link's code replaces what this browser had, as an edit that can be undone.
    const shared = claimShared(id);
    if (shared !== null) {
      fromLink.current = true;
      if (shared !== doc.value) {
        replaceDoc(shared, true);
        persist();
      }
      notice.set({ kind: "link", text: "This is the code from your link." });
      root.current?.scrollIntoView({ block: "nearest" });
    }
    // Once, on mount: a different key remounts this component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The author changed the starter while the learner had not touched it: follow.
  const lastStarter = useRef(starter);
  useEffect(() => {
    if (lastStarter.current === starter) return;
    const untouched = doc.value === lastStarter.current;
    lastStarter.current = starter;
    if (untouched) replaceDoc(starter);
  }, [starter, doc, replaceDoc]);

  // Coming back from the phone view (the screen was turned, or "Edit here"): the editor starts from the
  // starter, so give it the program as it stands.
  useEffect(() => {
    if (!phone) mainEditor.current?.setDoc(doc.value, { undoable: false });
  }, [phone, doc]);

  useEffect(() => {
    const flush = () => {
      if (saveTimer.current !== null) persist();
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [persist]);

  useEffect(() => () => lab.dispose(), [lab]);

  // Other widgets on the page can ask for this lab by its id: the program as it stands, and the last run.
  useEffect(() => {
    const entry = registerLab({ id, kind, code: () => doc.value, worlds: () => lab.config.worlds, lastRun: () => lastRun.current, player: lab });
    shared.current = entry;
    const off = doc.subscribe(entry.changed);
    return () => {
      off();
      shared.current = null;
      entry.remove();
    };
  }, [id, kind, doc, lab]);

  // New worlds make the recording on screen a picture of somewhere else.
  const shownWorlds = useRef(worlds);
  useEffect(() => {
    if (shownWorlds.current === worlds) return;
    shownWorlds.current = worlds;
    lab.reset();
  }, [worlds, lab]);

  const openHint = useCallback(() => {
    const next = Math.min(hints.length, open + 1);
    lab.showHints(next);
    saved.current.hints = next;
    persist();
  }, [hints, open, lab, persist]);

  /* ---- running --------------------------------------------------------- */

  const run = useCallback(() => {
    // Inside a <PredictPanel>, the prediction comes first.
    if (lock.locked) return;
    const fromSolution = file === "solution" && solution !== undefined;
    const source = fromSolution ? solution : doc.value;
    const blank = fromSolution ? undefined : findBlanks(source)[0];
    if (blank) {
      // A program with a gap in it is not finished: say where the gap is and put the cursor in it.
      notice.set({ kind: "blank", text: `Fill in the blank on line ${blank.line} first.` });
      setFile("main");
      setPane("code");
      // Wait for the code to be on screen before moving to the blank.
      requestAnimationFrame(() => {
        if (phoneCode.current) phoneCode.current.focusEmptyBlank();
        else mainEditor.current?.select(blank.from, blank.to);
      });
      return;
    }
    if (saveTimer.current !== null) persist();
    notice.set(null);
    setRanFile(fromSolution ? "solution" : "main");
    lock.begin();
    // Only a run of solution.py is a run of the solution. A learner who types the same program into main.py wrote it.
    lab.run(source, fromSolution);
  }, [lock, file, solution, doc, notice, persist, lab]);

  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });

  // Start loading Python a little before the lab is on screen, and run by itself if asked to.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      runtime.warm();
      return;
    }
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        runtime.warm();
        near.disconnect();
      },
      { rootMargin: "400px" },
    );
    near.observe(el);
    let seen: IntersectionObserver | null = null;
    if (autoRun) {
      seen = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          seen?.disconnect();
          // Code that arrived in a link is the learner's to look at before it runs.
          if (lab.runs === 0 && !fromLink.current) runRef.current();
        },
        { threshold: 0.3 },
      );
      seen.observe(el);
    }
    return () => {
      near.disconnect();
      seen?.disconnect();
    };
  }, [autoRun, lab]);

  // On a narrow screen the code and the picture share one space: show the picture once there is something to watch.
  const [wasWatching, setWasWatching] = useState(false);
  if (watching !== wasWatching) {
    setWasWatching(watching);
    if (watching) setPane("sim");
  }

  const editorError = useMemo<EditorError | null>(() => {
    const error = outcome?.error;
    if (!error || error.line === undefined || ranFile !== "main") return null;
    return { line: error.line, column: error.column, endColumn: error.endColumn, title: error.title, message: error.message };
  }, [outcome, ranFile]);

  const codePane = useRef<HTMLDivElement>(null);
  const backToCode = useCallback(() => {
    setPane("code");
    // The button is at the foot of the lab and the code at its head: bring the code into sight once it is there.
    requestAnimationFrame(() => codePane.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  }, []);

  const goToLine = useCallback(
    (line: number) => {
      if (ranFile !== "main") return;
      setFile("main");
      setPane("code");
      // Wait for the editor to be visible again before moving its cursor.
      requestAnimationFrame(() => mainEditor.current?.goToLine(line));
    },
    [ranFile],
  );

  const restore = useCallback(() => {
    replaceDoc(starter, true);
    setFile("main");
    mainEditor.current?.focus();
  }, [starter, replaceDoc]);

  const unlocked = solution !== undefined && (failedRuns >= UNLOCK_AFTER || passedBefore || passed || solutionOpen);
  // The strips under the picture get room of their own, whichever target is chosen, so the lab never changes height.
  const extras = (cases ? CHIPS_HEIGHT : 0) + (ghosts > 0 ? CHIPS_HEIGHT : 0) + recorderHeight(lanes);
  const paneHeight = Math.min(height ?? DEFAULT_HEIGHT, 340) + extras;
  // One column wide, a program that is only there to be read gets a pane as tall as its code: three lines do not sit in
  // a tall empty box. Never taller than the usual pane, where a long program scrolls, and never shorter than three lines.
  const codeHeight = readOnly && file === "main" ? `min(${paneHeight}px, ${heightToRead(starter)})` : `${paneHeight}px`;
  const vars = { "--lab-height": `${height ?? DEFAULT_HEIGHT + extras}px`, "--pane-height": `${paneHeight}px`, "--code-height": codeHeight } as CSSProperties;
  const hasText = children != null && children !== false;

  return (
    <section
      ref={root}
      aria-label="Code lab"
      className={cn("@container/lab not-prose w-full min-w-0 text-base text-ink", className)}
      style={vars}
      data-codelab={id}
      data-kind={kind}
      data-phase={phase}
      data-status={outcome?.status ?? ""}
      data-passed={passed ? "true" : "false"}
      data-target={target}
      data-failed-runs={failedRuns}
      data-compute-ms={computeMs}
      data-hints={open}
      data-phone={phone ? "true" : "false"}
    >
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        {(hasText || hints.length > 0) && (
          <div className="flex flex-col gap-3 border-b-2 border-line px-4 py-3.5 @3xl/lab:px-5">
            {hasText && (
              // The lesson's own prose styles, a size down: these are instructions, not the main text.
              <div className="prose" style={{ fontSize: "0.9375rem", lineHeight: 1.55 }}>
                {children}
              </div>
            )}
            {hints.length > 0 && <Hints hints={hints} open={open} onOpen={openHint} />}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-b-2 border-line px-3 pb-3 pt-2.5">
          {lock.locked ? (
            // The whole sentence where there is room for it; the lab's status line says it in full either way.
            <Button variant="primary" size="sm" disabled aria-label={lock.reason} data-lab-run data-locked>
              <Lock className="size-3.5" strokeWidth={2.5} />
              <span className="@max-3xl/lab:hidden">{lock.reason}</span>
              <span className="@3xl/lab:hidden">Predict first</span>
            </Button>
          ) : (
            <Button variant="primary" size="sm" onClick={run} data-lab-run>
              <Play className="size-3.5 fill-current" strokeWidth={2.5} />
              Run code
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => lab.stop()} disabled={!busy} aria-label="Stop" data-lab-stop>
            <Square className="size-3 fill-current" strokeWidth={2.5} />
            <span className="@max-sm/lab:hidden">Stop</span>
          </Button>
          <Status
            lab={lab}
            maxTime={maxTime}
            checks={checks.length}
            starting={starting}
            ranSolution={ranFile === "solution"}
            saves={readOnly ? undefined : saves}
            notice={said}
            locked={lock.locked}
            className="order-last basis-full @3xl/lab:order-none @3xl/lab:ml-1.5 @3xl/lab:flex-1 @3xl/lab:basis-0"
          />
          <div className="ml-auto flex items-center gap-2">
            {robot && (
              <Segmented<RunTarget>
                size="sm"
                aria-label="Where the code runs"
                value={target}
                onChange={(next) => lab.setTarget(next)}
                options={[
                  { value: "sim", label: "Simulator", disabled: busy },
                  { value: "hardware", label: "Robot", disabled: busy },
                ]}
              />
            )}
            <Segmented
              size="sm"
              aria-label="Show the code or the simulation"
              className="@3xl/lab:hidden"
              value={pane}
              onChange={setPane}
              options={[
                { value: "code", label: "Code" },
                { value: "sim", label: target === "hardware" ? "Robot" : "Simulation" },
              ]}
            />
          </div>
        </div>

        <div className="@3xl/lab:grid @3xl/lab:h-(--lab-height) @3xl/lab:grid-cols-2 @5xl/lab:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div ref={codePane} className={cn("flex h-(--code-height) min-w-0 scroll-mt-24 flex-col @3xl/lab:h-auto @3xl/lab:min-h-0 @3xl/lab:border-r-2 @3xl/lab:border-line", pane !== "code" && "@max-3xl/lab:hidden")} data-lab-code-pane>
            <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line pl-3 pr-1.5">
              {(solutionOpen && solution !== undefined) || toolbox ? (
                <div role="tablist" aria-label="Files" className="-ml-1.5 flex items-center gap-0.5">
                  <FileTab active={file === "main"} onSelect={() => setFile("main")}>
                    main.py
                  </FileTab>
                  {solutionOpen && solution !== undefined && (
                    <FileTab active={file === "solution"} onSelect={() => setFile("solution")}>
                      solution.py
                    </FileTab>
                  )}
                  {toolbox && (
                    <FileTab active={file === "toolbox"} onSelect={() => setFile("toolbox")} name="toolbox">
                      <Wrench className="mr-1 inline size-3.5 align-[-0.15em]" strokeWidth={2.25} />
                      Toolbox
                    </FileTab>
                  )}
                </div>
              ) : (
                <span className="font-mono text-xs font-medium text-ink-2">main.py</span>
              )}
              {file !== "toolbox" && (readOnly || file === "solution" || phone) && (
                <span className="whitespace-nowrap rounded-xs bg-sunken px-1.5 py-0.5 text-2xs font-bold text-ink-3">{phone && file === "main" && hasBlanks ? "Fill in the blanks" : "Read only"}</span>
              )}
              <div className="ml-auto flex items-center gap-0.5">
                {solution !== undefined && (
                  <SolutionButton
                    unlocked={unlocked}
                    open={solutionOpen}
                    failedRuns={failedRuns}
                    onToggle={() => {
                      setSolutionOpen(!solutionOpen);
                      setFile(solutionOpen ? (file === "toolbox" ? "toolbox" : "main") : "solution");
                    }}
                  />
                )}
                {!readOnly && <RestoreButton disabled={!dirty} onRestore={restore} />}
              </div>
            </div>
            {phone ? (
              <PhoneCode
                key={docVersion}
                ref={phoneCode}
                className={cn("flex-1", file !== "main" && "hidden")}
                doc={doc}
                starter={starter}
                choices={blankChoices}
                ranCode={ranCode}
                errorLine={editorError?.line}
                onChange={changed}
                label="main.py, Python code"
              />
            ) : (
              <CodeEditor
                ref={mainEditor}
                className={cn("flex-1", file !== "main" && "hidden")}
                initialDoc={starter}
                kind={kind}
                label="main.py, Python code"
                readOnly={readOnly}
                onChange={changed}
                onRun={run}
                error={editorError}
              />
            )}
            {solutionOpen && solution !== undefined && (
              <CodeEditor key={solution} className={cn("flex-1", file !== "solution" && "hidden")} initialDoc={solution} kind={kind} label="solution.py, Python code" readOnly onRun={run} />
            )}
            {toolbox && file === "toolbox" && <ToolboxPane className="flex-1" toolbox={toolbox} kind={kind} canEdit={!narrow && !readOnly} errorAt={ranFile === "main" ? outcome?.error?.toolbox : undefined} />}
          </div>

          <div className="flex min-w-0 flex-col @3xl/lab:min-h-0">
            <div className={cn("flex h-(--pane-height) min-h-0 flex-col @3xl/lab:h-auto @3xl/lab:flex-1", pane !== "sim" && "@max-3xl/lab:hidden")}>
              <div className="flex h-10 shrink-0 items-center gap-3 border-b border-line px-3">
                <span className="truncate text-[0.8125rem] font-bold text-ink">{target === "hardware" ? "Robot" : scene.title}</span>
                <div className="ml-auto flex items-center gap-4" data-lab-values>
                  <ViewportValues lab={lab} scene={scene} reads={reads} />
                </div>
              </div>
              <div className={cn("relative min-h-0 flex-1", scene.kind === "motor" || target === "hardware" ? "bg-sunken" : "bg-stage")} data-lab-viewport>
                <LabViewport lab={lab} scene={scene} reads={reads} />
                {starting && (
                  <div className="fade-enter pointer-events-none absolute inset-x-0 top-3 flex justify-center">
                    <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-[0.8125rem] font-bold text-ink ring-[1.5px] ring-line">
                      <LoaderCircle className="size-4 animate-spin text-accent motion-reduce:animate-none" strokeWidth={2.5} />
                      Starting Python
                    </span>
                  </div>
                )}
                <Badges lab={lab} />
              </div>
              {onSim && cases && <VariantChips lab={lab} worlds={worlds} />}
              {onSim && ghosts > 0 && <GhostChips lab={lab} kind={kind} />}
              {onSim && <RecorderStrip lab={lab} lanes={lanes} scene={scene} />}
              <Transport lab={lab} onCopyLink={onSim ? copyReplayLink : undefined} />
            </div>
            <OutputPanel lab={lab} onGoToLine={goToLine} className="h-[9.75rem] shrink-0" />
          </div>
        </div>

        {checks.length > 0 && (
          <ChecksPanel
            lab={lab}
            checks={checks}
            scene={scene}
            caseLabel={onSim && cases ? world.label : ""}
            readOnly={readOnly}
            // One column wide and showing the picture: after a miss, the checks are where the learner is reading, so the way back to the code goes there.
            toCode={pane === "sim" && !readOnly ? { label: phone && !hasBlanks ? "See the code" : "Edit the code", go: backToCode } : undefined}
          />
        )}
        {/* In the page from the start and hidden by the screen's width, not the lab's, so nothing moves when the page wakes up. */}
        {!readOnly && <LaptopStrip className="min-[640px]:hidden" makeLink={() => shareLink(window.location.href, id, doc.value)} onEditHere={editHere ? undefined : () => setEditHere(true)} />}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  Pieces of the frame                                                       */
/* -------------------------------------------------------------------------- */

function FileTab({ active, onSelect, name, children }: { active: boolean; onSelect: () => void; name?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onSelect}
      data-lab-file={name}
      className={cn(
        "rounded-sm px-2 py-1 font-mono text-xs font-medium transition-colors duration-150",
        active ? "bg-sunken text-ink" : "text-ink-3 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

const popoverClass =
  "z-50 w-[17rem] origin-(--radix-popover-content-transform-origin) rounded-lg bg-raised p-3.5 shadow-pop outline-none data-[state=open]:animate-pop-in motion-reduce:animate-none";
const quietButton =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-[0.8125rem] font-bold text-ink-2 transition-[transform,background-color,color] duration-150 ease-out " +
  "hover:bg-sunken hover:text-ink active:scale-[0.97] [&_svg]:size-4";

function RestoreButton({ disabled, onRestore }: { disabled: boolean; onRestore: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <IconButton label="Restore starter code" size="sm" disabled={disabled}>
          <RotateCcw strokeWidth={2.25} />
        </IconButton>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} collisionPadding={12} className={popoverClass}>
          <div className="text-sm font-bold text-ink">Restore the starter code?</div>
          <div className="mt-1 text-[0.8125rem] leading-snug text-ink-3">This replaces everything you have written in main.py.</div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                setOpen(false);
                onRestore();
              }}
            >
              Restore starter code
            </Button>
            <Popover.Close asChild>
              <Button size="sm" variant="ghost">
                Keep my code
              </Button>
            </Popover.Close>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function SolutionButton({ unlocked, open, failedRuns, onToggle }: { unlocked: boolean; open: boolean; failedRuns: number; onToggle: () => void }) {
  if (unlocked) {
    return (
      <button type="button" className={quietButton} onClick={onToggle} data-lab-solution="unlocked">
        {open ? <EyeOff strokeWidth={2.25} /> : <Eye strokeWidth={2.25} />}
        {open ? "Hide solution" : "Show solution"}
      </button>
    );
  }
  const left = Math.max(1, UNLOCK_AFTER - failedRuns);
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className={cn(quietButton, "text-ink-3")} data-lab-solution="locked">
          <Lock strokeWidth={2.25} />
          Solution
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} collisionPadding={12} className={popoverClass}>
          <div className="text-sm font-bold text-ink">Try it yourself first</div>
          <div className="mt-1 text-[0.8125rem] leading-snug text-ink-3">
            The solution unlocks after {UNLOCK_AFTER} runs that do not pass. {failedRuns === 0 ? "Getting it wrong is part of working it out." : `${left} more to go.`}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** One line that says what the lab is doing right now. */
function Status({
  lab,
  maxTime,
  checks,
  starting,
  ranSolution,
  saves,
  notice,
  locked,
  className,
}: {
  lab: LabController;
  maxTime: number;
  checks: number;
  starting: boolean;
  ranSolution: boolean;
  /** Functions a passing run puts in the toolbox, for the line that says so. */
  saves?: string[];
  notice: Notice | null;
  locked: boolean;
  className?: string;
}) {
  const phase = useLab(lab, (l) => l.phase);
  const outcome = useLab(lab, (l) => l.outcome);
  const result = useLab(lab, (l) => l.result);
  const passed = result?.passed ?? false;
  const robot = useLab(lab, (l) => l.target === "hardware");
  const python = useRuntimeStatus();
  const mac = useIsMac();
  const kept = passed && result && !result.usedSolution ? (saves ?? []).filter((name) => result.saved?.[name]) : [];

  let tone = "text-ink-3";
  let icon: ReactNode = null;
  let text: ReactNode = null;

  if (notice && phase !== "starting" && phase !== "live") {
    // Something the lab has to say about the last thing the learner did.
    icon =
      notice.kind === "blank" ? (
        <TextCursorInput className="size-4 text-accent" strokeWidth={2.5} />
      ) : notice.kind === "toolbox" ? (
        <Wrench className="size-4 text-accent" strokeWidth={2.5} />
      ) : (
        <Link2 className="size-4 text-accent" strokeWidth={2.5} />
      );
    text = <CodeText text={notice.text} />;
    tone = "text-ink";
  } else if (phase === "starting") {
    if (starting) {
      icon = <LoaderCircle className="size-4 animate-spin text-accent motion-reduce:animate-none" strokeWidth={2.5} />;
      text = "Starting Python. The first run takes a few seconds.";
      tone = "text-ink-2";
    }
  } else if (phase === "live") {
    icon = <span className="mx-0.5 block size-2 rounded-full bg-accent" />;
    text = robot ? "Running on the robot" : ranSolution ? "Running solution.py" : "Running";
    tone = "text-ink-2";
  } else if (phase === "ended" && kept.length > 0) {
    // A lab that saves functions: the pass is the moment they go into the toolbox.
    icon = <Check className="size-4" strokeWidth={3} />;
    text = <CodeText text={`Passed. ${callList(kept)} ${kept.length === 1 ? "is" : "are"} in your toolbox now.`} />;
    tone = "text-green";
  } else if (phase === "ended" && outcome) {
    if (outcome.error && outcome.status !== "stopped") {
      icon = <TriangleAlert className="size-4" strokeWidth={2.5} />;
      text = outcome.error.title;
      tone = "text-red";
    } else if (outcome.status === "stopped") {
      text = `Stopped at ${lab.duration.toFixed(2)} s`;
      tone = "text-ink-2";
    } else if (result?.variants) {
      // Several cases: the line counts them. What happened in each is on its chip and in the checks below.
      const total = result.variants.length;
      const good = result.variants.filter((one) => one.passed).length;
      if (passed) {
        icon = <Check className="size-4" strokeWidth={3} />;
        text = good < total ? `Passed in ${good} of ${total} cases` : total === 1 ? "Passed" : total === 2 ? "Passed in both cases" : `Passed in all ${total} cases`;
        tone = "text-green";
      } else {
        text = `${good} of ${total} ${total === 1 ? "case" : "cases"} passed.`;
        tone = "text-ink-2";
      }
    } else {
      // With checks the tick means "passed"; without any, finishing is all there is to do.
      const limit = outcome.status === "time-limit";
      const held = outcome.checks.filter((check) => check.pass).length;
      const time = limit ? `Stopped at the ${maxTime} s time limit` : `Finished in ${outcome.programTime.toFixed(2)} s`;
      if (passed && checks > 0) {
        icon = <Check className="size-4" strokeWidth={3} />;
        text = limit ? `Passed. ${time}.` : `Passed in ${outcome.programTime.toFixed(2)} s`;
        tone = "text-green";
      } else if (checks > 0 && !robot) {
        text = `${time}. ${held} of ${checks} ${checks === 1 ? "check" : "checks"} passed.`;
        tone = "text-ink-2";
      } else {
        icon = limit ? null : <Check className="size-4 text-green" strokeWidth={3} />;
        text = time;
        tone = "text-ink-2";
      }
    }
  } else if (python === "failed") {
    icon = <TriangleAlert className="size-4" strokeWidth={2.5} />;
    text = "Python could not load. Check your connection and reload the page.";
    tone = "text-red";
  } else if (locked) {
    // Said before anything about Python loading: it is what the learner is waiting on, not the lab.
    text = "The code runs once you have made your prediction.";
  } else if (python === "loading") {
    icon = <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" strokeWidth={2.5} />;
    text = "Getting Python ready";
  } else {
    text = (
      <span className="inline-flex items-center gap-1.5">
        <span className="@max-3xl/lab:hidden">
          <Kbd>{mac ? "⌘" : "Ctrl"}</Kbd> <Kbd>Enter</Kbd>
        </span>
        <span className="@max-3xl/lab:hidden">runs the code</span>
        <span className="@3xl/lab:hidden">Ready to run</span>
      </span>
    );
  }

  return (
    <div className={cn("flex h-6 min-w-0 items-center gap-1.5 text-[0.8125rem] font-semibold", tone, className)} role="status" data-lab-status data-lab-notice={notice?.kind} data-lab-saved={kept.length > 0 ? kept.join(" ") : undefined}>
      {icon && <span className="shrink-0">{icon}</span>}
      <span className="truncate">{text}</span>
    </div>
  );
}

/** The one verdict that belongs on the picture itself: the rover is pressed against something right now. */
function Badges({ lab }: { lab: LabController }) {
  const bumper = useLab(lab, (l) => (l.target === "sim" && l.recording?.layout?.kind === "rover" ? (l.recording.rover(l.t)?.bumper ?? false) : false));
  return bumper ? <StageBadge tone="red">Collision</StageBadge> : null;
}
