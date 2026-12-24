"use client";

import { ArrowRight, LoaderCircle, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import type { PredictionLock } from "@/components/robot/prediction";
import { Stage, type StageStatus, useFrame, useRedraw } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import type { CorridorName } from "@/lib/learn/corridors";
import { type Job, type RunPath, networkReady, sendOff } from "@/lib/learn/jobs";
import { type NetworkName, type Take, type Version, EMPTY_NOTEBOOK } from "@/lib/learn/notebook";
import { type TestStart, runNetwork } from "@/lib/learn/session";
import { type TeachTest, type TestResult, gotRound, runChip, runText, startsOf, tenths, testKey } from "@/lib/learn/tests";
import { Buttons, Locked, Message } from "./bits";
import { ASPECT, AllRuns, Bump, CorridorPicture, FloorLine, RoverAt, TakeTrail } from "./picture";
import { Playback, lineOf } from "./playback";
import { type Aside, keepPaths, pathKey, pathsOf, useAsides, useWorker } from "./store";
import { Tiles } from "./tiles";

/** A network a test can be run with. */
export type Subject = {
  id: string;
  /** "3 laps". */
  label: string;
  /** Null until it has been taught. */
  version: Version | null;
  /** The network, taught now if it has to be. */
  ready: () => Job<Version>;
  /** The sample driver's network of the same name, to compare with: given when this one learned from the learner's own driving. */
  twin?: NetworkName | null;
};

/** What a line under a result can be made of. */
export type Tested = {
  test: TeachTest;
  subject: Subject;
  result: TestResult;
  /** What the sample driver's network does in the same test, once worked out. */
  sample?: TestResult;
  /** What this network does from the same starts in the clean corridor, for a test in varied worlds. */
  clean?: TestResult;
  /** What the first of the `others` does in the same test. */
  first?: TestResult;
};

export type TestViewProps = {
  scene: CorridorName;
  tests: readonly TeachTest[];
  /** The networks this step is about. Every test is run with each. */
  subjects: readonly Subject[];
  /** Networks from before, shown in the list of results to compare with where they went through the same test. The first is put through it if it has not been. */
  others?: readonly Subject[];
  lock: PredictionLock;
  onScreen: boolean;
  /** The driving a network copies, drawn faintly under a single run. */
  laps?: Take | null;
  /** Keep a result. `made` is the network, when it had to be taught first. */
  onResult: (made: Version, key: string, result: TestResult) => void;
  /** More to say under a result. */
  note?: (tested: Tested) => ReactNode;
  /** For a test in varied worlds, say what the same network does from the same starts in the clean corridor. */
  clean?: boolean;
  /** Said before the first test. */
  before?: ReactNode;
  next?: { label: string; go: () => void } | null;
  back?: ReactNode;
  title?: ReactNode;
  caption?: ReactNode;
};

type Card = { id: string; test: TeachTest; subject: Subject; key: string };
type Live = { card: string; runs: RunPath[] };
/** A run in the picture. `counts` holds the network of a single test until its run has been watched to the end: the result is not told before. */
type Shown = { card: string; index: number; playback: Playback; line: number[]; counts: { made: Version; result: TestResult } | null };

const SPEEDS = [1, 4] as const;

const verb = ({ way = "anticlockwise", starts, varied }: TeachTest): string => {
  if (starts === undefined) return way === "clockwise" ? "Start it clockwise" : "Let it drive";
  return varied === undefined || way === "both" ? `Test from ${starts} starts` : `Test in ${starts} varied worlds`;
};

/** A network put to the test: one run from the corridor's own start, or many starts as tiles, any of which can be watched. */
export function TestView({ scene, tests, subjects, others = [], lock, onScreen, laps, onResult, note, clean = false, before, next, back, title, caption }: TestViewProps) {
  const redraw = useRedraw();
  const worker = useWorker(onScreen);
  // A step that asks for a prediction first must not give the answer away after a reload: results show once they have been run here.
  const [veiled] = useState(lock.locked);
  const [unveiled, setUnveiled] = useState<readonly string[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const [speed, setSpeed] = useState<number>(1);

  const cards: Card[] = tests.flatMap((test) => subjects.map((subject) => ({ id: `${subject.id}#${testKey(test)}`, test, subject, key: testKey(test) })));
  const resultOf = (card: Card): TestResult | null => (veiled && !unveiled.includes(card.id) ? null : (card.subject.version?.results[card.key] ?? null));
  const card = cards.find((one) => one.id === chosen) ?? cards[0];
  const result = resultOf(card);
  const many = card.test.starts !== undefined;
  const starts = useMemo(() => startsOf(scene, card.test), [scene, card.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const single = !many;
  const playing = shown !== null && shown.card === card.id ? shown : null;
  const running = live !== null && live.card === card.id ? live : null;
  const version = card.subject.version;

  const finished = (one: Card, made: Version, got: TestResult) => {
    onResult(made, one.key, got);
    setUnveiled((ids) => (ids.includes(one.id) ? ids : [...ids, one.id]));
    // The first test of the step is the one the prediction was about.
    if (one.id === cards[0].id) {
      lock.report(gotRound(got));
      lock.finish();
    }
  };

  const run = (one: Card) => {
    if (lock.locked || worker.busy) return;
    lock.begin();
    setChosen(one.id);
    setShown(null);
    const list = startsOf(scene, one.test);
    worker.start(one.subject.ready(), (made) => {
      if (one.test.starts === undefined) {
        const playback = play(made, one, list[0], 0, true);
        if (playback) setSpeed(1);
        return;
      }
      const runs: RunPath[] = [];
      setLive({ card: one.id, runs });
      worker.start(
        sendOff(made.knobs, list, (_, path) => {
          runs.push(path);
          redraw();
        }),
        (got) => {
          keepPaths(made, one.key, runs);
          setLive(null);
          finished(one, made, got);
        },
        1,
      );
    });
  };

  /** Put one run in the picture and play it. */
  const play = (made: Version, one: Card, from: TestStart, index: number, counts: boolean): Playback => {
    const full = runNetwork(made.knobs, from, true);
    const playback = new Playback(full);
    playback.play();
    setShown({ card: one.id, index, playback, line: lineOf(full), counts: counts ? { made, result: { outcomes: [full.outcome], times: [Math.round(full.time * 100) / 100] } } : null });
    return playback;
  };
  const watch = (index: number) => {
    if (!version) return;
    // A run that got round is a whole lap: nobody needs all of it at walking pace.
    setSpeed(result?.outcomes[index] === "round" ? 4 : 1);
    play(version, card, starts[index], index, false);
  };

  const over = (one: Shown) => {
    if (!one.counts) return;
    const its = cards.find((other) => other.id === one.card);
    setShown({ ...one, counts: null });
    if (its) finished(its, one.counts.made, one.counts.result);
  };
  useFrame((dt) => {
    if (!shown) return;
    shown.playback.forward(dt * speed);
    if (shown.playback.ended) over(shown);
    redraw();
  }, shown !== null && shown.playback.playing && onScreen);

  // After a reload the count is there but not the lines on the floor: drive them again, quietly.
  const paths = version && result && many ? pathsOf(version, card.key) : undefined;
  const again = useWorker(onScreen);
  useFrame(() => {
    if (!version) return;
    const runs: RunPath[] = [];
    again.start(
      sendOff(version.knobs, starts, (_, path) => runs.push(path)),
      () => {
        keepPaths(version, card.key, runs);
        redraw();
      },
    );
  }, many && result !== null && version !== null && !paths && !again.busy && !worker.busy && onScreen);
  const settledRun = useMemo(() => (single && result && version ? runNetwork(version.knobs, starts[0], true) : null), [single, result, version, starts]);

  // What to compare a result with.
  const twin = card.subject.twin;
  const asides: Aside[] = [];
  const sampleKey = twin ? `sample ${scene} ${twin} ${card.key}` : "";
  const cleanKey = clean && version ? `clean ${pathKey(version, card.key)}` : "";
  if (result && twin) asides.push({ key: sampleKey, make: () => sampleTest(scene, twin, starts) });
  if (cleanKey && result && version && card.test.varied !== undefined) asides.push({ key: cleanKey, make: () => sendOff(version.knobs, startsOf(scene, { ...card.test, varied: undefined })) });
  const base = others.length > 0 ? others[0] : null;
  const baseKey = base ? `base ${scene} ${base.version ? pathKey(base.version, card.key) : `${base.id} ${card.key}`}` : "";
  if (result && base && !base.version?.results[card.key]) asides.push({ key: baseKey, make: () => subjectTest(base, starts) });
  const aside = useAsides(asides, onScreen);
  const first = base ? (base.version?.results[card.key] ?? aside(baseKey)) : undefined;
  const tested: Tested | null = result ? { test: card.test, subject: card.subject, result, sample: twin ? aside(sampleKey) : undefined, clean: cleanKey && card.test.varied !== undefined ? aside(cleanKey) : undefined, first } : null;

  const todo = resultOf(card) === null ? card : (cards.find((one) => resultOf(one) === null) ?? null);
  const busy = worker.busy || (playing?.counts ?? null) !== null;
  const total = starts.length;
  const at = playing ? playing.playback : null;
  const outcome = playing ? playing.playback.run.outcome : null;

  const status: StageStatus | null = running
    ? { tone: "accent", text: `Run ${Math.min(total, running.runs.length + 1)} of ${total}` }
    : worker.busy
      ? { tone: "accent", text: "Getting the network ready" }
      : playing && at
        ? at.ended
          ? { tone: outcome === "round" ? "green" : "red", text: runChip(outcome!, at.length) }
          : { tone: "accent", text: many ? `Start ${playing.index + 1} of ${total}` : "The network is driving" }
        : result
          ? many
            ? { tone: "ink", text: `${gotRound(result)} of ${total}` }
            : { tone: result.outcomes[0] === "round" ? "green" : "red", text: runChip(result.outcomes[0], result.times[0]) }
          : null;

  const corridor = starts[playing?.index ?? 0].corridor;
  const outcomes = running ? running.runs.map((path) => path.outcome) : (result?.outcomes ?? []);
  const times = running ? running.runs.map((path) => path.time) : (result?.times ?? []);
  const drawn = running ? running.runs : (paths ?? []);
  const world = playing ? playing.playback.run.world : corridor.world;
  const pose = at ? at.pose : settledRun && single ? lastPose(settledRun) : corridor.route.start;
  const touched = at ? at.ended && outcome === "touched" : settledRun?.outcome === "touched";

  const more = tested ? note?.(tested) : null;
  const rows = scoreRows(cards, others, resultOf, (subject, key) => subject.version?.results[key] ?? (subject === base && key === card.key ? (first ?? null) : null));
  return (
    <div data-teach="test" data-teach-state={busy ? "running" : playing && !at?.ended ? "playing" : result ? "tested" : "waiting"} data-teach-round={result ? gotRound(result) : undefined}>
      <Stage
        title={title ?? (tests.length > 1 || subjects.length > 1 ? card.test.label : corridor.title)}
        status={status}
        aspect={ASPECT.wide}
        aspectMobile={ASPECT.phone}
        caption={caption}
        controlColumns={1}
        controls={
          <>
            {(playing || (single && settledRun)) && !worker.busy && (
              <div className="flex flex-wrap items-center gap-2.5" data-teach-player>
                {at && !at.ended ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      if (at.playing) at.pause();
                      else at.play();
                      setShown((now) => (now ? { ...now } : now));
                    }}
                    data-teach-play
                  >
                    {at.playing ? <Pause aria-hidden className="size-4" strokeWidth={2.5} /> : <Play aria-hidden className="size-4 fill-current" strokeWidth={2.5} />}
                    {at.playing ? "Pause" : "Play"}
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => watch(playing?.index ?? 0)} data-teach-replay>
                    <RotateCcw aria-hidden className="size-4" strokeWidth={2.5} /> Watch again
                  </Button>
                )}
                <Segmented size="sm" aria-label="Playback speed" value={String(speed)} onChange={(value) => setSpeed(Number(value))} options={SPEEDS.map((times) => ({ value: String(times), label: times === 1 ? "Real speed" : `${times} times` }))} />
                {playing && at && !at.ended && playing.counts && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      at.seek(at.length);
                      over(playing);
                    }}
                    data-teach-skip
                  >
                    <SkipForward aria-hidden className="size-4" strokeWidth={2.5} /> Skip to the end
                  </Button>
                )}
                {many && playing && (
                  <Button size="sm" variant="ghost" onClick={() => setShown(null)} data-teach-all-runs>
                    Show all {total} runs
                  </Button>
                )}
                {at && <span className="tabular ml-auto text-sm font-semibold text-ink-3">{tenths(at.t)} s</span>}
              </div>
            )}
            {(todo || next || back) && !(busy && single) && (
              <Buttons>
                {todo ? (
                  <Button variant="primary" onClick={() => run(todo)} disabled={lock.locked || busy} data-teach-test>
                    {lock.locked ? (
                      <Locked reason={lock.reason} />
                    ) : busy ? (
                      <>
                        <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" strokeWidth={2.5} /> Testing
                      </>
                    ) : (
                      <>
                        <Play aria-hidden className="size-4 fill-current" strokeWidth={2.5} /> {todo.id === card.id ? verb(todo.test) : `Next: ${todo.test === card.test ? todo.subject.label : lower(verb(todo.test))}`}
                      </>
                    )}
                  </Button>
                ) : (
                  next && (
                    <Button variant="primary" onClick={next.go} data-teach-next>
                      {next.label} <ArrowRight aria-hidden className="size-4" strokeWidth={2.5} />
                    </Button>
                  )
                )}
                {!busy && back}
              </Buttons>
            )}
            {!result && !busy && before && <Message>{before}</Message>}
            {tested && (many || more) && (
              <Message>
                {many && (
                  <>
                    <b className="tabular font-bold text-ink">
                      {gotRound(tested.result)} of {total}
                    </b>{" "}
                    got round.{" "}
                    {tested.clean && (
                      <>
                        In the clean corridor the same network gets round from{" "}
                        <b className="tabular font-bold text-ink">
                          {gotRound(tested.clean)} of these {total}
                        </b>
                        .{" "}
                      </>
                    )}
                  </>
                )}
                {more}
                {many && !playing && <> Press a tile to watch its run.</>}
              </Message>
            )}
            {many && (running || result) && <Tiles starts={starts} outcomes={outcomes} times={times} chosen={playing?.index ?? null} choose={watch} />}
            {rows.length > 1 && !busy && (
              <Scores
                rows={rows}
                chosen={card.id}
                choose={(id) => {
                  setChosen(id);
                  setShown(null);
                }}
              />
            )}
          </>
        }
      >
        <CorridorPicture corridor={corridor} world={world} label={describe(corridor.title, tested, playing)}>
          {single && laps && <TakeTrail trail={laps.trail} tone="green" opacity={0.4} width={3} />}
          {many && !playing && <AllRuns runs={drawn} count={drawn.length} world={corridor.world} />}
          {playing && <FloorLine points={playing.line} count={playing.playback.index + 1} tone="accent" />}
          {!playing && settledRun && <FloorLine points={lineOf(settledRun)} tone="accent" />}
          {(playing || single || (!running && !result)) && (
            <>
              <RoverAt pose={pose} touching={touched} />
              {touched && <Bump at={pose} world={world} />}
            </>
          )}
        </CorridorPicture>
      </Stage>
    </div>
  );
}

