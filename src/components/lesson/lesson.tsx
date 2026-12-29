"use client";

import { Check, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Children,
  type ReactNode,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/cn";
import { Button, buttonClass } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { CodeText } from "@/components/codelab/inline";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { progress, useLessonProgress, useProgressReady } from "@/lib/progress/store";
import {
  EMPTY_STEP_UI,
  LessonInfoContext,
  type StepAction,
  type StepApi,
  StepApiContext,
  type StepFeedback,
  StepStatusContext,
  type StepUi,
} from "./context";
import { LessonComplete } from "./complete";

/** Only the Linux course's lessons load the machine. Its place on the page is held by CSS until it arrives. */
const MachineDock = dynamic(() => import("@/components/linux/machine/dock").then((m) => m.MachineDock), {
  loading: () => <aside data-dock className="machine-dock bg-panel" />,
});

type UiState = Record<number, StepUi>;

type UiEvent =
  | { type: "register"; step: number; id: string; hint?: string }
  | { type: "unregister"; step: number; id: string }
  | { type: "gate"; step: number; id: string; passed: boolean }
  | { type: "action"; step: number; id: string; action: StepAction | null }
  | { type: "feedback"; step: number; feedback: StepFeedback }
  | { type: "skip"; step: number };

function reduce(state: UiState, event: UiEvent): UiState {
  const ui = state[event.step] ?? EMPTY_STEP_UI;
  switch (event.type) {
    case "register": {
      if (ui.gates[event.id]) return state;
      return { ...state, [event.step]: { ...ui, gates: { ...ui.gates, [event.id]: { passed: false, hint: event.hint } } } };
    }
    case "unregister": {
      if (!ui.gates[event.id]) return state;
      const gates = { ...ui.gates };
      delete gates[event.id];
      return { ...state, [event.step]: { ...ui, gates } };
    }
    case "gate": {
      const gate = ui.gates[event.id];
      if (gate && gate.passed === event.passed) return state;
      return { ...state, [event.step]: { ...ui, gates: { ...ui.gates, [event.id]: { ...gate, passed: event.passed } } } };
    }
    case "action": {
      const actions = { ...ui.actions };
      if (event.action) actions[event.id] = event.action;
      else delete actions[event.id];
      return { ...state, [event.step]: { ...ui, actions } };
    }
    case "feedback":
      return { ...state, [event.step]: { ...ui, feedback: event.feedback } };
    case "skip": {
      const gates = Object.fromEntries(Object.entries(ui.gates).map(([id, g]) => [id, { ...g, passed: true }]));
      return { ...state, [event.step]: { ...ui, gates, actions: {}, feedback: null } };
    }
  }
}

/**
 * Whether Enter belongs to what has the focus. A control marked `data-enter-passthrough` leaves it to the lesson. So do those
 * inside a marked interactive, but only when they were just clicked: somebody who came with the keyboard wants to press them.
 */
function takesEnter(target: EventTarget | null, clicked: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const marked = target.closest("[data-enter-passthrough]");
  if (marked && (marked === target || (clicked instanceof Node && target.contains(clicked)))) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || tag === "A" || target.closest(".cm-editor") !== null;
}

/**
 * The root of every lesson file. Its children are <Step>s; they are revealed one at a time as the learner continues.
 * `labs` is for pages that are not lesson files (the lesson route works it out from the file): which step each code
 * lab is in, by lab id. `machine` puts the Linux lab machine beside the lesson.
 */
export function Lesson({ children, labs, machine = false }: { children: ReactNode; labs?: Record<string, number>; machine?: boolean }) {
  const info = useContext(LessonInfoContext);
  const steps = useMemo(() => Children.toArray(children).filter(isValidElement), [children]);
  const count = steps.length;
  const lessonId = info?.id ?? "preview";

  const stored = useLessonProgress(lessonId);
  const ready = useProgressReady();
  const [current, setCurrent] = useState(0);
  const [finished, setFinished] = useState(false);
  const [restored, setRestored] = useState(false);
  const [ui, dispatch] = useReducer(reduce, {});
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const justAdvanced = useRef(false);
  /** What was clicked, if no key has been pressed since. */
  const clicked = useRef<EventTarget | null>(null);
  const [revealed, setRevealed] = useState(-1);
  // Author preview: /learn/<chapter>/<lesson>?preview=all lays out every step at once, with no gating and no
  // progress saved. It exists so a whole lesson can be read and screenshotted in one pass.
  const [previewAll, setPreviewAll] = useState(false);
  // The step a link asked for, once that has been worked out.
  const [linked, setLinked] = useState<number | null>(null);

  // Once, as soon as the stored progress is readable (which is after hydration, so the address can be read as well):
  // pick up where the learner left off, honour ?preview=all, and follow a link to a code lab. A link a learner sent
  // themselves from a phone names a lab ("#lab=<id>&code=..."), and the lesson opens at the step that holds it, even
  // on a laptop that has never seen this lesson. The lab picks its code up when it mounts.
  if (ready && !restored) {
    setRestored(true);
    if (new URLSearchParams(window.location.search).get("preview") === "all") setPreviewAll(true);
    const last = Math.max(0, count - 1);
    const done = stored?.done ?? false;
    let step = stored ? (done ? last : Math.min(stored.step, last)) : 0;
    const lab = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("lab");
    const holder = lab && !done ? Math.min(labs?.[lab] ?? info?.labs?.[lab] ?? -1, last) : -1;
    if (holder >= 0) {
      step = Math.max(step, holder);
      setLinked(holder);
    }
    setCurrent(step);
    setFinished(done);
  }

  useEffect(() => {
    if (!restored || !info || previewAll) return;
    progress.reach(lessonId, current, count);
  }, [restored, info, lessonId, current, count, previewAll]);

  // Bring the step a link asked for into view.
  useEffect(() => {
    if (linked === null) return;
    stepRefs.current[linked]?.scrollIntoView({ behavior: "auto", block: "start" });
  }, [linked]);

  // Bring a newly revealed step into view.
  useEffect(() => {
    if (!justAdvanced.current) return;
    justAdvanced.current = false;
    const el = stepRefs.current[current];
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    el.focus({ preventScroll: true });
  }, [current]);

  const currentUi = ui[current] ?? EMPTY_STEP_UI;
  // A step can hold two questions. The bar's button checks the one that has an answer to check.
  const actions = Object.values(currentUi.actions);
  const action = actions.find((one) => !one.disabled) ?? actions[0] ?? null;
  const pendingGates = Object.values(currentUi.gates).filter((g) => !g.passed);
  const blocked = pendingGates.length > 0;
  const isLast = current === count - 1;

  const advance = useCallback(() => {
    if (finished) return;
    if (current >= count - 1) {
      setFinished(true);
      if (info) progress.complete(lessonId, count);
      justAdvanced.current = false;
      requestAnimationFrame(() => {
        document.getElementById("lesson-complete")?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "center",
        });
      });
      return;
    }
    justAdvanced.current = true;
    setRevealed(current + 1);
    setCurrent(current + 1);
  }, [finished, current, count, info, lessonId]);

  const primary = useCallback(() => {
    if (finished) return;
    if (action) {
      if (!action.disabled) action.run();
      return;
    }
    if (!blocked) advance();
  }, [finished, action, blocked, advance]);

  // Enter runs the primary action, unless the learner is typing or has focus on another control.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter") clicked.current = null;
      if (event.key !== "Enter" || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (previewAll || event.defaultPrevented || takesEnter(event.target, clicked.current)) return;
      event.preventDefault();
      primary();
    };
    const onPointer = (event: PointerEvent) => void (clicked.current = event.target);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [primary, previewAll]);

  const restart = () => {
    if (info) progress.resetLesson(lessonId);
    setFinished(false);
    setCurrent(0);
    // Beside a terminal the lesson scrolls in its own half (globals.css), elsewhere with the page.
    window.scrollTo({ top: 0 });
    document.body.scrollTo({ top: 0 });
  };

  const shown = finished || previewAll ? count : current + 1;

  return (
    <div className="flex min-h-full flex-1 flex-col" data-all-steps={previewAll || undefined}>
      {machine && <MachineDock />}
      <LessonTopBar count={count} reached={finished ? count : current} backHref={info?.backHref ?? "/#courses"} title={info?.title} />

      <main className="mx-auto w-full max-w-[720px] flex-1 px-5 pb-[calc(10rem+var(--dock-bottom,0px))] pt-10 sm:px-6 sm:pt-14">
        {info && (
          <header className="mb-12">
            <p className="text-[0.9375rem] font-bold text-accent">
              Chapter {info.chapterNumber}: {info.chapterTitle}
            </p>
            <h1 className="display mt-2 text-[2.5rem] text-balance sm:text-[3.25rem]">{info.title}</h1>
            <p className="mt-4 max-w-[60ch] text-lg text-ink-2 text-pretty">{info.summary}</p>
          </header>
        )}

        {steps.slice(0, shown).map((step, index) => (
          <StepFrame
            key={index}
            index={index}
            current={!finished && !previewAll && index === current}
            done={!previewAll && (finished || index < current)}
            ui={ui[index] ?? EMPTY_STEP_UI}
            dispatch={dispatch}
            animate={index === revealed}
            ref={(el) => {
              stepRefs.current[index] = el;
            }}
          >
            {step}
          </StepFrame>
        ))}

        {finished && !previewAll && info && <LessonComplete info={info} onRestart={restart} />}
      </main>

      {!finished && !previewAll && (
        <LessonBar
          action={action}
          blocked={blocked}
          hint={pendingGates.find((g) => g.hint)?.hint}
          feedback={currentUi.feedback}
          isLast={isLast}
          onPrimary={primary}
          onSkip={() => {
            dispatch({ type: "skip", step: current });
            advance();
          }}
        />
      )}
    </div>
  );
}

