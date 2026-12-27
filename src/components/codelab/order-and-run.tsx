"use client";

import { Check, ListOrdered, LoaderCircle, Play, Square, TriangleAlert } from "lucide-react";
import { Reorder } from "motion/react";
import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Wide, useGate, useStepFeedback } from "@/components/lesson";
import { OrderLine, hash, shuffled } from "@/components/lesson/arrange";
import { Explanation } from "@/components/lesson/quiz";
import { useConst, useFrame } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { type CheckSpec, type LabKind, type LabResult, type LabWorld, type NoiseInput, type Scene, SceneError, type SceneInput, resolveScene, resolveWorlds, roverView, toolboxImports } from "@/lib/python";
import { ChecksPanel } from "./checks-panel";
import { tidyCode } from "./program";
import { LabController, useLab } from "./controller";
import { CodeText } from "./inline";
import { useDelayed, useLessonLabel, useRuntimeStatus, useStable, useWarmPython } from "./hooks";
import { BenchBadge } from "./bench";
import { ErrorCard, OutputPanel } from "./output";
import { useNarrowScreen } from "./phone";
import { type Lane, RecorderStrip, lanesFor } from "./recorder";
import { type SharedRun, registerLab } from "./registry";
import { Transport } from "./transport";
import { LabViewport, ViewportValues, sensorsRead } from "./viewports";

export type OrderAndRunProps = {
  /** The task, shown above the lines. */
  children?: ReactNode;
  /** The lines in their correct order. Leading spaces are part of a line and are shown. Lines with the same text are interchangeable. */
  lines: string[];
  /** Lines that do not belong in the program. The learner leaves them under a divider, and they do not run. */
  distractors?: string[];
  /** Code that always runs first. Shown above the lines, but not as tiles. It may import from the learner's toolbox: `from toolbox import to_cell`. */
  before?: string;
  /** Code that always runs last. Shown below the lines. */
  after?: string;
  /** What the program controls: the rover, the arm on its bench or the single motor. */
  kind: LabKind;
  /** The name of a scene, or an object describing one, exactly as a code lab takes it. */
  scene?: SceneInput;
  /**
   * What a working order does, in the code lab's own checks. A run that passes them opens the step whatever the
   * order was, so two lines that may swap can swap. Without any, only the order in `lines` opens it.
   */
  checks?: CheckSpec[];
  /** Cap on simulated seconds. Defaults to 20. */
  maxTime?: number;
  /** Rover only: sensor and wheel imperfections. */
  noise?: NoiseInput;
  /** The lanes of the recorder strip under the picture. Rover puzzles show `["wheels"]` unless told otherwise; `[]` hides the strip. */
  recorder?: Lane[];
  /** A name for the puzzle. Give one when another widget on the page uses its program, as in `program={{ lab: "this id" }}`. */
  id?: string;
  /** Shown once the puzzle is solved. */
  explain?: ReactNode;
  /** Shown on the lesson bar while the step is held. */
  hint?: string;
  /** Keep the puzzle inside the text column, where the lines sit above the picture, instead of letting it run wide. */
  narrow?: boolean;
  /** Called at the end of every run, once playback has reached the end. */
  onResult?: (result: LabResult) => void;
};

/** The divider that distractors are left under. */
const DIVIDER = -1;
const SHOW_AFTER = 3;
const DEFAULT_MAX_TIME = 20;

const questionClass = "text-[1.1875rem] font-bold leading-snug text-pretty [&>p]:inline";

/** The ids above the divider: the lines that run. */
const used = (order: number[]): number[] => (order.includes(DIVIDER) ? order.slice(0, order.indexOf(DIVIDER)) : order);

/** A seeded shuffle that never reads as the answer. With distractors every tile starts above the divider, so it cannot. */
function startOrder(lines: string[], distractors: string[]): number[] {
  const texts = [...lines, ...distractors];
  const seed = hash(texts.join("\n"));
  if (distractors.length > 0) return [...shuffled(texts.length, seed), DIVIDER];
  let order = shuffled(texts.length, seed);
  // Two lines with the same text may have swapped and left the program as it was: draw again.
  for (let attempt = 1; attempt < 8 && order.every((id, i) => texts[id] === lines[i]); attempt++) order = shuffled(texts.length, seed + attempt);
  return order;
}

