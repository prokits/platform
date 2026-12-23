"use client";

import { Check, Copy, Crosshair } from "lucide-react";
import { useEffect, useId, useState, useSyncExternalStore } from "react";
import { useGate } from "@/components/lesson";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { type ReplaySpec, replayLink } from "@/lib/python";
import { useDelayed } from "./hooks";
import { CodeText } from "./inline";
import { EXPLAIN_MIN_WORDS, EXPLAIN_PROMPT, type Moment, type SavedExplanation, countWords, explanationCopy, explanationReady, momentText, readExplanation } from "./playback";
import { type SharedLab, useLabRun, useSharedLab } from "./registry";
import { useStored, writeStored } from "./replay-run";

export type ExplainMomentProps = {
  /** The id of the code lab whose runs and recorder it reads. The lab must be on the same page. */
  lab: string;
  /** The question. Defaults to the one every project ends with. */
  prompt?: string;
  /** Fewest words that count as an answer. Defaults to 15. */
  minWords?: number;
  /** One good answer, shown once the learner has saved their own. */
  example?: string;
  /** `"written"` holds the step until an answer with a moment and enough words is saved. Nothing is marked. */
  gate?: "written";
  /** The line on the lesson bar while the step is held. */
  hint?: string;
};

const STORE = "setpoint:explain:";
const LAB_WAIT_MS = 1500;

const nothing = () => () => {};

/**
 * The moment the lab's recorder is standing on, as text for a button: "2.35 s". Empty when there is no finished
 * run on screen to take a moment from. It changes on every playback frame, so it lives in a component of its own.
 */
function useLabMoment(lab: SharedLab | null, lastTakes: readonly unknown[] | undefined): string {
  const player = lab?.player;
  return useSyncExternalStore(
    player?.subscribe ?? nothing,
    () => (player && player.complete && player.recording?.layout && lastTakes?.includes(player.recording) ? player.t.toFixed(2) : ""),
    () => "",
  );
}

/**
 * The written question every project ends with, tied to a real moment of a real run: the learner scrubs the lab's
 * recorder to the moment, takes it, writes a few sentences and saves. The course does not mark the writing.
 *
 *   <ExplainMoment lab="draw-a-shape-project" gate="written" example="At 4.2 s the rover ..." />
 */
