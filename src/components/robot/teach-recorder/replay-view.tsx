"use client";

import { Check, Link2, Pause, Play, RotateCcw } from "lucide-react";
import { type ReactNode, useEffect, useId, useMemo, useState } from "react";
import { countWords } from "@/components/codelab/playback";
import { Stage, type StageStatus, useFrame, useRedraw } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import type { CorridorName } from "@/lib/learn/corridors";
import { driveLink } from "@/lib/learn/drive-link";
import { type Job, gather, networkReady, refsFor, sendOff, strayedAt, tellingRun } from "@/lib/learn/jobs";
import { type FailureNote, type Notebook, type Version, EMPTY_NOTEBOOK, nearness } from "@/lib/learn/notebook";
import { NOTE_WORDS } from "@/lib/learn/report";
import { type TestStart, runNetwork } from "@/lib/learn/session";
import { type TeachTest, type TestResult, gotRound, runChip, startsOf, tenths, testKey } from "@/lib/learn/tests";
import { SIM_VERSION } from "@/lib/python/replay";
import { Buttons, Message } from "./bits";
import { Lanes } from "./lanes";
import { ASPECT, Bump, CorridorPicture, FloorLine, RoverAt } from "./picture";
import { Playback, lineOf } from "./playback";
import { useWorker } from "./store";
import { Tiles } from "./tiles";

const SPEEDS = [0.5, 1, 4] as const;
const SPEED_NAMES: Record<(typeof SPEEDS)[number], string> = { 0.5: "Half speed", 1: "Real speed", 4: "4 times" };

/** A network's test, and the driving it learned from. */
type Source = {
  /** The laps it was worked out for: other laps need another. */
  key: string;
  version: Version;
  result: TestResult;
  starts: TestStart[];
  /** The teacher kept at least this far from the walls, 19 times in 20, m. */
  low: number;
  whose: string;
  /** The run to look at, when the lesson chooses it. */
  index: number | null;
  /** The learner's own network failed nowhere, so this is the sample driver's. */
  swapped: boolean;
};

export type ReplayViewProps = {
  scene: CorridorName;
  test: TeachTest;
  book: Notebook;
  /** "failure" picks a run that shows how a small mistake grows; a number picks that run, counted from 1; "choose" lets the learner pick among the failed ones. */
  run: "failure" | "choose" | number;
  speed: number;
  /** Ask what went wrong, and keep the answer for the report. */
  write: boolean;
  prompt?: string;
  onScreen: boolean;
  onSource: (made: Version, key: string, result: TestResult) => void;
  onNote: (note: FailureNote) => void;
  onWatched: () => void;
  title?: ReactNode;
  caption?: ReactNode;
};

function* find(scene: CorridorName, test: TeachTest, book: Notebook, run: ReplayViewProps["run"], key: string): Job<Source> {
  const starts = startsOf(scene, test);
  for (const from of [book, EMPTY_NOTEBOOK]) {
    const swapped = from !== book;
    const version = yield* networkReady(from, scene, "laps");
    const takes = yield* gather(from, scene, "laps");
    const result = version.results[testKey(test)] ?? (yield* sendOff(version.knobs, starts));
    const { low } = nearness(takes);
    const whose = takes.some((take) => take.by === "hand") ? "your driving" : "the sample driving";
    const found = { key, version, result, starts, low, whose, swapped };
    if (run === "choose") return { ...found, index: null };
    if (typeof run === "number") return { ...found, index: Math.min(starts.length, Math.max(1, run)) - 1 };
    const index = yield* tellingRun(version.knobs, starts, result, low);
    if (index !== null || swapped) return { ...found, index };
  }
  throw new Error("unreachable");
}