const lower = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

function* subjectTest(subject: Subject, starts: readonly TestStart[]): Job<TestResult> {
  const made = yield* subject.ready();
  return yield* sendOff(made.knobs, starts);
}

function* sampleTest(scene: CorridorName, network: NetworkName, starts: readonly TestStart[]): Job<TestResult> {
  const made = yield* networkReady(EMPTY_NOTEBOOK, scene, network);
  return yield* sendOff(made.knobs, starts);
}

function lastPose({ frames }: { frames: { x: number[]; y: number[]; theta: number[] } }) {
  const i = frames.x.length - 1;
  return { x: frames.x[i], y: frames.y[i], theta: frames.theta[i] };
}

function describe(title: string, tested: Tested | null, playing: Shown | null): string {
  if (playing) return `${title} seen from above, the network driving.`;
  if (!tested) return `${title} seen from above, the rover waiting at the start.`;
  const { outcomes, times } = tested.result;
  return outcomes.length === 1 ? `${title} seen from above. ${runText(outcomes[0], times[0])}.` : `${title} seen from above with every run drawn on it. ${gotRound(tested.result)} of ${outcomes.length} got round.`;
}

/* -------------------------------------------------------------------------- */
/*  Every result so far                                                       */
/* -------------------------------------------------------------------------- */