export function ExplainMoment({ lab: labId, prompt = EXPLAIN_PROMPT, minWords = EXPLAIN_MIN_WORDS, example, gate, hint }: ExplainMomentProps) {
  const lab = useSharedLab(labId);
  const run = useLabRun(labId);
  const missing = useDelayed(lab === null, LAB_WAIT_MS);
  const now = useLabMoment(lab, run?.takes);
  const field = useId();

  const key = STORE + labId;
  const stored = useStored(key);
  const [moment, setMoment] = useState<Moment | null>(null);
  const [text, setText] = useState("");
  /** What it takes to replay the run the moment came from. Made into an address when the answer is saved. */
  const [source, setSource] = useState<ReplaySpec | null>(null);
  const [saved, setSaved] = useState<SavedExplanation | null>(null);
  const [copied, setCopied] = useState(false);
  // What was saved on an earlier visit comes back once the page has woken up.
  const [restored, setRestored] = useState<string | null>(null);
  if (stored !== restored) {
    setRestored(stored);
    const kept = readExplanation(stored);
    if (kept) {
      setSaved(kept);
      setMoment(kept.moment);
      setText(kept.text);
    }
  }

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const words = countWords(text);
  const ready = explanationReady(moment, text, minWords);
  const dirty = saved === null || saved.text !== text || saved.moment.t !== moment?.t || saved.moment.label !== moment?.label || saved.moment.seed !== moment?.seed;
  const isSaved = saved !== null && !dirty;

  /** Take the moment the lab's recorder stands on, and the makings of a link to the run it belongs to. */
  const takeMoment = () => {
    const player = lab?.player;
    const last = lab?.lastRun();
    const index = player?.recording && last ? last.takes.indexOf(player.recording) : -1;
    if (!player || !last || index < 0) return;
    const world = last.worlds[index];
    // The time the button shows, to the hundredth: what the learner saw is what is kept.
    const t = Number(player.t.toFixed(2));
    const next: Moment = { t };
    if (world?.seed !== undefined) next.seed = world.seed;
    if (world?.label) next.label = world.label;
    setMoment(next);
    const spec = last.replays?.[index];
    setSource(spec ? { ...spec, t } : null);
  };

  const save = async () => {
    if (!moment || !ready) return;
    // A moment taken in this visit gets a fresh link to its run. One kept from an earlier visit keeps the link it had.
    const kept = saved && saved.moment.t === moment.t && saved.moment.label === moment.label && saved.moment.seed === moment.seed ? saved.link : undefined;
    const link = source ? ((await replayLink(window.location.href, source).catch(() => null)) ?? undefined) : kept;
    const next: SavedExplanation = { moment, text: text.trim(), ...(link ? { link } : {}) };
    writeStored(key, JSON.stringify(next));
    setSaved(next);
    setText(next.text);
  };

  const copy = async () => {
    if (!saved) return;
    try {
      await navigator.clipboard.writeText(explanationCopy(saved));
      setCopied(true);
    } catch {
      // The browser refused: the answer is still on the page to select and copy by hand.
    }
  };

  let guide: string;
  if (missing) guide = `There is no code lab called “${labId}” on this page.`;
  else if (now === "" && moment === null) guide = run ? "Wait for the run to finish, then scrub the recorder under the picture to the moment you mean." : "Run your program first. Then scrub the recorder under the picture to the moment you mean.";
  else if (moment === null) guide = "Scrub the recorder under the lab's picture to the moment you mean, then take it.";
  else guide = "To choose another moment, scrub the recorder and take it again.";

  return (
    <section className="not-prose rounded-xl border-2 border-line bg-surface" aria-label="Explain a moment" data-explain-moment={labId} data-explain-saved={isSaved ? "true" : "false"} data-explain-moment-t={moment ? moment.t.toFixed(2) : ""}>
      <div className="flex flex-col gap-3.5 px-4 py-4 sm:px-5">
        <label htmlFor={field} className="text-[1.0625rem] font-bold leading-snug text-pretty text-ink">
          <CodeText text={prompt} boxed />
        </label>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button variant={moment ? "secondary" : "primary"} size="sm" disabled={now === ""} onClick={takeMoment} data-explain-use>
            <Crosshair className="size-3.5" strokeWidth={2.5} />
            Use this moment
            {now !== "" && <span className="tabular font-semibold opacity-80">{now} s</span>}
          </Button>
          {moment && (
            <span className="tabular inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[0.8125rem] font-bold leading-5 text-accent" data-explain-chosen>
              Your moment: {momentText(moment)}
            </span>
          )}
          <span className={cn("min-w-[12rem] flex-1 text-[0.8125rem] font-medium leading-snug", missing ? "text-red" : "text-ink-3")} data-explain-guide>
            {guide}
          </span>
        </div>

        <textarea
          id={field}
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={4}
          placeholder="At that moment my robot…"
          className="block min-h-28 w-full resize-y rounded-md border-2 border-line-strong bg-bg px-3.5 py-3 text-[1.0625rem] leading-relaxed text-ink outline-none transition-colors duration-150 placeholder:text-ink-4 focus-visible:border-accent"
          data-explain-text
        />

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Button variant="primary" size="sm" disabled={!ready || isSaved} onClick={() => void save()} data-explain-save>
            {isSaved ? (
              <>
                <Check className="size-3.5" strokeWidth={3} /> Saved
              </>
            ) : saved ? (
              "Save changes"
            ) : (
              "Save"
            )}
          </Button>
          {saved && (
            <Button variant="secondary" size="sm" onClick={() => void copy()} data-explain-copy={copied ? "copied" : ""}>
              {copied ? <Check className="size-3.5" strokeWidth={3} /> : <Copy className="size-3.5" strokeWidth={2.5} />}
              {copied ? "Copied" : "Copy"}
            </Button>
          )}
          <span className="tabular text-[0.8125rem] font-medium leading-snug text-ink-3" role="status" data-explain-count>
            {isSaved
              ? saved.link
                ? "Saved in this browser. Copy takes your answer and a link that replays the run."
                : "Saved in this browser. Copy takes your answer."
              : words >= minWords
                ? moment
                  ? `${words} words`
                  : `${words} words. Take a moment to go with them.`
                : `${words} of at least ${minWords} words`}
          </span>
        </div>
      </div>

      {saved && example && (
        <div className="rise-enter border-t-2 border-line bg-sunken px-4 py-3.5 sm:px-5" data-explain-example>
          <div className="text-[0.8125rem] font-bold text-ink-2">One good answer</div>
          <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink">
            <CodeText text={example} boxed />
          </p>
        </div>
      )}
      {gate === "written" && <WrittenGate done={saved !== null} hint={hint} />}
    </section>
  );
}

/** Holds the lesson's Continue button until an answer has been saved. */
function WrittenGate({ done, hint }: { done: boolean; hint?: string }) {
  const gate = useGate({ hint: hint ?? "Pick a moment and save your explanation to continue." });
  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);
  return null;
}