function StepFrame({
  index,
  current,
  done,
  ui,
  dispatch,
  animate,
  children,
  ref,
}: {
  index: number;
  current: boolean;
  done: boolean;
  ui: StepUi;
  dispatch: (event: UiEvent) => void;
  animate: boolean;
  children: ReactNode;
  ref: (el: HTMLElement | null) => void;
}) {
  const api = useMemo<StepApi>(
    () => ({
      index,
      registerGate: (id, hint) => dispatch({ type: "register", step: index, id, hint }),
      unregisterGate: (id) => dispatch({ type: "unregister", step: index, id }),
      setGate: (id, passed) => dispatch({ type: "gate", step: index, id, passed }),
      setAction: (id, action) => dispatch({ type: "action", step: index, id, action }),
      setFeedback: (feedback) => dispatch({ type: "feedback", step: index, feedback }),
    }),
    [index, dispatch],
  );
  const status = useMemo(() => ({ current, done, ui }), [current, done, ui]);

  return (
    <StepApiContext.Provider value={api}>
      <StepStatusContext.Provider value={status}>
        <section
          ref={ref}
          tabIndex={-1}
          data-step={index}
          className={cn("scroll-mt-24 outline-none", index > 0 && "mt-16 sm:mt-20", animate && "step-enter")}
        >
          {children}
        </section>
      </StepStatusContext.Provider>
    </StepApiContext.Provider>
  );
}

