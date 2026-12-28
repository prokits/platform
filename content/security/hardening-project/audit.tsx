"use client";

import { Check, ChevronRight, CircleDashed, LoaderCircle, X } from "lucide-react";
import { type ReactNode, createContext, useContext, useId, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { useGate, useStepAction, useStepFeedback, useStepStatus } from "@/components/lesson/context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { CheckResult } from "@/lib/machine/checks";
import { machine, useMachine } from "@/lib/machine/machine";
import { AREAS, type AreaName } from "./areas";

type Results = Partial<Record<AreaName, CheckResult>>;
type AuditState = {
  results: Results;
  running: AreaName | null;
  waiting: boolean;
  audit: (names: AreaName[]) => void;
  opened: AreaName | null;
  setOpened: (name: AreaName | null) => void;
};

const AuditContext = createContext<AuditState | null>(null);
const NAMES = AREAS.map((area) => area.name);
const NO_ANSWER: CheckResult = { ok: false, stages: [], notes: [], error: "The machine did not answer. Check that it is still running, and then start the audit again." };

const openPoints = (result: CheckResult) => result.stages.filter((stage) => !stage.ok).length;
const points = (n: number) => `${n} open ${n === 1 ? "point" : "points"}`;

const foundIn = (open: number) => `The auditor found open points in ${open === NAMES.length ? "all five areas" : `${open} of 5 areas`}.`;

/** Where the audit stands, in a sentence. An area without an answer counts as not checked. */
function standing(results: Results, passed: boolean): string {
  const checked = Object.values(results).filter((result) => !result.error);
  const open = checked.filter((result) => !result.ok).length;
  if (checked.length === 0) return "The auditor has not checked anything yet.";
  if (checked.length < NAMES.length) {
    const found = open === 0 ? "It found nothing open." : `It found open points in ${open} of them.`;
    return checked.length === 1 ? `The auditor has checked 1 of 5 areas. ${open === 0 ? found : "It found open points there."}` : `The auditor has checked ${checked.length} of 5 areas. ${found}`;
  }
  if (open > 0) return foundIn(open);
  return passed ? "The auditor found nothing open." : "Nothing is open now. Start the audit of all five areas to finish the project.";
}

/**
 * The auditor's report. Each area can be checked on its own, as often as the learner likes. The step is finished when one
 * audit of all five areas finds nothing, so a firewall that cuts off the station does not count.
 */
export function Audit({ children }: { children: ReactNode }) {
  const { phase, busy, run } = useMachine();
  const [seen, setSeen] = useState<{ run: number; results: Results }>({ run: -1, results: {} });
  const [running, setRunning] = useState<AreaName | null>(null);
  const [whole, setWhole] = useState(false);
  const [passed, setPassed] = useState(false);
  const [opened, setOpened] = useState<AreaName | null>(null);
  const [said, setSaid] = useState("");
  const status = useStepStatus();
  const setFeedback = useStepFeedback();
  const gate = useGate({ hint: "Close the open points on gull, and then start the audit of all five areas." });

  // After a reset gull is a new one, and what the auditor said about the old one no longer holds.
  const results = seen.run === run ? seen.results : {};
  const waiting = running !== null || busy || phase === "loading";

  async function audit(names: AreaName[]) {
    if (waiting) return;
    const all = names.length === NAMES.length;
    setWhole(all);
    setFeedback(null);
    setSaid("");
    const open: AreaName[] = [];
    for (const name of names) {
      setRunning(name);
      const result = await machine.check(name).catch(() => NO_ANSWER);
      if (!result.ok) open.push(name);
      const now = machine.get().run;
      setSeen((old) => ({ run: now, results: { ...(old.run === now ? old.results : {}), [name]: result } }));
    }
    setRunning(null);
    setWhole(false);
    if (open.length > 0 && !open.includes(opened!)) setOpened(open[0]);
    if (!all) {
      setSaid(open.length ? "The auditor found open points in this area." : "The auditor found nothing open in this area.");
      return;
    }
    const text = open.length ? foundIn(open.length) : "The auditor checked all five areas and found nothing open.";
    setSaid(text);
    setFeedback({ tone: open.length ? "wrong" : "correct", text });
    if (open.length > 0) return;
    setPassed(true);
    gate.pass();
  }

  const looked = Object.keys(results).length > 0;
  const label = whole && running ? `Checking area ${NAMES.indexOf(running) + 1} of 5` : looked ? "Start the audit again" : "Start the audit";
  const onBar = status?.current ?? false;
  useStepAction(onBar && !passed ? { label, disabled: waiting, onRun: () => void audit(NAMES) } : null);

  return (
    <AuditContext value={{ results, running, waiting, audit: (names) => void audit(names), opened, setOpened }}>
      <section data-enter-passthrough aria-label="Audit report" className={cn("not-prose rounded-xl border-2 bg-surface transition-colors duration-200", passed ? "border-green" : "border-line-strong")}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5">
          <div className="min-w-0 flex-1 basis-56">
            <p className={cn("text-sm font-bold", passed ? "text-green" : "text-accent-ink")}>{passed ? "Project done" : "Audit report"}</p>
            <p className="mt-0.5 leading-snug text-pretty">
              {running
                ? `The auditor is checking ${AREAS.find((area) => area.name === running)!.short}.`
                : standing(results, passed)}
            </p>
          </div>
          {(!onBar || passed) && (
            <Button variant="ink" size="sm" disabled={waiting} onClick={() => void audit(NAMES)}>
              {label}
            </Button>
          )}
        </div>
        <p className="sr-only" aria-live="polite">
          {said}
        </p>
        <div className="divide-y-2 divide-line border-t-2 border-line">{children}</div>
        {passed && <Before />}
      </section>
    </AuditContext>
  );
}

/** One area: its checklist and hints from the lesson, a button to check this area alone, and what the auditor found. */
export function Area({ name, title, children }: { name: AreaName; title: string; children: ReactNode }) {
  const state = useContext(AuditContext);
  const id = useId();
  if (!state) throw new Error("<Area> belongs in <Audit>");
  const { results, running, waiting, audit, opened, setOpened } = state;
  const result = results[name];
  const open = opened === name;
  const checking = running === name;
  const found = checking ? "Checking" : !result ? "Not checked yet" : result.ok ? "Nothing open" : result.error ? "No result" : points(openPoints(result));

  // A remark that holds for all of gull comes with every area. Once is enough.
  const earlier = new Set(NAMES.slice(0, NAMES.indexOf(name)).flatMap((other) => results[other]?.notes ?? []));
  const notes = result?.notes.filter((note) => !earlier.has(note)) ?? [];

  return (
    <div>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpened(open ? null : name)} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-sunken sm:px-5">
          <Sign state={checking ? "running" : !result || result.error ? "unknown" : result.ok ? "ok" : "open"} />
          <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4">
            <span className="font-semibold text-pretty">{title}</span>
            <span className={cn("text-sm", result && !result.error && !checking ? (result.ok ? "font-semibold text-green" : "font-semibold text-red") : "text-ink-2")}>{found}</span>
          </span>
          <ChevronRight aria-hidden strokeWidth={2.5} className={cn("size-4 shrink-0 text-ink-3 transition-transform duration-200 ease-(--ease-out) motion-reduce:transition-none", open && "rotate-90")} />
        </button>
      </h3>
      <div id={id} hidden={!open} className="px-4 pb-5 sm:px-5">
        <div className="flex flex-col gap-4 leading-relaxed text-pretty [&_:is(p,li)_code]:rounded-[0.35em] [&_:is(p,li)_code]:bg-sunken [&_:is(p,li)_code]:px-[0.35em] [&_:is(p,li)_code]:py-[0.1em] [&_:is(p,li)_code]:font-mono [&_:is(p,li)_code]:text-[0.9em] [&_a]:font-semibold [&_a]:text-accent-ink [&_a]:underline [&_a]:underline-offset-2 [&>ul]:flex [&>ul]:list-disc [&>ul]:flex-col [&>ul]:gap-1.5 [&>ul]:pl-5">
          {children}
          {/* While the auditor works, the button keeps the focus, so that somebody without a mouse stays where they were. */}
          <Button size="sm" className="self-start aria-disabled:text-ink-4" disabled={waiting && !running} aria-disabled={running !== null} onClick={() => audit([name])}>
            {checking ? "Checking" : result ? "Check this area again" : "Check this area"}
          </Button>
        </div>
        {result && !checking && <Stages result={result} notes={notes} />}
      </div>
    </div>
  );
}

