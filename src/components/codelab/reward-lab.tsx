"use client";

import { Check, LoaderCircle, Lock, Play, Square, TriangleAlert } from "lucide-react";
import { type CSSProperties, type ReactNode, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Tabs } from "radix-ui";
import { Wide, useGate } from "@/components/lesson";
import { usePrediction, usePredictionLock } from "@/components/robot/prediction";
import { useConst, useFrame, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { type CheckSpec, type LabResult, type RoverScene, type SceneName, findBlanks, resolveScene, resolveWorlds, shareLink } from "@/lib/python";
import { type RunKind, headlineOf, kindOf, remarksOn, shortOf } from "@/lib/python/reward-verdict";
import { SEARCH, type SearchPlan } from "@/lib/sim/reward-search";
import { ChecksPanel } from "./checks-panel";
import { Cell, useLab, useLabFrame } from "./controller";
import { CodeEditor, type EditorError, type EditorHandle } from "./editor";
import { FileTab, type Notice, NoticeIcon, RestoreButton, RunKeys, SolutionButton, StatusLine, UNLOCK_AFTER } from "./frame";
import { Hints } from "./hints";
import { useDelayed, useLessonLabel, useRuntimeStatus, useStable, useWarmPython } from "./hooks";
import { CodeText } from "./inline";
import { Console, tabClass } from "./output";
import { LaptopStrip, PhoneCode, type PhoneCodeHandle, useNarrowScreen } from "./phone";
import { heightToRead, tidyCode, useProgram } from "./program";
import { type SharedRun, registerLab } from "./registry";
import { SearchController, keptOf } from "./reward-lab/controller";
import { REWARD_FIELDS } from "./reward-lab/fields";
import { RoundBar, ScoreValue, SearchList, SearchResult, useSearchList } from "./reward-lab/result";
import { RoundPicture } from "./reward-lab/round-picture";
import { RoundsChart, RoundsKey } from "./reward-lab/rounds-chart";
import { addSearch, firstLine, keepSearch, openSearch, readList, readSearch, writeList, writeSearch } from "./reward-lab/searches";
import { keepPassing } from "./saved";
import { Transport } from "./transport";
import { LabViewport, ViewportValues } from "./viewports";

export type RewardLabProps = {
  /** A unique name for this lab, as a code lab's: it names the saved program and the last search. */
  id: string;
  /** Where the follower drives. The course's test loop is the only one so far. */
  scene?: Extract<SceneName, "test-loop">;
  /** The program the learner starts from: `reward(s)` and nothing else. `___` is a blank to fill in. */
  starter: string;
  /** A working answer. "Show solution" unlocks after three searches that do not pass. */
  solution?: string;
  /** Up to three hints, from a nudge to nearly the answer. */
  hints?: string[];
  /** On a phone, the choices for each blank, in the order they appear. Without a list a blank is a field to type in. */
  blankChoices?: string[][];
  /** Changes to the search itself. Leave it out: the numbers in docs/authoring/reward-lab.md are for the usual one. */
  search?: Partial<Omit<SearchPlan, "runTime">>;
  /** Seconds a run lasts, and the drive of the best settings after the search: 30. */
  runTime?: number;
  /** What the best settings have to do for the lab to pass: so many laps, each under so many seconds, without losing the tape. Without it no search passes or fails. */
  pass?: { laps: number; maxLapTime: number };
  /**
   * What holds the lesson's Continue button: `true`, a search whose best settings pass (the default with `pass`);
   * `"ran"`, one search played to its end, whatever it found (the default without); `false`, nothing.
   */
  gate?: boolean | "ran";
  /** Shown on the lesson bar while the gate is closed. */
  hint?: string;
  /**
   * Inside a `<PredictPanel>`: which outcomes the prediction is about. A search that ends another way does not reveal
   * the explanation, which would not be true of it; the lab says `otherwise` instead, and the prediction stays open.
   */
  prediction?: { about: RunKind[]; otherwise: string };
  /** The program can be searched with but not changed, and it is not saved. */
  readOnly?: boolean;
  /** Labs with the same name share one list of searches. Defaults to the lesson, or outside one to this lab. */
  searches?: string;
  /** Height of the editor and the picture side by side, px. */
  height?: number;
  /** Keep the lab inside the text column. */
  narrow?: boolean;
  onResult?: (result: LabResult) => void;
  /** Instructions, shown above the editor. */
  children?: ReactNode;
  className?: string;
};

type InnerProps = Omit<RewardLabProps, "gate" | "hint" | "narrow"> & {
  onPass?: () => void;
  /** The lab was passed in an earlier visit. */
  onPassedBefore?: () => void;
  /** A search has played to its end, now or in an earlier visit. */
  onSearched?: () => void;
};

/**
 * Lesson 10.4's lab: the learner writes `reward(s)`, a search tries 200 settings of a line follower and keeps what the
 * reward pays for, and the best settings drive the loop.
 *
 *   <RewardLab id="rewards" starter={`def reward(s):\n    return ___`} solution={`def reward(s):\n    return s.progress`}
 *     pass={{ laps: 2, maxLapTime: 13 }}>
 *     Pay for distance along the tape.
 *   </RewardLab>
 */
export function RewardLab({ gate, hint, narrow = false, ...lab }: RewardLabProps) {
  const gated = gate ?? (lab.pass ? true : "ran");
  const body = gated === "ran" ? <SearchedLab hint={hint} {...lab} /> : gated ? <PassedLab hint={hint} {...lab} /> : <Lab key={lab.id} {...lab} />;
  return narrow ? body : <Wide>{body}</Wide>;
}

function SearchedLab({ hint, ...lab }: InnerProps & { hint?: string }) {
  const gate = useGate({ hint: hint ?? "Run the search to continue." });
  return <Lab key={lab.id} {...lab} onSearched={gate.pass} />;
}

function PassedLab({ hint, ...lab }: InnerProps & { hint?: string }) {
  const gate = useGate({ hint: hint ?? "Find a reward that passes to continue." });
  return <Lab key={lab.id} {...lab} onPass={gate.pass} onPassedBefore={gate.pass} />;
}

/** The lab side by side: the picture is as wide as its half of the lab, and the code and the chart share the other. */
const HEIGHT = 592;
/** The chart and its bar, px. */
const CHART_HEIGHT = 228;
/** One column wide, the code and the picture take turns in a pane this tall. */
const PANE_HEIGHT = 372;

const SEARCH_WORDS = { first: "Search to see how your reward does.", again: "Change the reward and search again.", busy: "Checked when the best settings have driven." };

function Lab({ id, scene: sceneName = "test-loop", starter: rawStarter, solution: rawSolution, hints: rawHints, blankChoices, search, runTime, pass: rawPass, prediction, readOnly = false, searches, height, onPass, onPassedBefore, onSearched, onResult, children, className }: InnerProps) {
  const starter = useMemo(() => tidyCode(rawStarter), [rawStarter]);
  const solution = useMemo(() => (rawSolution === undefined ? undefined : tidyCode(rawSolution)), [rawSolution]);
  const hints = useStable((rawHints ?? []).filter((one) => typeof one === "string" && one.trim() !== ""));
  const plan = useStable<SearchPlan>({ ...SEARCH, ...search, runTime: runTime ?? SEARCH.runTime });
  const pass = useStable(rawPass);
  const about = useStable(prediction);
  const checks = useMemo<CheckSpec[]>(() => (pass ? [{ type: "laps", count: pass.laps, maxLapTime: pass.maxLapTime }, { type: "stays-on-line" }] : []), [pass]);
  const worlds = useMemo(() => resolveWorlds("rover", resolveScene("rover", sceneName), undefined, undefined), [sceneName]);
  const scene = worlds[0].scene as RoverScene;
  const lapLength = scene.track?.length ?? 1;
  const runs = plan.pop * plan.rounds;
  const lesson = useLessonLabel();
  const list = searches ?? lesson ?? id;

  const lab = useConst(() => new SearchController({ id, kind: "rover", worlds, checks, maxTime: plan.runTime, search: plan }));
  const notice = useConst(() => new Cell<Notice | null>(null));
  const root = useRef<HTMLElement>(null);
  const mainEditor = useRef<EditorHandle>(null);
  const phoneCode = useRef<PhoneCodeHandle>(null);
  const codePane = useRef<HTMLDivElement>(null);
  const lastRun = useRef<SharedRun | null>(null);
  const shared = useRef<{ changed: () => void } | null>(null);

  const [file, setFile] = useState<"main" | "solution">("main");
  const [solutionOpen, setSolutionOpen] = useState(false);
  const [ranFile, setRanFile] = useState<"main" | "solution">("main");
  const [pane, setPane] = useState<"code" | "sim">("code");
  const [editHere, setEditHere] = useState(false);
  const narrow = useNarrowScreen();
  const phone = narrow && !readOnly && !editHere;
  const still = useReducedMotion();
  const lock = usePredictionLock();
  const panel = usePrediction();

  const kept = useProgram({ id, starter, readOnly, lab, notice, rootRef: root, editorRef: mainEditor, phone, onPassedBefore });
  const { doc, persist, changed, replace } = kept;

  const phase = useLab(lab, (l) => l.phase);
  const busy = useLab(lab, (l) => l.busy);
  const animating = useLab(lab, (l) => l.animating);
  const searching = useLab(lab, (l) => l.searching);
  const looking = useLab(lab, (l) => l.look);
  const outcome = useLab(lab, (l) => l.outcome);
  const found = useLab(lab, (l) => (l.phase === "ended" ? l.found : null));
  const result = useLab(lab, (l) => l.result);
  const failedRuns = useLab(lab, (l) => l.failedRuns);
  const passedBefore = useLab(lab, (l) => l.passedBefore);
  const hintsOpen = useLab(lab, (l) => l.hintsOpen);
  const ranCode = useLab(lab, (l) => l.code);
  const computeMs = useLab(lab, (l) => l.computeMs);
  const watching = useLab(lab, (l) => l.phase === "live");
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
  const hasBlanks = useMemo(() => findBlanks(starter).length > 0, [starter]) || blanksLeft;
  const rows = useSearchList(list);
  const passed = pass !== undefined && (result?.passed ?? false);
  const open = Math.min(hintsOpen, hints.length);

  useFrame((dt) => lab.advance(dt), animating);
  useWarmPython(root);
  useEffect(() => {
    lab.setPace(!still);
  }, [lab, still]);
  useEffect(() => () => lab.dispose(), [lab]);

  /* ---- what the search found, in words ----------------------------------- */

  /** The search before this one, with another reward, stood still too. */
  const [again, setAgain] = useState(false);
  const words = useMemo(() => {
    const laps = found && lab.recording ? lab.recording.laps : [];
    if (!found) return null;
    return { kind: kindOf(found.facts, laps, lapLength), headline: headlineOf(found, laps, lapLength, passed), notes: remarksOn(found, laps, lapLength, lab.rounds, { passed, again }) };
  }, [found, lab, lapLength, passed, again]);
  // The search ended another way than the open prediction is about: say so, first of all.
  const beside = words && about && !about.about.includes(words.kind) && panel.managed && panel.phase !== "done" ? about.otherwise : null;
  const notes = words ? [...(beside === null ? [] : [beside]), ...words.notes] : [];

  /** The outcome is out: tell the prediction this lab is part of, unless it is about another outcome. */
  const settle = useCallback((): void => {
    const now = lab.found;
    if (!now || !lab.recording) return;
    if (!about || about.about.includes(kindOf(now.facts, lab.recording.laps, lapLength))) lock.finish();
  }, [lab, about, lapLength, lock]);

  // The controller reads these when a search starts and when it ends, so they only need to be current by then.
  useEffect(() => {
    lab.configure({
      id,
      kind: "rover",
      worlds,
      checks,
      maxTime: plan.runTime,
      hints: open,
      lesson,
      search: plan,
      onPass,
      onResult: (ended) => {
        const now = lab.found;
        const take = lab.recording;
        if (ended.status === "ok" && now && take) {
          if (pass && ended.passed) {
            kept.markPassed();
            if (!ended.usedSolution && !readOnly) keepPassing(id, ended.code);
          }
          writeSearch(id, keepSearch(plan, ended.code, lab.rounds, now, ended.usedSolution));
          const way = lab.rounds[now.round]?.ways[now.index] ?? new Float32Array();
          const last = readList(list)[0] ?? null;
          setAgain(last?.kind === "stood" && last.code.trim() !== ended.code.trim());
          writeList(
            list,
            addSearch(readList(list), {
              lab: id,
              code: ended.code,
              line: firstLine(ended.code),
              kind: kindOf(now.facts, take.laps, lapLength),
              did: shortOf(now.facts, take.laps, lapLength),
              score: now.score,
              passed: pass !== undefined && ended.passed,
              way: Array.from(way, (v) => Math.round(v * 100)),
            }),
          );
          onSearched?.();
          settle();
        }
        persist();
        lastRun.current = { code: ended.code, worlds: lab.worlds, takes: lab.takes, shown: lab.shown, result: ended };
        shared.current?.changed();
        onResult?.(ended);
      },
    });
  });

  // A search made in an earlier visit has opened the step it held, whatever is on screen now. Saying so twice is harmless.
  useEffect(() => {
    if (openSearch(readSearch(id), plan)) onSearched?.();
  }, [id, plan, onSearched]);

  // After a reload the last search comes back with its result. Behind an open prediction it waits until the learner has
  // made one, and then answers it: it is the search they would have run.
  const back = useRef(false);
  useEffect(() => {
    if (back.current || lock.locked) return;
    back.current = true;
    if (lab.bringBack(readSearch(id))) settle();
  }, [lab, id, lock.locked, settle]);

  // Other widgets on the page can ask for this lab by its id.
  useEffect(() => {
    const entry = registerLab({ id, kind: "rover", code: () => doc.value, worlds: () => lab.config.worlds, lastRun: () => lastRun.current, player: lab });
    shared.current = entry;
    const off = doc.subscribe(entry.changed);
    return () => {
      off();
      shared.current = null;
      entry.remove();
    };
  }, [id, doc, lab]);

  /* ---- running ----------------------------------------------------------- */

  const run = useCallback(() => {
    // Inside a <PredictPanel>, the prediction comes first.
    if (lock.locked) return;
    const fromSolution = file === "solution" && solution !== undefined;
    const source = fromSolution ? solution : doc.value;
    const blank = fromSolution ? undefined : findBlanks(source)[0];
    if (blank) {
      notice.set({ kind: "blank", text: `Fill in the blank on line ${blank.line} first.` });
      setFile("main");
      setPane("code");
      requestAnimationFrame(() => {
        if (phoneCode.current) phoneCode.current.focusEmptyBlank();
        else mainEditor.current?.select(blank.from, blank.to);
      });
      return;
    }
    kept.flush();
    notice.set(null);
    setRanFile(fromSolution ? "solution" : "main");
    lock.begin();
    lab.run(source, fromSolution);
  }, [lock, file, solution, doc, notice, kept, lab]);

  // One column wide, the code and the picture share one space: show the picture once there is something to watch.
  const [wasWatching, setWasWatching] = useState(false);
  if (watching !== wasWatching) {
    setWasWatching(watching);
    if (watching) setPane("sim");
  }

  // The same for a round pressed in the chart, which is on screen under either of them.
  const [wasLooking, setWasLooking] = useState(false);
  if ((looking !== null) !== wasLooking) {
    setWasLooking(looking !== null);
    if (looking !== null) setPane("sim");
  }

  const [tab, setTab] = useState("rounds");
  const failed = Boolean(outcome?.error);
  const [wasFailed, setWasFailed] = useState(false);
  if (failed !== wasFailed) {
    setWasFailed(failed);
    // An error is always worth seeing; a search that runs has a chart to look at.
    setTab(failed ? "console" : "rounds");
    // The line to mend is in the code, and there is no search to look at.
    if (failed) setPane("code");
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
      requestAnimationFrame(() => mainEditor.current?.goToLine(line));
    },
    [ranFile],
  );

  const backToCode = useCallback(() => {
    setPane("code");
    requestAnimationFrame(() => codePane.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  }, []);

  const openHint = useCallback(() => {
    const next = Math.min(hints.length, open + 1);
    lab.showHints(next);
    kept.markHints(next);
    persist();
  }, [hints, open, lab, persist, kept]);

  const restore = useCallback(() => {
    replace(starter, true);
    setFile("main");
    mainEditor.current?.focus();
  }, [starter, replace]);

  /* ---- the frame --------------------------------------------------------- */

  const unlocked = solution !== undefined && (failedRuns >= UNLOCK_AFTER || passedBefore || passed || solutionOpen);
  const hasText = children != null && children !== false;
  const tag = phone && file === "main" && hasBlanks ? "Fill in the blanks" : readOnly || file === "solution" || phone ? "Read only" : "";
  // Behind an open prediction, what this lab found last time would give the answer away.
  const listed = lock.locked ? rows.filter((row) => row.lab !== id) : rows;
  const vars = {
    "--lab-height": `${height ?? HEIGHT}px`,
    "--pane-height": `${PANE_HEIGHT}px`,
    "--code-height": readOnly && file === "main" ? `min(${PANE_HEIGHT}px, ${heightToRead(starter)})` : `${PANE_HEIGHT}px`,
    "--out-height": `${CHART_HEIGHT}px`,
  } as CSSProperties;
  const rounds = searching || looking !== null;

  return (
    <section
      ref={root}
      aria-label={`Reward lab: ${id.replace(/[-_]+/g, " ")}`}
      className={cn("@container/lab not-prose w-full min-w-0 text-base text-ink", className)}
      style={vars}
      data-rewardlab={id}
      data-phase={phase}
      data-searching={searching ? "true" : "false"}
      data-status={outcome?.status ?? ""}
      data-passed={passed ? "true" : "false"}
      data-failed-runs={failedRuns}
      data-compute-ms={computeMs}
      data-hints={open}
      data-phone={phone ? "true" : "false"}
    >
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        {(hasText || hints.length > 0) && (
          <div className="flex flex-col gap-3 border-b-2 border-line px-4 py-3.5 @3xl/lab:px-5">
            {hasText && (
              <div className="prose" style={{ fontSize: "0.9375rem", lineHeight: 1.55 }}>
                {children}
              </div>
            )}
            {hints.length > 0 && <Hints hints={hints} open={open} onOpen={openHint} />}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-b-2 border-line px-3 pb-3 pt-2.5">
          {lock.locked ? (
            <Button variant="primary" size="sm" disabled data-lab-run data-locked>
              <Lock className="size-3.5" strokeWidth={2.5} />
              <span className="@max-3xl/lab:hidden">{lock.reason}</span>
              <span className="@3xl/lab:hidden">Predict first</span>
            </Button>
          ) : (
            <Button variant="primary" size="sm" onClick={run} data-lab-run>
              <Play className="size-3.5 fill-current" strokeWidth={2.5} />
              Search
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => lab.stop()} disabled={!busy} aria-label="Stop" data-lab-stop>
            <Square className="size-3 fill-current" strokeWidth={2.5} />
            <span className="@max-sm/lab:hidden">Stop</span>
          </Button>
          <Status lab={lab} rounds={plan.rounds} runs={runs} judged={pass !== undefined} passed={passed} starting={starting} notice={said} locked={lock.locked} className="order-last basis-full @3xl/lab:order-none @3xl/lab:ml-1.5 @3xl/lab:flex-1 @3xl/lab:basis-0" />
          <Segmented
            size="sm"
            aria-label="Show the code or the search"
            className="ml-auto @3xl/lab:hidden"
            value={pane}
            onChange={setPane}
            options={[
              { value: "code", label: "Code" },
              { value: "sim", label: "Search" },
            ]}
          />
        </div>

        {/* Side by side: the code over the chart, and the picture beside them. One column: the code or the picture, then the chart. */}
        <div className="flex flex-col @3xl/lab:grid @3xl/lab:h-(--lab-height) @3xl/lab:grid-cols-2 @3xl/lab:grid-rows-[minmax(0,1fr)_var(--out-height)] @5xl/lab:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div ref={codePane} className={cn("flex h-(--code-height) min-w-0 scroll-mt-24 flex-col @3xl/lab:h-auto @3xl/lab:min-h-0", pane !== "code" && "@max-3xl/lab:hidden")} data-lab-code-pane>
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
              {tag && (
                <span className="truncate rounded-xs bg-sunken px-1.5 py-0.5 text-2xs font-bold text-ink-3" data-lab-tag>
                  {tag}
                </span>
              )}
              <div className="ml-auto flex items-center gap-0.5">
                {solution !== undefined && (
                  <SolutionButton
                    unlocked={unlocked}
                    open={solutionOpen}
                    failedRuns={failedRuns}
                    runs="searches"
                    onToggle={() => {
                      setSolutionOpen(!solutionOpen);
                      setFile(solutionOpen ? "main" : "solution");
                    }}
                  />
                )}
                {!readOnly && <RestoreButton disabled={!dirty} onRestore={restore} />}
              </div>
            </div>
            {phone ? (
              <PhoneCode key={docVersion} ref={phoneCode} className={cn("flex-1", file !== "main" && "hidden")} doc={doc} starter={starter} choices={blankChoices} ranCode={ranCode} errorLine={editorError?.line} onChange={changed} label="main.py, Python code" />
            ) : (
              <CodeEditor ref={mainEditor} className={cn("flex-1", file !== "main" && "hidden")} initialDoc={starter} kind="python" given={GIVEN} label="main.py, Python code" readOnly={readOnly} onChange={changed} onRun={run} error={editorError} />
            )}
            {solutionOpen && solution !== undefined && <CodeEditor key={solution} className={cn("flex-1", file !== "solution" && "hidden")} initialDoc={solution} kind="python" given={GIVEN} label="solution.py, Python code" readOnly onRun={run} />}
          </div>

          <div className={cn("flex h-(--pane-height) min-w-0 flex-col @3xl/lab:row-span-2 @3xl/lab:h-auto @3xl/lab:min-h-0 @3xl/lab:border-l-2 @3xl/lab:border-line", pane !== "sim" && "@max-3xl/lab:hidden")}>
            <div className="flex h-10 shrink-0 items-center gap-3 border-b border-line px-3">
              <PictureTitle lab={lab} rounds={plan.rounds} title={scene.title} runs={runs} />
              <div className="ml-auto flex items-center gap-4" data-lab-values>
                {!rounds && <ViewportValues lab={lab} scene={scene} />}
                {looking === null && <ScoreValue lab={lab} best={searching} />}
              </div>
            </div>
            <div className="relative min-h-0 min-w-0 flex-1 bg-stage" data-lab-viewport>
              {rounds ? <Rounds lab={lab} scene={scene} plan={plan} /> : <LabViewport lab={lab} scene={scene} />}
              {starting && (
                <div className="fade-enter pointer-events-none absolute inset-x-0 top-3 flex justify-center">
                  <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-1.5 text-[0.8125rem] font-bold text-ink ring-[1.5px] ring-line">
                    <LoaderCircle className="size-4 animate-spin text-accent motion-reduce:animate-none" strokeWidth={2.5} />
                    Starting Python
                  </span>
                </div>
              )}
            </div>
            {rounds ? <RoundBar lab={lab} keep={plan.keep} pop={plan.pop} /> : <Transport lab={lab} />}
          </div>

          <Tabs.Root value={tab} onValueChange={setTab} data-lab-output={tab} className="flex h-(--out-height) min-h-0 min-w-0 flex-col border-t border-line bg-surface @3xl/lab:col-start-1 @3xl/lab:row-start-2 @3xl/lab:h-auto @3xl/lab:border-t-2">
            <Tabs.List className="flex shrink-0 items-center gap-4 border-b border-line px-3" aria-label="The search and its output">
              <Tabs.Trigger value="rounds" className={tabClass}>
                Rounds
              </Tabs.Trigger>
              <Tabs.Trigger value="console" className={tabClass}>
                Console
              </Tabs.Trigger>
              {found && tab === "rounds" && <span className="fade-enter ml-auto truncate text-xs font-semibold text-ink-3">Press a round to see its runs</span>}
            </Tabs.List>
            <Tabs.Content value="rounds" className="flex min-h-0 flex-1 flex-col outline-none" tabIndex={-1}>
              <div className="relative min-h-0 flex-1">
                <RoundsChart lab={lab} rounds={plan.rounds} keep={plan.keep} pop={plan.pop} />
              </div>
              <RoundsKey keep={plan.keep} pop={plan.pop} className="px-3 pb-2 pt-0.5" />
            </Tabs.Content>
            <Tabs.Content value="console" forceMount className="relative min-h-0 flex-1 outline-none data-[state=inactive]:hidden" tabIndex={-1}>
              <Console lab={lab} onGoToLine={goToLine} shown={tab === "console"} timed={false} />
            </Tabs.Content>
          </Tabs.Root>
        </div>

        <SearchResult lab={lab} headline={words?.headline ?? null} passed={passed} notes={notes} runs={runs} />
        {checks.length > 0 && <ChecksPanel lab={lab} checks={checks} scene={scene} readOnly={readOnly} words={SEARCH_WORDS} toCode={pane === "sim" && !readOnly ? { label: phone && !hasBlanks ? "See the code" : "Edit the code", go: backToCode } : undefined} />}
        <SearchList rows={listed} scene={scene} />
        {!readOnly && <LaptopStrip className="min-[640px]:hidden" makeLink={() => shareLink(window.location.href, id, doc.value)} onEditHere={editHere ? undefined : () => setEditHere(true)} />}
      </div>
    </section>
  );
}

const GIVEN = { name: "s", fields: REWARD_FIELDS };

/** The round that is on, on the loop. */
function Rounds({ lab, scene, plan }: { lab: SearchController; scene: RoverScene; plan: SearchPlan }) {
  useLabFrame(lab);
  const view = lab.inView;
  const round = view?.round ?? null;
  const kept = useMemo(() => (round ? keptOf(round, plan.keep) : null), [round, plan.keep]);
  return <RoundPicture scene={scene} round={round} drive={view?.drive ?? 0} kept={view?.settled ? kept : null} seconds={plan.runTime} />;
}

/** What the picture is of. */
function PictureTitle({ lab, rounds, title, runs }: { lab: SearchController; rounds: number; title: string; runs: number }) {
  const text = useLab(lab, (l) => {
    if (l.look !== null) return `Round ${l.look + 1} of ${rounds}`;
    if (l.searching) return `Round ${Math.min(rounds, (l.inView?.round.round ?? 0) + 1)} of ${rounds}`;
    return l.found ? `Best of ${runs} runs` : title;
  });
  return (
    <span className="tabular truncate text-[0.8125rem] font-bold text-ink" data-reward-title>
      {text}
    </span>
  );
}

/** One line that says what the lab is doing right now. */
function Status({ lab, rounds, runs, judged, passed, starting, notice, locked, className }: { lab: SearchController; rounds: number; runs: number; judged: boolean; passed: boolean; starting: boolean; notice: Notice | null; locked: boolean; className?: string }) {
  const phase = useLab(lab, (l) => l.phase);
  const outcome = useLab(lab, (l) => l.outcome);
  const searching = useLab(lab, (l) => (l.searching ? Math.min(rounds, (l.inView?.round.round ?? 0) + 1) : 0));
  const python = useRuntimeStatus();
  let tone = "text-ink-3";
  let icon: ReactNode = null;
  let text: ReactNode = null;

  if (notice && phase !== "starting" && phase !== "live") {
    icon = <NoticeIcon kind={notice.kind} />;
    text = <CodeText text={notice.text} />;
    tone = "text-ink";
  } else if (phase === "starting") {
    if (starting) {
      icon = <LoaderCircle className="size-4 animate-spin text-accent motion-reduce:animate-none" strokeWidth={2.5} />;
      text = "Starting Python. The first search takes a few seconds.";
      tone = "text-ink-2";
    }
  } else if (phase === "live") {
    icon = <span className="mx-0.5 block size-2 rounded-full bg-accent" />;
    text = searching > 0 ? `Searching: round ${searching} of ${rounds}` : "The best settings drive the loop";
    tone = "text-ink-2";
  } else if (phase === "ended" && outcome) {
    if (outcome.error) {
      icon = <TriangleAlert className="size-4" strokeWidth={2.5} />;
      text = outcome.error.title;
      tone = "text-red";
    } else if (outcome.status === "stopped") {
      text = "Stopped";
      tone = "text-ink-2";
    } else if (passed) {
      icon = <Check className="size-4" strokeWidth={3} />;
      text = "Passed";
      tone = "text-green";
    } else {
      icon = judged ? null : <Check className="size-4 text-green" strokeWidth={3} />;
      text = judged ? `Searched ${runs} runs. The best one does not pass yet.` : `Searched ${runs} runs`;
      tone = "text-ink-2";
    }
  } else if (python === "failed") {
    icon = <TriangleAlert className="size-4" strokeWidth={2.5} />;
    text = "Python could not load. Check your connection and reload the page.";
    tone = "text-red";
  } else if (locked) {
    text = "The search starts once you have made your prediction.";
  } else if (python === "loading") {
    icon = <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" strokeWidth={2.5} />;
    text = "Getting Python ready";
  } else {
    text = <RunKeys does="searches" ready="Ready to search" />;
  }
  return (
    <StatusLine icon={icon} tone={tone} notice={notice?.kind} className={className}>
      {text}
    </StatusLine>
  );
}
