"use client";

import { Check, Lightbulb, LoaderCircle, Lock, Play, RotateCcw, Square, TriangleAlert } from "lucide-react";
import { Popover } from "radix-ui";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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
  type RobotAdapter,
  type RunTarget,
  type Scene,
  SceneError,
  type SceneInput,
  resolveScene,
  runtime,
} from "@/lib/python";
import type { RoverNoise } from "@/lib/sim";
import { ChecksPanel } from "./checks-panel";
import { LabController, useLab } from "./controller";
import { CodeEditor, type EditorError, type EditorHandle } from "./editor";
import { OutputPanel } from "./output";
import { Transport } from "./transport";
import { LabViewport, ViewportValues } from "./viewports";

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
  /** Height of the editor and the simulation, in pixels, when they sit side by side. Defaults to 500. */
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

type Saved = { code?: string; failed?: number; passed?: boolean };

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
    if (saved.code === undefined && !saved.failed && !saved.passed) window.localStorage.removeItem(key);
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

/** True once `value` has been true for `ms`. Keeps a spinner from flashing up for an instant. */
function useDelayed(value: boolean, ms: number): boolean {
  // One token for each stretch of `value` being true, and the token whose wait is over.
  const token = useMemo(() => (value ? {} : null), [value]);
  const [waited, setWaited] = useState<object | null>(null);
  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => setWaited(token), ms);
    return () => clearTimeout(timer);
  }, [token, ms]);
  return token !== null && waited === token;
}

/**
 * A place to write Python and watch it drive a simulated robot.
 *
 *   <CodeLab id="first-drive" kind="rover" scene="open-floor" starter={`robot.wheels(0.5, 0.5)\nsleep(2)\nrobot.stop()`}>
 *     Drive forward for two seconds.
 *   </CodeLab>
 */
