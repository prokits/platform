"use client";

import { Check, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { StateTone } from "@/components/robot/state-machine/model";
import { type StageStatus, useReducedMotion } from "@/components/stage";
import { Button, buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { lessonsOf } from "@/lib/course";
import { type ClipSpec, SceneError, clipToolbox, clipWorld } from "@/lib/python";
import { tidyCode } from "./program";
import { SPEEDS, type Speed } from "./controller";
import { useDelayed, useStable } from "./hooks";
import { CodeText } from "./inline";
import { type ClipOption, causeStretch, rightOption } from "./playback";
import { type Lane, type StateLook, type TimeFlag, lanesFor, usualLanes } from "./recorder";
import { DeckRow, RecorderDeck, SetupProblem, WorldNotes, usePlayer } from "./recorder-deck";
import { type RunJob, useComputedRun, useSeen, useStored, writeStored } from "./replay-run";

export type ClipQuizProps = {
  /**
   * A name for the clip, unique in the lesson. With one, the learner's answer is kept in the browser under
   * `setpoint:clip:<id>` (so a summary can count the answers, and a return visit shows the clip answered).
   */
  id?: string;
  /** The failing run: a scene of the rover's or of the arm's bench, the program, and what makes this run go wrong. It is simulated in the page, out of sight. */
  replay: ClipSpec;
  /** Recorder lanes under the clip. `["wheels", "range"]` unless told otherwise, and for the arm on its bench `["joints", "grip"]`. */
  lanes?: Lane[];
  /** The states in the order of the lab's `machine`, so that the state lane gives each the colour it has in the lab. */
  states?: string[];
  /** Colours for states that should have a particular one, as in the lab's `machine`: `{ "back up": "red" }`. */
  colours?: Record<string, StateTone>;
  /**
   * How fast the clip plays to begin with: 1, 2, 4 or 16. The learner can choose another under the clip. A clip of
   * more than 20 s offers the choice without being asked. The second showing, of the cause, is always at 1.
   */
  speed?: Speed;
  question: string;
  /** One per answer. Exactly one is `correct`. `feedback` is shown when the learner picks it; `lesson` is the slug of the lesson to revisit. */
  options: ClipOption[];
  /** Where it went wrong: the time, what to say about it, and the place to ring (the rover's own position, or the arm's hand, unless `x` and `y` say otherwise; `r` in metres). */
  cause: { t: number; label: string; x?: number; y?: number; r?: number };
  /** The name in the strip above the picture. The scene's own unless given. */
  title?: string;
};

/** A clip longer than this, s, has speeds to choose from. */
const LONG_CLIP = 20;
const STORE = "setpoint:clip:";

type Kept = { picked: number; correct: boolean };

function readKept(raw: string | null, count: number): Kept | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Kept> | null;
    return value && Number.isInteger(value.picked) && (value.picked as number) >= 0 && (value.picked as number) < count ? { picked: value.picked as number, correct: Boolean(value.correct) } : null;
  } catch {
    return null;
  }
}

/** Where a lesson named by its slug lives, and what to call it. Null for a slug the robotics course does not have (yet). */
function lessonNamed(slug: string | undefined): { href: string; name: string } | null {
  const ref = slug ? lessonsOf("robotics").find((one) => one.lesson.slug === slug) : undefined;
  return ref ? { href: ref.href, name: `${ref.chapterNumber}.${ref.lessonNumber}, ${ref.lesson.title}` } : null;
}

/**
 * "What went wrong?" A short replay of a run that fails, a question about it, and then the same replay with the
 * cause marked. It never holds the step: a checkpoint shows the learner what they know, it does not block them.
 *
 *   <ClipQuiz id="stops-short" replay={{ scene: "pad-strip", payload: true, duration: 3, code: "..." }}
 *     question="..." options={[...]} cause={{ t: 2, label: "..." }} />
 */