function Sign({ state }: { state: "unknown" | "running" | "ok" | "open" }) {
  if (state === "running") return <LoaderCircle aria-hidden className="size-6 shrink-0 animate-spin text-ink-2 motion-reduce:animate-none" />;
  if (state === "unknown") return <CircleDashed aria-hidden className="size-6 shrink-0 text-ink-4" />;
  const Icon = state === "ok" ? Check : X;
  return (
    <span aria-hidden className={cn("inline-flex size-6 shrink-0 items-center justify-center rounded-full text-bg", state === "ok" ? "bg-green" : "bg-red")}>
      <Icon className="size-3.5" strokeWidth={3.5} />
    </span>
  );
}

function Stages({ result, notes }: { result: CheckResult; notes: string[] }) {
  return (
    <ol className="mt-5 flex flex-col gap-3 border-t-2 border-line pt-4">
      {result.stages.map((stage) => (
        <li key={stage.title} className="flex gap-3">
          <Sign state={stage.ok ? "ok" : "open"} />
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="font-semibold">
              <span className="sr-only">{stage.ok ? "Passed: " : "Open point: "}</span>
              <CodeText text={stage.title} />
            </p>
            {stage.message && (
              <p className="mt-0.5 text-ink-2">
                <CodeText text={stage.message} />
              </p>
            )}
          </div>
        </li>
      ))}
      {result.error && <li className="text-ink-2">{result.error}</li>}
      {notes.map((note) => (
        <li key={note} className="rounded-lg bg-sunken px-4 py-3 text-ink-2">
          <CodeText text={note} />
        </li>
      ))}
    </ol>
  );
}

/** When everything is closed: what was open at the beginning. */
function Before() {
  return (
    <div className="border-t-2 border-line px-4 py-5 sm:px-5">
      <p className="font-semibold">What was open when you started, and is closed now</p>
      <ul className="mt-3 flex flex-col gap-2">
        {AREAS.flatMap((area) =>
          area.start.map((line) => (
            <li key={line} className="flex gap-3 leading-relaxed">
              <Check aria-hidden strokeWidth={3} className="mt-1.5 size-4 shrink-0 text-green" />
              <span className="min-w-0">
                <CodeText text={line} />
              </span>
            </li>
          )),
        )}
      </ul>
    </div>
  );
}