/** One screen of a lesson: a little prose, usually one interactive, often one question. */
export function Step({ children }: { children: ReactNode }) {
  return <div className="prose">{children}</div>;
}

function LessonTopBar({ count, reached, backHref, title }: { count: number; reached: number; backHref: string; title?: string }) {
  return (
    <header className="sticky top-0 z-30 bg-bg">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-3 px-3 sm:gap-5 sm:px-5">
        <Link
          href={backHref}
          aria-label="Close lesson and return to the course"
          title="Close lesson"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-md text-ink-2 transition-[background-color,color,transform] duration-150 ease-out hover:bg-sunken hover:text-ink active:scale-[0.94]"
        >
          <X className="size-[1.375rem]" strokeWidth={2.25} />
        </Link>
        <div
          className="flex h-3 min-w-0 flex-1 items-stretch gap-1"
          role="progressbar"
          aria-label={title ? `Progress through ${title}` : "Lesson progress"}
          aria-valuemin={0}
          aria-valuemax={count}
          aria-valuenow={Math.min(reached + 1, count)}
        >
          {Array.from({ length: count }, (_, i) => {
            const state = i < reached ? "done" : i === reached ? "current" : "todo";
            return (
              <span key={i} className="relative flex-1 overflow-hidden rounded-full bg-line">
                <span
                  className={cn(
                    "absolute inset-0 origin-left rounded-full bg-green transition-transform duration-300 ease-(--ease-out)",
                    state === "done" && "scale-x-100",
                    state === "current" && "scale-x-[0.4]",
                    state === "todo" && "scale-x-0",
                  )}
                />
              </span>
            );
          })}
        </div>
        <p className="tabular w-14 shrink-0 text-right text-sm font-bold text-ink-3">
          {Math.min(reached + 1, count)} of {count}
        </p>
        <ThemeToggle className="-ml-1 sm:-ml-2" />
      </div>
    </header>
  );
}