/** One run of the first network, slowed down, against the driving it learned from. */
export function ReplayView({ scene, test, book, run, speed: firstSpeed, write, prompt, onScreen, onSource, onNote, onWatched, title, caption }: ReplayViewProps) {
  const redraw = useRedraw();
  const worker = useWorker(onScreen);
  const [source, setSource] = useState<Source | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [speed, setSpeed] = useState(firstSpeed);
  const key = refsFor(book, "laps")
    .map((ref) => ref.stamp)
    .join("|");
  const ready = source?.key === key ? source : null;

  useFrame(() => {
    worker.start(find(scene, test, book, run, key), (found) => {
      setSource(found);
      setPicked(null);
      if (!found.swapped) onSource(found.version, testKey(test), found.result);
    });
  }, !ready && !worker.busy && onScreen);

  const note = book.note && ready && book.note.test === testKey(test) ? book.note : null;
  const failed = ready ? ready.result.outcomes.map((_, i) => i).filter((i) => ready.result.outcomes[i] !== "round") : [];
  const index = ready ? (ready.index ?? picked ?? note?.run ?? null) : null;
  const playback = useMemo(() => (ready && index !== null ? new Playback(runNetwork(ready.version.knobs, ready.starts[index], true)) : null), [ready, index]);
  const line = useMemo(() => (playback ? lineOf(playback.run) : []), [playback]);

  useFrame((dt) => {
    if (!playback) return;
    playback.forward(dt * speed);
    if (playback.ended) onWatched();
    redraw();
  }, (playback?.playing ?? false) && onScreen);

  const toggle = () => {
    if (!playback) return;
    if (playback.playing) playback.pause();
    else playback.play();
    redraw();
  };
  const choose = (i: number) => {
    if (!ready) return;
    setPicked(i);
    redraw();
  };
  const seek = (t: number) => {
    playback?.pause();
    playback?.seek(t);
    if (playback?.ended) onWatched();
    redraw();
  };

  const start = ready && index !== null ? ready.starts[index] : startsOf(scene, test)[0];
  const outcome = playback?.run.outcome;
  const touched = playback !== null && playback.ended && outcome === "touched";
  const status: StageStatus | null = !ready
    ? { tone: "accent", text: "Finding the run" }
    : playback
      ? playback.ended
        ? { tone: outcome === "round" ? "green" : "red", text: runChip(outcome!, playback.length) }
        : { tone: "accent", text: `${playback.t.toFixed(2)} s` }
      : null;
  const strayed = playback && ready ? strayedAt(playback.run.frames, ready.low) : null;

  return (
    <div data-teach="replay" data-teach-state={!ready ? "finding" : playback ? (playback.playing ? "playing" : playback.ended ? "watched" : "waiting") : "choosing"}>
      <Stage
        title={title ?? (index === null || run === "failure" ? "A failed run" : `Start ${index + 1}`)}
        status={status}
        aspect={ASPECT.wide}
        aspectMobile={ASPECT.phone}
        caption={caption}
        controlColumns={1}
        readouts={playback && ready ? <Lanes playback={playback} low={ready.low} whose={ready.whose} turn={write} seek={seek} /> : undefined}
        controls={
          <>
            {playback && ready && (
              <>
                <Buttons>
                  <Button variant={playback.seen ? "secondary" : "primary"} onClick={toggle} data-teach-play>
                    {playback.playing ? <Pause aria-hidden className="size-4" strokeWidth={2.5} /> : playback.ended ? <RotateCcw aria-hidden className="size-4" strokeWidth={2.5} /> : <Play aria-hidden className="size-4 fill-current" strokeWidth={2.5} />}
                    {playback.playing ? "Pause" : playback.ended ? "Watch again" : "Play the run"}
                  </Button>
                  <Segmented size="sm" aria-label="Playback speed" value={String(speed)} onChange={(value) => setSpeed(Number(value))} options={SPEEDS.filter((one) => one < 4 || run === "choose").map((one) => ({ value: String(one), label: SPEED_NAMES[one] }))} />
                  {write && <CopyRun scene={scene} from={start} version={ready.version} />}
                </Buttons>
                {(playback.seen || !playback.playing) && (
                  <Message>
                    {test.way === "both" && `It ${playback.seen ? "was going" : "goes"} ${start.corridor.name.endsWith("clockwise") ? "clockwise" : "anticlockwise"}. `}
                    {ready.swapped && "Your network got round from every start, so this is a run of the sample driver's network. "}
                    {playback.seen && (strayed === null ? "" : strayed === 0 ? `It started nearer a wall than ${ready.whose} almost ever was. ` : `From ${tenths(strayed)} s on it was nearer a wall than ${ready.whose} almost ever was. `)}
                    {playback.seen && outcome === "touched" && `It touched at ${tenths(playback.length)} s.`}
                    {!playback.seen && !ready.swapped && "Watch the line leave the grey band."}
                  </Message>
                )}
              </>
            )}
            {ready && run === "choose" && failed.length === 0 && <Message>Your first network got round from all {ready.starts.length}. There is no failed run to look into.</Message>}
            {ready && run === "choose" && failed.length > 0 && (
              <div className="flex flex-col gap-3">
                <Message live={false}>
                  {index === null ? (
                    <>
                      <b className="tabular font-bold text-ink">
                        {ready.starts.length - gotRound(ready.result)} of {ready.starts.length}
                      </b>{" "}
                      did not get round. Press one to see what happened.
                    </>
                  ) : (
                    "The runs that did not get round:"
                  )}
                </Message>
                <Tiles starts={ready.starts} outcomes={ready.result.outcomes} times={ready.result.times} chosen={index} choose={choose} failedOnly />
              </div>
            )}
            {ready && write && index !== null && <Note key={index} note={note?.run === index ? note : null} prompt={prompt} save={(text) => onNote({ version: ready.version.id, test: testKey(test), run: index, text })} />}
          </>
        }
      >
        <CorridorPicture corridor={start.corridor} world={playback?.run.world} label={`${start.corridor.title} seen from above, a run of the network ${playback ? `at ${playback.t.toFixed(1)} s` : "waiting to be chosen"}.`}>
          {playback && <FloorLine points={line} count={playback.index + 1} tone="accent" />}
          {(playback || run !== "choose") && <RoverAt pose={playback ? playback.pose : start.start} touching={touched} />}
          {touched && playback && <Bump at={playback.pose} world={playback.run.world} />}
        </CorridorPicture>
      </Stage>
    </div>
  );
}