function viewAspect(scene: Scene): number {
  if (scene.kind === "motor" || scene.kind === "python") return 2.3;
  const view = scene.kind === "rover" ? roverView(scene) : scene.view;
  return Math.min(2.6, Math.max(1.3, (view.x[1] - view.x[0]) / (view.y[1] - view.y[0])));
}

/**
 * Put the lines of a short program in order, then run it on the robot: a wrong order has something to show for
 * itself. The step between reading code and writing it.
 *
 *   <OrderAndRun kind="rover" scene="wall-corridor" lines={["while robot.range() > 0.3:", "    robot.wheels(0.5, 0.5)", "    sleep(0.05)", "robot.stop()"]}>
 *     Put these in order so the rover stops 0.30 m from the wall.
 *   </OrderAndRun>
 */
export function OrderAndRun(props: OrderAndRunProps) {
  const { kind, scene, noise, narrow = false } = props;
  const lines = useStable(props.lines);
  const distractors = useStable(props.distractors ?? []);
  const worldKey = JSON.stringify([scene ?? null, noise ?? null]);
  const resolved = useMemo<{ world: LabWorld } | { problem: string }>(() => {
    try {
      return { world: resolveWorlds(kind, resolveScene(kind, scene), undefined, noise)[0] };
    } catch (error) {
      if (error instanceof SceneError) return { problem: error.message };
      throw error;
    }
    // An inline scene object is new on every render; its JSON says whether it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, worldKey]);

  const problem = "problem" in resolved ? resolved.problem : lines.length < 2 ? "Give at least two lines to put in order." : null;
  if (problem !== null || "problem" in resolved) {
    return (
      <div className="not-prose rounded-xl border-2 border-line bg-surface px-5 py-4" data-codelab-problem>
        <div className="text-sm font-bold text-red">This puzzle is set up wrong</div>
        <div className="mt-1 text-sm leading-snug text-ink-2">{problem}</div>
      </div>
    );
  }
  // Other lines, or another kind of robot, make another puzzle: start it from its own shuffle.
  const body = <Puzzle key={`${kind}:${lines.join("\n")}:${distractors.join("\n")}`} {...props} lines={lines} distractors={distractors} world={resolved.world} />;
  return narrow ? body : <Wide>{body}</Wide>;
}

function Puzzle({
  children,
  lines,
  distractors,
  before,
  after,
  kind,
  world,
  checks: rawChecks,
  maxTime = DEFAULT_MAX_TIME,
  recorder,
  id: givenId,
  explain,
  hint = "Put the lines in order and run them to continue.",
  onResult,
}: Omit<OrderAndRunProps, "scene" | "noise" | "narrow" | "lines" | "distractors"> & { lines: string[]; distractors: string[]; world: LabWorld }) {
  const texts = useMemo(() => [...lines, ...distractors], [lines, distractors]);
  const head = useMemo(() => (before ? tidyCode(before).replace(/\n+$/, "").split("\n") : []), [before]);
  const tail = useMemo(() => (after ? tidyCode(after).replace(/\n+$/, "").split("\n") : []), [after]);
  const checks = useStable(rawChecks ?? []);
  const lanes = useStable(lanesFor(kind, recorder));
  const id = givenId ?? `order-${hash(texts.join("\n")).toString(36)}`;
  const scene = world.scene;
  // A puzzle whose lines print or plot gets the code lab's console; the others have nothing to put in one.
  const talks = useMemo(() => /\b(print|plot)\s*\(/.test([...head, ...texts, ...tail].join("\n")), [head, texts, tail]);
  // The picture draws the distance sensor's beam only when some line reads it.
  const reads = useMemo(() => sensorsRead(...head, ...texts, ...tail), [head, texts, tail]);

  // Functions from earlier labs that the program imports, in the versions this lesson should have.
  const toolbox = useMemo(() => toolboxImports([...head, ...texts, ...tail].join("\n")), [head, texts, tail]);
  const lesson = useLessonLabel();

  // A phone's tile holds about 23 characters, and a loop inside a loop spends eight of them on spaces. There every
  // step in is shown two wide instead of four, above and below the tiles as well as on them, in slightly smaller type,
  // and no line breaks between its spaces and its first word. What runs does not change.
  const narrow = useNarrowScreen();
  const tight = narrow && texts.some((text) => /^ {8}/.test(text));
  const shown = (line: string): string => (tight ? line.replace(/^(?: {4})+/, (spaces) => "\u00a0".repeat(spaces.length / 2)) : line);

  const [order, setOrder] = useState<number[]>(() => startOrder(lines, distractors));
  /** How the last finished run did, and the arrangement it was a run of. */
  const [verdict, setVerdict] = useState<{ order: number[]; ok: boolean; exact: boolean } | null>(null);
  const [misses, setMisses] = useState(0);
  const [solved, setSolved] = useState(false);

  const lab = useConst(() => new LabController({ id, kind, worlds: [world], checks, maxTime }));
  const root = useRef<HTMLElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  /** The arrangement on screen and the one that last ran, for callbacks that outlive a render. */
  const live = useRef({ order, ran: order });
  const lastRun = useRef<SharedRun | null>(null);
  const shared = useRef<{ changed: () => void } | null>(null);

  const gate = useGate({ hint });
  const setFeedback = useStepFeedback();

  const phase = useLab(lab, (l) => l.phase);
  const busy = useLab(lab, (l) => l.busy);
  const animating = useLab(lab, (l) => l.animating);
  const outcome = useLab(lab, (l) => l.outcome);
  const contact = useLab(lab, (l) => (l.recording?.layout?.kind === "rover" ? (l.recording.rover(l.t)?.bumper ?? false) : false));
  const starting = useDelayed(phase === "starting", 160);

  useFrame((dt) => lab.advance(dt), animating);
  useWarmPython(root);
  useEffect(() => () => lab.dispose(), [lab]);

  const exactly = (arrangement: number[]): boolean => {
    const ids = used(arrangement);
    return ids.length === lines.length && ids.every((line, i) => texts[line] === lines[i]);
  };
  const programOf = (arrangement: number[]): string => [...head, ...used(arrangement).map((line) => texts[line]), ...tail].join("\n") + "\n";

  // The controller reads these when a run starts and when it ends, so they only need to be current by then.
  useEffect(() => {
    lab.configure({
      id,
      kind,
      worlds: [world],
      checks,
      maxTime,
      toolbox: toolbox.length > 0 ? toolbox : undefined,
      lesson,
      onResult: (result) => {
        const ran = live.current.ran;
        const exact = exactly(ran);
        // Without checks every run that finishes "passes", so only the order can say it is right.
        const ok = exact || (checks.length > 0 && result.passed);
        setVerdict({ order: ran, ok, exact });
        if (ok) {
          setSolved(true);
          gate.pass();
          setFeedback({ tone: "correct", text: exact ? "Correct" : "That order works too" });
        } else if (result.status !== "stopped" && result.status !== "unavailable") {
          setMisses((count) => count + 1);
        }
        lastRun.current = { code: result.code, worlds: [world], takes: lab.takes, shown: 0, result };
        shared.current?.changed();
        onResult?.(result);
      },
    });
  });

  // Other widgets on the page can run the program as it is arranged right now.
  useEffect(() => {
    live.current.order = order;
    shared.current?.changed();
  }, [order]);
  const program = useRef(programOf);
  useEffect(() => {
    program.current = programOf;
  });
  useEffect(() => {
    const entry = registerLab({ id, kind, code: () => program.current(live.current.order), worlds: () => lab.config.worlds, lastRun: () => lastRun.current, player: lab });
    shared.current = entry;
    return () => {
      shared.current = null;
      entry.remove();
    };
  }, [id, kind, lab]);

  // A new world makes the recording on screen a picture of somewhere else.
  const shownWorld = useRef(world);
  useEffect(() => {
    if (shownWorld.current === world) return;
    shownWorld.current = world;
    lab.reset();
  }, [world, lab]);

  const change = (next: number[]) => setOrder(next);
  const move = (position: number, by: number) => {
    const to = position + by;
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    [next[position], next[to]] = [next[to], next[position]];
    setOrder(next);
  };
  const run = () => {
    live.current.ran = order;
    lab.run(programOf(order));
    // Where the lines sit above the picture, bring the picture into view.
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    picture.current?.scrollIntoView({ block: "nearest", behavior: smooth ? "smooth" : "auto" });
  };
  const showOrder = () => setOrder(distractors.length > 0 ? [...lines.map((_, i) => i), DIVIDER, ...distractors.map((_, i) => lines.length + i)] : lines.map((_, i) => i));

  // What the last run says about the tiles, for as long as they have not been moved since.
  const current = verdict !== null && verdict.order === order ? verdict : null;
  const errorLine = current && phase === "ended" && outcome?.error && outcome.status !== "stopped" ? outcome.error.line : undefined;
  const errorTile = errorLine !== undefined ? errorLine - 1 - head.length : -1;
  const count = used(order).length;
  const dividerAt = order.indexOf(DIVIDER);
  const showError = phase === "ended" && outcome?.error && outcome.status !== "stopped" && !talks;

  return (
    <section
      ref={root}
      aria-label="Put the lines in order and run them"
      className="@container/lab not-prose flex w-full min-w-0 flex-col gap-3 text-base text-ink"
      data-order-run={id}
      data-phase={phase}
      data-status={outcome?.status ?? ""}
      data-solved={solved ? "true" : "false"}
      data-misses={misses}
      data-order={order.join(",")}
    >
      {children != null && children !== false && <div className={questionClass}>{children}</div>}

      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface @3xl/lab:grid @3xl/lab:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="flex min-w-0 flex-col @3xl/lab:border-r-2 @3xl/lab:border-line">
          <div className="flex-1 bg-sunken p-2.5" data-order-lines>
            {head.length > 0 && <FixedLines lines={head.map(shown)} from={1} small={tight} className="mb-2" />}
            <Reorder.Group
              axis="y"
              values={order}
              onReorder={change}
              as="div"
              role="list"
              aria-label="Lines to put in order"
              // Each tile is numbered as its line of the program, in the margin to its left.
              className={cn(
                "flex flex-col gap-2 pl-7",
                "[&>[role=listitem]]:[counter-increment:line] [&>[role=listitem]]:before:absolute [&>[role=listitem]]:before:right-full [&>[role=listitem]]:before:top-1/2 [&>[role=listitem]]:before:mr-2.5",
                "[&>[role=listitem]]:before:-translate-y-1/2 [&>[role=listitem]]:before:font-mono [&>[role=listitem]]:before:text-xs [&>[role=listitem]]:before:font-medium [&>[role=listitem]]:before:text-ink-3",
                "[&>[role=listitem]]:before:content-[counter(line)] [&>[data-divider]~[role=listitem]]:before:hidden",
                // A line too long for its tile wraps instead of being cut off. `hangOf` says where its later rows start.
                "[&>[role=listitem]>span:first-of-type]:whitespace-pre-wrap [&>[role=listitem]>span:first-of-type]:[overflow-wrap:anywhere]",
                // On a phone the code is the editor's size, so that most lines keep to one row.
                tight ? "@max-lg/lab:[&>[role=listitem]>span:first-of-type]:text-[0.8125rem]" : "@max-lg/lab:[&>[role=listitem]>span:first-of-type]:text-[0.84375rem]",
              )}
              style={{ counterReset: `line ${head.length}` } as CSSProperties}
            >
              {order.map((line, position) =>
                line === DIVIDER ? (
                  <Reorder.Item key="divider" value={DIVIDER} as="div" drag={false} layout="position" data-divider className="flex h-7 items-center gap-2.5 text-xs font-bold text-ink-3">
                    <span aria-hidden className="h-0.5 flex-1 rounded-full bg-line-strong" />
                    Lines below here are left out
                    <span aria-hidden className="h-0.5 flex-1 rounded-full bg-line-strong" />
                  </Reorder.Item>
                ) : (
                  <OrderLine
                    key={line}
                    value={line}
                    text={shown(texts[line])}
                    code
                    locked={false}
                    mark={dividerAt >= 0 && position > dividerAt ? null : position === errorTile ? "wrong" : current?.ok ? "right" : null}
                    position={position}
                    count={order.length}
                    onMove={(by) => move(position, by)}
                    hang={hangOf(shown(texts[line]))}
                  />
                ),
              )}
            </Reorder.Group>
            {tail.length > 0 && <FixedLines lines={tail.map(shown)} from={head.length + count + 1} small={tight} className="mt-2" />}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t-2 border-line px-3 py-2.5">
            <Button variant="primary" size="sm" onClick={run} data-lab-run>
              <Play className="size-3.5 fill-current" strokeWidth={2.5} />
              Run code
            </Button>
            <Button variant="secondary" size="sm" onClick={() => lab.stop()} disabled={!busy} aria-label="Stop" data-lab-stop>
              <Square className="size-3 fill-current" strokeWidth={2.5} />
              <span className="@max-sm/lab:hidden">Stop</span>
            </Button>
            {misses >= SHOW_AFTER && !solved && (
              <Button variant="ghost" size="sm" onClick={showOrder} className="ml-auto" data-order-show>
                <ListOrdered className="size-4" strokeWidth={2.25} />
                Show the order
              </Button>
            )}
            <Status lab={lab} starting={starting} verdict={current} checks={checks.length} maxTime={maxTime} className="basis-full" />
          </div>
        </div>

        <div ref={picture} className="flex min-w-0 scroll-mb-32 scroll-mt-24 flex-col border-t-2 border-line @3xl/lab:border-t-0">
          <div className="flex h-10 shrink-0 items-center gap-2.5 border-b border-line px-3">
            <span className="truncate text-[0.8125rem] font-bold text-ink">{scene.title}</span>
            {contact && <span className="rise-enter shrink-0 rounded-full bg-red-soft px-2.5 py-0.5 text-xs font-bold text-red">Contact</span>}
            <div className="ml-auto flex items-center gap-4">
              <ViewportValues lab={lab} scene={scene} reads={reads} />
            </div>
          </div>
          <div className={cn("relative w-full", scene.kind === "motor" ? "bg-sunken" : "bg-stage")} style={{ aspectRatio: viewAspect(scene) }} data-lab-viewport>
            <LabViewport lab={lab} scene={scene} reads={reads} />
            {kind === "arm" && <BenchBadge lab={lab} />}
          </div>
          <RecorderStrip lab={lab} lanes={lanes} scene={scene} />
          <Transport lab={lab} />
          {talks && <OutputPanel lab={lab} className="h-[8.25rem] shrink-0" />}
        </div>

        {showError && outcome?.error && (
          <div className="col-span-full border-t-2 border-line py-2" data-order-error>
            <ErrorCard error={outcome.error} />
          </div>
        )}
        {checks.length > 0 && (
          <div className="col-span-full">
            <ChecksPanel lab={lab} checks={checks} scene={scene} />
          </div>
        )}
      </div>

      {solved && explain != null && <Explanation>{typeof explain === "string" ? <CodeText text={explain} /> : explain}</Explanation>}
    </section>
  );
}

/** Where the later rows of a line that wraps start, in characters: two in from the line's own first word. */
function hangOf(line: string): number {
  return line.length - line.trimStart().length + 2;
}

/** Code that is part of the program but not of the puzzle: numbered like the tiles, and still. */
function FixedLines({ lines, from, small, className }: { lines: string[]; from: number; /** The smaller type the tiles have on a phone when their lines are far in. */ small: boolean; className?: string }) {
  return (
    <div className={cn("flex flex-col font-mono text-[0.9375rem] leading-7 text-ink-2", small ? "@max-lg/lab:text-[0.8125rem]" : "@max-lg/lab:text-[0.84375rem]", className)} data-order-fixed>
      {lines.map((line, i) => (
        <div key={i} className="flex min-w-0 items-baseline gap-2.5">
          <span className="w-[1.125rem] shrink-0 text-right text-xs font-medium text-ink-3">{from + i}</span>
          {/* Wraps as the tiles do. The 2.875rem is the width of a tile's handle. */}
          <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]" style={{ paddingLeft: `calc(2.875rem + ${hangOf(line)}ch)`, textIndent: `-${hangOf(line)}ch` }}>
            {line === "" ? " " : line}
          </span>
        </div>
      ))}
    </div>
  );
}

/** One line that says what the puzzle is doing right now, and how the last run did. */
function Status({
  lab,
  starting,
  verdict,
  checks,
  maxTime,
  className,
}: {
  lab: LabController;
  starting: boolean;
  verdict: { ok: boolean; exact: boolean } | null;
  checks: number;
  maxTime: number;
  className?: string;
}) {
  const phase = useLab(lab, (l) => l.phase);
  const outcome = useLab(lab, (l) => l.outcome);
  const python = useRuntimeStatus();

  let tone = "text-ink-3";
  let icon: ReactNode = null;
  let text: ReactNode = "Put the lines in order, then run them.";

  if (phase === "starting") {
    text = starting ? "Starting Python. The first run takes a few seconds." : "";
    icon = starting ? <LoaderCircle className="size-4 animate-spin text-accent motion-reduce:animate-none" strokeWidth={2.5} /> : null;
    tone = "text-ink-2";
  } else if (phase === "live") {
    icon = <span className="mx-0.5 block size-2 rounded-full bg-accent" />;
    text = "Running";
    tone = "text-ink-2";
  } else if (phase === "ended" && outcome) {
    const limit = outcome.status === "time-limit";
    const time = limit ? `Stopped at the ${maxTime} s time limit` : outcome.programTime < 0.005 ? "Finished" : `Finished in ${outcome.programTime.toFixed(2)} s`;
    if (verdict?.ok) {
      icon = <Check className="size-4" strokeWidth={3} />;
      text = verdict.exact ? `Correct. ${time}.` : `That order works too. ${time}.`;
      tone = "text-green";
    } else if (outcome.error && outcome.status !== "stopped") {
      icon = <TriangleAlert className="size-4" strokeWidth={2.5} />;
      text = outcome.error.title;
      tone = "text-red";
    } else if (outcome.status === "stopped") {
      text = `Stopped at ${lab.duration.toFixed(2)} s`;
      tone = "text-ink-2";
    } else if (!verdict) {
      // The tiles have been moved since: the picture is of the order before.
      text = `${time}. Run the new order to see what it does.`;
      tone = "text-ink-2";
    } else {
      const held = outcome.checks.filter((check) => check.pass).length;
      text = checks > 0 ? `Not yet. ${time}, and ${held} of ${checks} ${checks === 1 ? "check" : "checks"} passed.` : `Not yet. ${time}. Watch what it did, then change the order.`;
      tone = "text-ink-2";
    }
  } else if (python === "failed") {
    icon = <TriangleAlert className="size-4" strokeWidth={2.5} />;
    text = "Python could not load. Check your connection and reload the page.";
    tone = "text-red";
  }

  return (
    <div className={cn("flex min-h-6 min-w-0 items-start gap-1.5 text-[0.8125rem] font-semibold leading-6", tone, className)} role="status" data-lab-status>
      {icon && <span className="flex h-6 shrink-0 items-center">{icon}</span>}
      <span className="min-w-0">{text}</span>
    </div>
  );
}