type Score = { id: string; group: string; label: string; result: TestResult | null; mine: boolean };

/** This step's networks and the ones before them, test by test. */
function scoreRows(cards: readonly Card[], others: readonly Subject[], resultOf: (card: Card) => TestResult | null, otherResult: (subject: Subject, key: string) => TestResult | null): Score[] {
  const rows: Score[] = [];
  const keys = [...new Set(cards.map((card) => card.key))];
  for (const key of keys) {
    const mine = cards.filter((card) => card.key === key);
    const group = mine[0].test.label;
    for (const subject of others) {
      const result = otherResult(subject, key);
      if (result && !mine.some((card) => card.subject.id === subject.id)) rows.push({ id: `${subject.id}#${key}`, group, label: subject.label, result, mine: false });
    }
    for (const card of mine) rows.push({ id: card.id, group, label: card.subject.label, result: resultOf(card), mine: true });
  }
  return rows;
}

/** What each network did in the same test, one under the other. */
export function Scores({ rows, chosen, choose }: { rows: readonly Score[]; chosen: string; choose: (id: string) => void }) {
  const groups = [...new Set(rows.map((row) => row.group))];
  return (
    <div className="flex flex-col gap-3 border-t-2 border-line pt-3.5" data-teach-scores>
      {groups.map((group) => (
        <div key={group}>
          <div className="mb-1 text-[0.8125rem] font-semibold text-ink-3">{group}</div>
          <ul className="flex flex-col">
            {rows
              .filter((row) => row.group === group)
              .map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    disabled={!row.mine || !row.result}
                    aria-pressed={row.id === chosen}
                    onClick={() => choose(row.id)}
                    className={cn(
                      "-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-sm px-2 py-1.5 text-left transition-[background-color,transform] duration-150 ease-out enabled:hover:bg-sunken enabled:active:scale-[0.99]",
                      row.mine && row.id === chosen && "bg-sunken",
                    )}
                  >
                    <span className={cn("min-w-0 flex-1 text-sm leading-snug", row.mine ? "font-bold text-ink" : "font-medium text-ink-2")}>{row.label}</span>
                    <ScoreBar result={row.result} />
                  </button>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function ScoreBar({ result }: { result: TestResult | null }) {
  if (!result) return <span className="shrink-0 text-sm font-medium text-ink-3">Not tested yet</span>;
  const total = result.outcomes.length;
  if (total === 1) return <span className={cn("shrink-0 text-sm font-bold", result.outcomes[0] === "round" ? "text-green" : "text-red")}>{runText(result.outcomes[0], result.times[0])}</span>;
  const round = gotRound(result);
  return (
    <>
      <span aria-hidden className="h-2 w-20 shrink-0 overflow-hidden rounded-full bg-red-soft sm:w-40">
        <span className="block h-full origin-left rounded-full bg-green" style={{ transform: `scaleX(${(round / total).toFixed(3)})` }} />
      </span>
      <span className="tabular w-[4.75rem] shrink-0 text-right text-sm font-bold text-ink">
        {round} of {total}
      </span>
    </>
  );
}