/** "What went wrong in this run?", in the learner's words. */
function Note({ note, prompt, save }: { note: FailureNote | null; prompt?: string; save: (text: string) => void }) {
  const field = useId();
  const [text, setText] = useState(note?.text ?? "");
  const words = countWords(text);
  const saved = note !== null && note.text === text.trim();
  return (
    <div className="flex flex-col gap-3 border-t-2 border-line pt-4" data-teach-note={saved ? "saved" : "open"}>
      <label htmlFor={field} className="text-[1.0625rem] font-bold leading-snug text-ink">
        {prompt ?? "What went wrong in this run?"}
      </label>
      <textarea
        id={field}
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={3}
        placeholder="It was going…"
        data-teach-note-text
        className="block min-h-24 w-full resize-y rounded-md border-2 border-line-strong bg-bg px-3.5 py-3 text-[1.0625rem] leading-relaxed text-ink outline-none transition-colors duration-150 placeholder:text-ink-4 focus-visible:border-accent"
      />
      <Buttons>
        <Button variant="primary" size="sm" disabled={saved || words < NOTE_WORDS} onClick={() => save(text.trim())} data-teach-note-save>
          {saved && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
          {saved ? "Saved" : "Save it for the report"}
        </Button>
        <span className="tabular text-[0.8125rem] font-medium text-ink-3" role="status">
          {saved ? "Kept in this browser with the run." : words < NOTE_WORDS ? `${words} of at least ${NOTE_WORDS} words` : `${words} words`}
        </span>
      </Buttons>
    </div>
  );
}

/** Copy an address that replays one run of a network. */
export function CopyRun({ scene, from, version }: { scene: CorridorName; from: TestStart; version: Version }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(runLink(scene, from, version));
      setCopied(true);
    } catch {
      // The browser refused. The report carries the same link as text.
    }
  };
  return (
    <Button size="sm" variant="ghost" onClick={() => void copy()} data-teach-copy-run>
      {copied ? <Check aria-hidden className="size-4" strokeWidth={2.75} /> : <Link2 aria-hidden className="size-4" strokeWidth={2.25} />}
      {copied ? "Copied" : "Copy a link to this run"}
    </Button>
  );
}

export const runLink = (scene: CorridorName, from: TestStart, version: Version): string =>
  driveLink(window.location.href, { sim: SIM_VERSION, scene, way: from.corridor.name.endsWith("clockwise") ? "clockwise" : "anticlockwise", knobs: version.knobs, start: from.start, seed: from.seed, world: from.world });