export function CodeLab(props: CodeLabProps) {
  const { kind, scene } = props;
  const sceneKey = typeof scene === "object" ? JSON.stringify(scene) : (scene ?? "");
  const resolved = useMemo<{ scene: Scene } | { problem: string }>(() => {
    try {
      return { scene: resolveScene(kind, scene) };
    } catch (error) {
      if (error instanceof SceneError) return { problem: error.message };
      throw error;
    }
    // An inline scene object is new on every render; its JSON says whether it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, sceneKey]);

  if ("problem" in resolved) {
    return (
      <div className="not-prose rounded-xl border-2 border-line bg-surface px-5 py-4" data-codelab-problem>
        <div className="text-sm font-bold text-red">This code lab is set up wrong</div>
        <div className="mt-1 text-sm leading-snug text-ink-2">{resolved.problem}</div>
      </div>
    );
  }
  // A different lab (or a different save slot) starts from scratch.
  return <Lab key={`${props.storageKey ?? props.id}:${kind}`} {...props} scene={resolved.scene} />;
}

function Lab({
  id,
  kind,
  scene,
  starter: rawStarter,
  solution: rawSolution,
  checks: rawChecks,
  maxTime = DEFAULT_MAX_TIME,
  noise,
  height = 500,
  readOnly = false,
  autoRun = false,
  storageKey,
  onPass,
  onResult,
  hardware,
  children,
  className,
}: Omit<CodeLabProps, "scene"> & { scene: Scene }) {
  const starter = useMemo(() => tidyCode(rawStarter), [rawStarter]);
  const solution = useMemo(() => (rawSolution === undefined ? undefined : tidyCode(rawSolution)), [rawSolution]);
  const checksKey = JSON.stringify(rawChecks ?? []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const checks = useMemo<CheckSpec[]>(() => rawChecks ?? [], [checksKey]);
  const key = STORAGE_PREFIX + (storageKey ?? id);
  const robot = kind === "rover" ? (hardware ?? null) : null;

  const lab = useConst(() => new LabController({ id, kind, scene, checks, maxTime }));
  const root = useRef<HTMLElement>(null);
  const mainEditor = useRef<EditorHandle>(null);
  const code = useRef(starter);
  const saved = useRef<Saved>({});
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [dirty, setDirty] = useState(false);
  const [file, setFile] = useState<"main" | "solution">("main");
  const [solutionOpen, setSolutionOpen] = useState(false);
  const [ranFile, setRanFile] = useState<"main" | "solution">("main");
  const [pane, setPane] = useState<"code" | "sim">("code");

  const phase = useLab(lab, (l) => l.phase);
  const busy = useLab(lab, (l) => l.busy);
  const animating = useLab(lab, (l) => l.animating);
  const outcome = useLab(lab, (l) => l.outcome);
  const failedRuns = useLab(lab, (l) => l.failedRuns);
  const target = useLab(lab, (l) => l.target);
  const passed = useLab(lab, (l) => l.result?.passed ?? false);
  const passedBefore = useLab(lab, (l) => l.passedBefore);
  const watching = useLab(lab, (l) => l.phase === "live" && l.duration > 0.05);
  const computeMs = useLab(lab, (l) => l.computeMs);
  const starting = useDelayed(phase === "starting", 160);

  useFrame((dt) => lab.advance(dt), animating);

  /* ---- saving ---------------------------------------------------------- */

  const persist = useCallback(() => {
    if (saveTimer.current !== null) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (readOnly) return;
    writeSaved(key, { code: code.current === starter ? undefined : code.current, failed: lab.failedRuns || undefined, passed: saved.current.passed || undefined });
  }, [key, lab, readOnly, starter]);

  // The controller reads these when a run starts and when it ends, so they only need to be current by then.
  useEffect(() => {
    lab.configure({
      id,
      kind,
      scene,
      checks,
      maxTime,
      noise,
      hardware: robot,
      onPass,
      onResult: (result) => {
        if (result.passed) saved.current.passed = true;
        persist();
        onResult?.(result);
      },
    });
  });

  // After hydration, bring back what the learner had. The first paint always shows the starter, like the server did.
  useEffect(() => {
    if (readOnly) return;
    const stored = readSaved(key);
    if (!stored) return;
    saved.current = stored;
    if (typeof stored.code === "string" && stored.code !== code.current) {
      code.current = stored.code;
      mainEditor.current?.setDoc(stored.code, { undoable: false });
      setDirty(stored.code !== starter);
    }
    if (typeof stored.failed === "number" && stored.failed > 0) lab.restoreFailedRuns(stored.failed);
    if (stored.passed) lab.restorePassed();
    // Once, on mount: a different key remounts this component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The author changed the starter while the learner had not touched it: follow.
  const lastStarter = useRef(starter);
  useEffect(() => {
    if (lastStarter.current === starter) return;
    const untouched = code.current === lastStarter.current;
    lastStarter.current = starter;
    if (untouched) {
      code.current = starter;
      mainEditor.current?.setDoc(starter, { undoable: false });
    }
    setDirty(code.current !== starter);
  }, [starter]);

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

  // A new scene makes the recording on screen a picture of somewhere else.
  const shownScene = useRef(scene);
  useEffect(() => {
    if (shownScene.current === scene) return;
    shownScene.current = scene;
    lab.reset();
  }, [scene, lab]);

  const handleChange = useCallback(
    (doc: string) => {
      code.current = doc;
      setDirty(doc !== starter);
      if (saveTimer.current !== null) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(persist, 400);
    },
    [starter, persist],
  );

  /* ---- running --------------------------------------------------------- */

  const run = useCallback(() => {
    const fromSolution = file === "solution" && solution !== undefined;
    const source = fromSolution ? solution : (mainEditor.current?.getDoc() ?? code.current);
    if (saveTimer.current !== null) persist();
    setRanFile(fromSolution ? "solution" : "main");
    lab.run(source, fromSolution || (solution !== undefined && source.trim() === solution.trim()));
  }, [file, solution, persist, lab]);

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
          if (lab.runs === 0) runRef.current();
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
    mainEditor.current?.setDoc(starter);
    setFile("main");
    mainEditor.current?.focus();
  }, [starter]);

  const unlocked = solution !== undefined && (failedRuns >= UNLOCK_AFTER || passedBefore || passed || solutionOpen);
  const vars = { "--lab-height": `${height}px`, "--pane-height": `${Math.min(height, 340)}px` } as CSSProperties;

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
    >
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        {children != null && children !== false && (
          <div className="border-b-2 border-line px-4 py-3.5 @3xl/lab:px-5">
            {/* The lesson's own prose styles, a size down: these are instructions, not the main text. */}
            <div className="prose" style={{ fontSize: "0.9375rem", lineHeight: 1.55 }}>
              {children}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-b-2 border-line px-3 pb-3 pt-2.5">
          <Button variant="primary" size="sm" onClick={run} data-lab-run>
            <Play className="size-3.5 fill-current" strokeWidth={2.5} />
            Run code
          </Button>
          <Button variant="secondary" size="sm" onClick={() => lab.stop()} disabled={!busy} aria-label="Stop" data-lab-stop>
            <Square className="size-3 fill-current" strokeWidth={2.5} />
            <span className="@max-sm/lab:hidden">Stop</span>
          </Button>
          <Status lab={lab} maxTime={maxTime} checks={checks.length} starting={starting} ranSolution={ranFile === "solution"} className="order-last basis-full @3xl/lab:order-none @3xl/lab:ml-1.5 @3xl/lab:flex-1 @3xl/lab:basis-0" />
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
          <div className={cn("flex h-(--pane-height) min-w-0 flex-col @3xl/lab:h-auto @3xl/lab:min-h-0 @3xl/lab:border-r-2 @3xl/lab:border-line", pane !== "code" && "@max-3xl/lab:hidden")}>
            <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line pl-3 pr-1.5">
              {solutionOpen && solution !== undefined ? (
                <div role="tablist" aria-label="Files" className="-ml-1.5 flex items-center gap-0.5">
                  <FileTab active={file === "main"} onSelect={() => setFile("main")}>
                    main.py
                  </FileTab>
                  <FileTab active={file === "solution"} onSelect={() => setFile("solution")}>
                    solution.py
                  </FileTab>
                </div>
              ) : (
                <span className="font-mono text-xs font-medium text-ink-2">main.py</span>
              )}
              {(readOnly || file === "solution") && <span className="rounded-xs bg-sunken px-1.5 py-0.5 text-2xs font-bold text-ink-3">Read only</span>}
              <div className="ml-auto flex items-center gap-0.5">
                {solution !== undefined && (
                  <SolutionButton
                    unlocked={unlocked}
                    open={solutionOpen}
                    failedRuns={failedRuns}
                    onToggle={() => {
                      setSolutionOpen(!solutionOpen);
                      setFile(solutionOpen ? "main" : "solution");
                    }}
                  />
                )}
                {!readOnly && <RestoreButton disabled={!dirty} onRestore={restore} />}
              </div>
            </div>
            <CodeEditor
              ref={mainEditor}
              className={cn("flex-1", file !== "main" && "hidden")}
              initialDoc={starter}
              kind={kind}
              label="main.py, Python code"
              readOnly={readOnly}
              onChange={handleChange}
              onRun={run}
              error={editorError}
            />
            {solutionOpen && solution !== undefined && (
              <CodeEditor key={solution} className={cn("flex-1", file !== "solution" && "hidden")} initialDoc={solution} kind={kind} label="solution.py, Python code" readOnly onRun={run} />
            )}
          </div>

          <div className="flex min-w-0 flex-col @3xl/lab:min-h-0">
            <div className={cn("flex h-(--pane-height) min-h-0 flex-col @3xl/lab:h-auto @3xl/lab:flex-1", pane !== "sim" && "@max-3xl/lab:hidden")}>
              <div className="flex h-10 shrink-0 items-center gap-3 border-b border-line px-3">
                <span className="truncate text-[0.8125rem] font-bold text-ink">{target === "hardware" ? "Robot" : scene.title}</span>
                <div className="ml-auto flex items-center gap-4">
                  <ViewportValues lab={lab} scene={scene} />
                </div>
              </div>
              <div className={cn("relative min-h-0 flex-1", scene.kind === "motor" || target === "hardware" ? "bg-sunken" : "bg-stage")} data-lab-viewport>
                <LabViewport lab={lab} scene={scene} />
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
              <Transport lab={lab} />
            </div>
            <OutputPanel lab={lab} onGoToLine={goToLine} className="h-[9.75rem] shrink-0" />
          </div>
        </div>

        {checks.length > 0 && <ChecksPanel lab={lab} checks={checks} scene={scene} />}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/*  Pieces of the frame                                                       */
/* -------------------------------------------------------------------------- */

function FileTab({ active, onSelect, children }: { active: boolean; onSelect: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onSelect}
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
        <Lightbulb strokeWidth={2.25} />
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

function useRuntimeStatus() {
  return useSyncExternalStore(runtime.subscribe, runtime.getStatus, () => "cold" as const);
}

/** One line that says what the lab is doing right now. */
function Status({ lab, maxTime, checks, starting, ranSolution, className }: { lab: LabController; maxTime: number; checks: number; starting: boolean; ranSolution: boolean; className?: string }) {
  const phase = useLab(lab, (l) => l.phase);
  const outcome = useLab(lab, (l) => l.outcome);
  const passed = useLab(lab, (l) => l.result?.passed ?? false);
  const robot = useLab(lab, (l) => l.target === "hardware");
  const python = useRuntimeStatus();
  const mac = useIsMac();

  let tone = "text-ink-3";
  let icon: ReactNode = null;
  let text: ReactNode = null;

  if (phase === "starting") {
    if (starting) {
      icon = <LoaderCircle className="size-4 animate-spin text-accent motion-reduce:animate-none" strokeWidth={2.5} />;
      text = "Starting Python. The first run takes a few seconds.";
      tone = "text-ink-2";
    }
  } else if (phase === "live") {
    icon = <span className="mx-0.5 block size-2 rounded-full bg-accent" />;
    text = robot ? "Running on the robot" : ranSolution ? "Running solution.py" : "Running";
    tone = "text-ink-2";
  } else if (phase === "ended" && outcome) {
    if (outcome.error && outcome.status !== "stopped") {
      icon = <TriangleAlert className="size-4" strokeWidth={2.5} />;
      text = outcome.error.title;
      tone = "text-red";
    } else if (outcome.status === "stopped") {
      text = `Stopped at ${lab.duration.toFixed(2)} s`;
      tone = "text-ink-2";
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
    <div className={cn("flex h-6 min-w-0 items-center gap-1.5 text-[0.8125rem] font-semibold", tone, className)} role="status" data-lab-status>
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
