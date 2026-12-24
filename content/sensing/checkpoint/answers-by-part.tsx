"use client";

import { Check, Minus, X } from "lucide-react";
import Link from "next/link";
import { useStored } from "@/components/codelab/replay-run";
import { cn } from "@/lib/cn";
import { lessons } from "@/lib/course";

/** One clip of the checkpoint: the `id` its `<ClipQuiz>` has in lesson.mdx, a few words for it, and the lesson it looks back at. */
type Clip = { n: number; id: string; about: string; lesson: string };

type Part = { name: string; chapter: string; clips: Clip[] };

/** The eight clips, grouped by the part of the robot that failed. The ids must match lesson.mdx. */
const PARTS: Part[] = [
  {
    name: "Motors",
    chapter: "Chapter 2",
    clips: [
      { n: 1, id: "checkpoint4-same-command", about: "short of the pad", lesson: "same-command" },
      { n: 4, id: "checkpoint4-pulses", about: "lurching", lesson: "pulses" },
      { n: 7, id: "checkpoint4-strong-or-fast", about: "nothing moves", lesson: "strong-or-fast" },
    ],
  },
  {
    name: "Driving",
    chapter: "Chapter 3",
    clips: [
      { n: 3, id: "checkpoint4-arcs", about: "the doorway", lesson: "arcs" },
      { n: 6, id: "checkpoint4-whose-left", about: "the pad on the left", lesson: "whose-left" },
      { n: 8, id: "checkpoint4-turning", about: "the corner", lesson: "turning" },
    ],
  },
  {
    name: "Sensing",
    chapter: "Chapter 4",
    clips: [
      { n: 2, id: "checkpoint4-blind-spots", about: "into the wall", lesson: "blind-spots" },
      { n: 5, id: "checkpoint4-smoothing", about: "a stop in an empty corridor", lesson: "smoothing" },
    ],
  },
];

const CLIPS = PARTS.flatMap((part) => part.clips);
/** Where a `<ClipQuiz id>` keeps its answer: `{ picked, correct }` under this prefix and its id. */
const STORE = "setpoint:clip:";
/** Every clip here has three options. */
const OPTIONS = 3;

type State = "named" | "missed" | "open";

/** What a clip's stored answer says. Anything that is not an answer ClipQuiz could have written counts as not answered. */
function stateOf(raw: string | null): State {
  if (!raw) return "open";
  try {
    const kept = JSON.parse(raw) as { picked?: unknown; correct?: unknown } | null;
    const picked = kept?.picked;
    if (typeof picked !== "number" || !Number.isInteger(picked) || picked < 0 || picked >= OPTIONS) return "open";
    return kept?.correct ? "named" : "missed";
  } catch {
    return "open";
  }
}

/**
 * The eight answers as they stand now. `useStored` is the hook ClipQuiz itself reads its answer through, and
 * ClipQuiz writes with `writeStored`, which tells every `useStored` on the page: so this is right the moment a
 * clip is answered, with no reload, and right again on a return visit.
 */
function useAnswers(): Record<string, State> {
  // Eight clips, eight hooks, always in this order.
  const raw = [
    useStored(STORE + CLIPS[0].id),
    useStored(STORE + CLIPS[1].id),
    useStored(STORE + CLIPS[2].id),
    useStored(STORE + CLIPS[3].id),
    useStored(STORE + CLIPS[4].id),
    useStored(STORE + CLIPS[5].id),
    useStored(STORE + CLIPS[6].id),
    useStored(STORE + CLIPS[7].id),
  ];
  return Object.fromEntries(CLIPS.map((clip, i) => [clip.id, stateOf(raw[i])]));
}

function lessonNamed(slug: string): { href: string; name: string } | null {
  const ref = lessons.find((one) => one.lesson.slug === slug);
  return ref ? { href: ref.href, name: `${ref.chapterNumber}.${ref.lessonNumber}, ${ref.lesson.title}` } : null;
}

const STATE_WORDS: Record<State, string> = { named: "You named the cause", missed: "You picked another cause", open: "Not answered yet" };