export function ClipQuiz(props: ClipQuizProps) {
  const replay = useStable(props.replay);
  const options = useStable(props.options);
  const made = useMemo<{ job: RunJob } | { problem: string }>(() => {
    try {
      if (!(replay.duration > 0)) return { problem: "A clip needs a `duration`: how many seconds of the run to keep." };
      return { job: { code: tidyCode(replay.code), world: clipWorld(replay), maxTime: replay.duration, toolbox: clipToolbox(replay) } };
    } catch (error) {
      if (error instanceof SceneError) return { problem: error.message };
      throw error;
    }
  }, [replay]);
  const right = rightOption(options);
  if ("problem" in made) return <SetupProblem what="This clip is set up wrong">{made.problem}</SetupProblem>;
  if (right < 0 || options.length < 2) return <SetupProblem what="This clip is set up wrong">A clip needs at least two options, and exactly one of them with correct: true.</SetupProblem>;
  return <Clip {...props} options={options} job={made.job} right={right} />;
}

function Clip({ id, job, lanes: asked, states: rawStates, colours: rawColours, speed, question, options, cause, title, right }: Omit<ClipQuizProps, "replay"> & { job: RunJob; right: number }) {
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const near = useSeen(root, { rootMargin: "500px" });
  const run = useComputedRun(job, near);
  const player = usePlayer(run.take, frame, { autoplay: true, speed });
  const reduced = useReducedMotion();
  const askedLanes = useStable(asked);
  const { scene } = job.world;
  const lanes = useMemo(() => lanesFor(scene.kind, askedLanes ?? usualLanes(scene)), [scene, askedLanes]);
  const ownStates = useStable(rawStates);
  const ownColours = useStable(rawColours);
  const states = useMemo<StateLook | undefined>(() => (ownStates || ownColours ? { states: ownStates ?? [], colours: ownColours } : undefined), [ownStates, ownColours]);
  const speeds = speed !== undefined || job.maxTime > LONG_CLIP ? SPEEDS : undefined;
  const slow = useDelayed(run.status === "running", 250);

  const key = id ? STORE + id : null;
  const stored = useStored(key);
  const [picked, setPicked] = useState<number | null>(null);
  const [answer, setAnswer] = useState<number | null>(null);
  // An answer from an earlier visit comes back once the page has woken up.
  const [restored, setRestored] = useState<string | null>(null);
  if (stored !== restored) {
    setRestored(stored);
    const kept = readKept(stored, options.length);
    if (kept) {
      setPicked(kept.picked);
      setAnswer(kept.picked);
    }
  }

  const answered = answer !== null;
  const correct = answer === right;

  /** The second showing: from a second before the cause, pausing on it. */
  const showCause = () => {
    // The second before the cause: at 16x nobody would see it.
    player.setSpeed(1);
    player.playTo(...causeStretch(cause.t, player.duration), reduced);
  };

  const check = () => {
    if (picked === null || answered) return;
    setAnswer(picked);
    if (key) writeStored(key, JSON.stringify({ picked, correct: picked === right } satisfies Kept));
    showCause();
  };
  // The button is the clip's own, not the lesson bar's: the bar keeps Continue, because a checkpoint never holds the step.

  const flags = useMemo<TimeFlag[]>(() => (answered ? [{ t: cause.t, tone: "red", ring: true }] : []), [answered, cause.t]);
  let stageStatus: StageStatus | null = null;
  if (run.status === "starting") stageStatus = { tone: "ink", text: "Starting Python" };
  else if (run.status === "running" && slow) stageStatus = { tone: "ink", text: "Getting the clip ready" };
  else if (run.status === "failed") stageStatus = { tone: "red", text: "Could not run" };

  const chosen = answered ? options[answer] : null;
  const revisit = lessonNamed(chosen?.lesson);

  return (
    <div ref={root} className="not-prose flex flex-col gap-5" data-clip-quiz={id ?? ""} data-clip-status={run.status} data-clip-answered={answered ? (correct ? "correct" : "wrong") : ""}>
      <RecorderDeck
        frame={frame}
        player={player}
        scene={scene}
        mode="full"
        lanes={lanes}
        states={states}
        title={title}
        status={stageStatus}
        flags={flags}
        speeds={speeds}
        over={answered ? <WorldNotes player={player} ring={cause} /> : undefined}
      >
        {run.status === "failed" && (
          <DeckRow className="text-sm font-semibold leading-snug text-red" data-clip-problem>
            {run.problem}
          </DeckRow>
        )}
        {answered && (
          <DeckRow className="rise-enter flex flex-wrap items-start gap-x-3 gap-y-2" data-clip-cause>
            <span className="tabular inline-flex shrink-0 items-center gap-1.5 rounded-full bg-red-soft px-2.5 py-0.5 text-[0.8125rem] font-bold leading-6 text-red">
              <span className="size-2 rounded-full ring-2 ring-red" aria-hidden />
              {cause.t.toFixed(2)} s
            </span>
            <p className="min-w-[12rem] flex-1 text-[0.9375rem] font-semibold leading-snug text-ink">
              <CodeText text={cause.label} boxed />
            </p>
            <Button variant="ghost" size="sm" onClick={showCause} className="-my-0.5" data-clip-again>
              <RotateCcw className="size-3.5" strokeWidth={2.5} />
              Show it again
            </Button>
          </DeckRow>
        )}
      </RecorderDeck>

      <div className="flex flex-col gap-3" role="radiogroup" aria-label={question}>
        <p className="mb-1 text-[1.1875rem] font-bold leading-snug text-pretty text-ink">
          <CodeText text={question} boxed />
        </p>
        {options.map((option, i) => {
          const selected = picked === i;
          const showRight = answered && i === right;
          const showWrong = answered && i === answer && i !== right;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={answered}
              data-enter-passthrough
              data-clip-option={i}
              onClick={() => setPicked(i)}
              className={cn(
                "pressable group flex w-full items-start gap-3.5 rounded-lg border-2 bg-surface px-4 py-3.5 text-left text-[1.0625rem] font-medium leading-relaxed text-ink",
                !answered && !selected && "border-line-strong [--edge:var(--line-strong)] hover:bg-sunken",
                !answered && selected && "border-accent bg-accent-soft [--edge:var(--accent)]",
                showRight && "border-green bg-green-soft !shadow-[0_3px_0_var(--green)]",
                showWrong && "border-line bg-transparent text-ink-3",
                answered && !showRight && !showWrong && "border-line text-ink-2",
                answered && "cursor-default",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "tabular mt-px inline-flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-[0.8125rem] font-bold transition-colors duration-150",
                  !answered && !selected && "border-line-strong text-ink-3",
                  !answered && selected && "border-accent bg-accent text-on-accent",
                  answered && !showRight && !showWrong && "border-line-strong text-ink-3",
                  showRight && "border-green bg-green text-bg",
                  showWrong && "border-line-strong text-ink-4",
                )}
              >
                {showRight ? <Check className="size-4" strokeWidth={3.25} /> : showWrong ? <X className="size-4" strokeWidth={2.75} /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <CodeText text={option.label} boxed />
              </span>
            </button>
          );
        })}
        {!answered && (
          <div className="mt-1">
            <Button variant="ink" disabled={picked === null} onClick={check} data-clip-check>
              Check answer
            </Button>
          </div>
        )}
        {chosen && (
          <div className={cn("rise-enter mt-1 flex flex-col items-start gap-3 rounded-lg px-5 py-4 text-[1.0625rem] leading-relaxed text-ink", correct ? "bg-green-soft" : "bg-sunken")} role="status" data-clip-feedback={correct ? "correct" : "wrong"}>
            <p>
              <span className={cn("font-bold", correct ? "text-green" : "text-ink")}>{correct ? "That is the cause. " : "Not quite. "}</span>
              <CodeText text={chosen.feedback} boxed />
            </p>
            {revisit && (
              <Link href={revisit.href} className={buttonClass("secondary", "sm")} data-clip-lesson={chosen.lesson}>
                Revisit {revisit.name}
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