function LessonBar({
  action,
  blocked,
  hint,
  feedback,
  isLast,
  onPrimary,
  onSkip,
}: {
  action: StepAction | null;
  blocked: boolean;
  hint?: string;
  feedback: StepFeedback;
  isLast: boolean;
  onPrimary: () => void;
  onSkip: () => void;
}) {
  const label = action ? action.label : isLast ? "Finish lesson" : "Continue";
  const disabled = action ? action.disabled : blocked;
  const showSkip = !action && blocked;

  return (
    <div className="lesson-bar fixed right-[var(--dock-right,0px)] bottom-0 left-0 z-30 border-t-2 border-line bg-surface">
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 ease-out",
          feedback?.tone === "correct" && "bg-green-soft opacity-100",
          feedback?.tone === "wrong" && "bg-red-soft opacity-100",
        )}
      />
      {/* On a phone the message gets a row to itself above the buttons: beside them it had a column a few words wide. */}
      <div className="relative mx-auto flex min-h-[5.25rem] max-w-[720px] flex-wrap items-center gap-x-4 gap-y-2.5 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-nowrap sm:px-6">
        <div className={cn("min-w-0 basis-full sm:flex-1 sm:basis-0", !feedback && !disabled && "max-sm:hidden")} aria-live="polite">
          {feedback ? (
            <p key={feedback.tone} className={cn("rise-enter flex items-start gap-3 text-[1.0625rem] font-bold leading-snug", feedback.tone === "correct" ? "text-green" : "text-red")}>
              <span className={cn("-mt-px inline-flex size-7 shrink-0 items-center justify-center rounded-full text-bg", feedback.tone === "correct" ? "bg-green" : "bg-red")}>
                {feedback.tone === "correct" ? <Check className="size-4" strokeWidth={3.25} /> : <X className="size-4" strokeWidth={3.25} />}
              </span>
              <span className="min-w-0">{typeof feedback.text === "string" ? <CodeText text={feedback.text} inherit /> : feedback.text}</span>
            </p>
          ) : disabled ? (
            <p className="text-[0.9375rem] font-medium text-ink-3">{hint ?? "Finish the activity above to continue."}</p>
          ) : (
            <p className="hidden items-center gap-1.5 text-sm font-medium text-ink-3 sm:flex">
              Press <Kbd>Enter</Kbd> to {action ? action.label.toLowerCase() : "continue"}
            </p>
          )}
        </div>
        {showSkip && (
          <Button variant="ghost" onClick={onSkip}>
            Skip
          </Button>
        )}
        <Button variant="primary" size="lg" disabled={disabled} onClick={onPrimary} className="min-w-[9.5rem] max-sm:flex-1">
          {label}
        </Button>
      </div>
    </div>
  );
}

/** Link styled as the primary button, for use inside lesson content. */
export function LessonLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={buttonClass("primary", "md")}>
      {children}
    </Link>
  );
}