function StateChip({ state }: { state: State }) {
  return (
    <span
      aria-hidden
      className={cn(
        "mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2",
        state === "named" && "border-green bg-green text-bg",
        state === "missed" && "border-line-strong text-ink-3",
        state === "open" && "border-dashed border-line-strong text-ink-4",
      )}
    >
      {state === "named" ? <Check className="size-3.5" strokeWidth={3.25} /> : state === "missed" ? <X className="size-3.5" strokeWidth={2.75} /> : <Minus className="size-3.5" strokeWidth={2.75} />}
    </span>
  );
}

function headline(named: number, answered: number): string {
  if (answered === 0) return "No clips answered yet";
  return `You named ${named} of ${CLIPS.length} causes`;
}

function underline(named: number, answered: number): string {
  const open = CLIPS.length - answered;
  if (answered === 0) return "Answer the clips above and your answers show up here.";
  if (open === 1) return "1 clip is not answered yet. Its answer shows up here as soon as you give it.";
  if (open > 1) return `${open} clips are not answered yet. Their answers show up here as soon as you give them.`;
  if (named === CLIPS.length) return "That is every clip. The lessons are linked below if you want another look.";
  return "The lessons to look at again are linked below.";
}

/**
 * Step 10 of the checkpoint: the learner's eight answers, grouped by the part of the robot that failed, with a
 * link back to each clip's lesson. There is no pass mark, so nothing here is a score to beat: it shows where to look.
 */
export function AnswersByPart() {
  const answers = useAnswers();
  const states = CLIPS.map((clip) => answers[clip.id]);
  const named = states.filter((state) => state === "named").length;
  const answered = states.filter((state) => state !== "open").length;

  return (
    <section className="not-prose rounded-lg border-2 border-line bg-surface" aria-label="Your answers by part" data-answers-card data-answers-named={named} data-answers-answered={answered}>
      <div className="px-5 py-4 sm:px-6" role="status">
        <p className="tabular text-[1.1875rem] leading-snug font-bold text-ink">{headline(named, answered)}</p>
        <p className="mt-1 text-[0.9375rem] leading-snug text-ink-2">{underline(named, answered)}</p>
      </div>
      {PARTS.map((part) => {
        const got = part.clips.filter((clip) => answers[clip.id] === "named").length;
        return (
          <div key={part.name} className="border-t border-line px-5 py-4 sm:px-6" data-answers-part={part.name.toLowerCase()} data-answers-part-named={got}>
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="text-[1.0625rem] font-bold text-ink">
                {part.name} <span className="ml-1.5 text-[0.875rem] font-semibold text-ink-3">{part.chapter}</span>
              </h3>
              <p className="tabular shrink-0 text-[0.9375rem] font-bold text-ink">
                {got} of {part.clips.length} named
              </p>
            </div>
            <ul className="mt-3 flex flex-col gap-3">
              {part.clips.map((clip) => {
                const state = answers[clip.id];
                const lesson = lessonNamed(clip.lesson);
                return (
                  <li key={clip.id} className="flex items-start gap-3" data-answers-clip={clip.id} data-answers-state={state}>
                    <StateChip state={state} />
                    <div className="min-w-0 flex-1 text-[0.9375rem] leading-snug">
                      <p className="flex flex-col gap-y-0.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-2.5">
                        <span className={cn("font-semibold", state === "open" ? "text-ink-2" : "text-ink")}>
                          Clip {clip.n}: {clip.about}
                        </span>
                        <span className={cn("text-[0.875rem] font-semibold", state === "named" ? "text-green" : "text-ink-3")}>{STATE_WORDS[state]}</span>
                      </p>
                      {lesson && (
                        <p className="mt-1">
                          <Link
                            href={lesson.href}
                            className="rounded-xs font-medium text-ink-2 underline decoration-ink-4 decoration-[1.5px] underline-offset-[0.18em] transition-[text-decoration-color] duration-150 ease-out hover:decoration-ink"
                            data-answers-lesson={clip.lesson}
                          >
                            Revisit {lesson.name}
                          </Link>
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
