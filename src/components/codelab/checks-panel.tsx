"use client";

import { Check, Circle, CircleCheck, CircleX, Info, Pencil } from "lucide-react";
import { type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { type CheckSpec, type Scene, describeCheck } from "@/lib/python";
import { type LabController, useLab } from "./controller";
import { CodeText } from "./inline";
import { brokenLine, casesPassed } from "./verdict";

/**
 * One character per check: "p" passed, "f" failed, "-" not decided yet.
 * A check is decided when playback reaches the moment its outcome was settled (a goal reached, a wall hit),
 * and all of them are once the run has played to the end.
 */
function decided(lab: LabController, count: number): string {
  const recording = lab.recording;
  const outcome = lab.outcome ?? (recording?.done ? recording.outcome : null);
  let key = "";
  for (let i = 0; i < count; i++) {
    const result = outcome?.checks.find((check) => check.index === i);
    const shown = result && (lab.phase === "ended" || lab.t >= result.at - 1e-6);
    key += shown ? (result.pass ? "p" : "f") : "-";
  }
  return key;
}

/** "Room 4", "Room 4 and Room 7", "Room 2, Room 4 and Room 7"; past three, the first three "and 2 more". */
function list(names: string[]): string {
  const unique = [...new Set(names.filter((name) => name !== ""))];
  if (unique.length === 0) return "one of them";
  const shown = unique.length > 4 ? [...unique.slice(0, 3), `${unique.length - 3} more`] : unique;
  return shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`;
}

const RUN_WORDS = { first: "Run your code to see how it does.", again: "Change the code and run it again.", busy: "Checking as it runs." };

/**
 * The lab's checks and how the run did against them. With variants the rows are those of the case in the
 * picture, named by `caseLabel`, and the verdict counts cases.
 *
 * `toCode` is for a lab too narrow to show its code beside the picture: after a run that did not pass, the panel
 * offers the way back to the code as a button, in place of telling the learner to change it. Give it only while the
 * code is out of sight.
 */
export function ChecksPanel({
  lab,
  checks,
  scene,
  caseLabel = "",
  noun,
  practiceFor,
  toCode,
  readOnly = false,
  words = RUN_WORDS,
}: {
  lab: LabController;
  /** The checks of the case in the picture. Empty for a case that is played and not judged. */
  checks: CheckSpec[];
  scene: Scene;
  caseLabel?: string;
  /** A project run: what one of its worlds is called ("Track"), for the verdict. */
  noun?: string;
  /** The run on screen was practice in a lab that is passed by its project: what the project's button says. */
  practiceFor?: string;
  toCode?: { label: string; go: () => void };
  /** The code cannot be changed, or the lab is there to be watched: a miss is not followed by advice to change it. */
  readOnly?: boolean;
  /** What the lab asks for, where that is not running the code. */
  words?: { first: string; again: string; busy: string };
}) {
  const states = useLab(lab, (l) => decided(l, checks.length));
  const phase = useLab(lab, (l) => l.phase);
  const outcome = useLab(lab, (l) => l.outcome);
  const result = useLab(lab, (l) => l.result);
  const robot = useLab(lab, (l) => l.target === "hardware");
  const results = outcome?.checks ?? lab.recording?.outcome?.checks ?? [];
  // What the lab has to say about this run beyond its checks, once the run has played to its end.
  const notes = phase === "ended" ? (outcome?.notes ?? []) : [];
  // A case with no checks of its own in a lab that has some: it is there to watch.
  const unjudged = checks.length === 0;

  const ended = phase === "ended" && outcome !== null;
  const ran = ended && (outcome.status === "ok" || outcome.status === "time-limit") && !robot;
  const passedCount = [...states].filter((s) => s === "p").length;
  // The cases that count: one that is only played is not one of them.
  const counted = !robot && ended ? result?.variants?.filter((one) => !one.unjudged) : undefined;
  const cases = counted && counted.length > 0 ? counted : undefined;
  const total = cases?.length ?? 0;
  const good = cases?.filter((one) => one.passed).length ?? 0;
  const one = noun ? noun.toLowerCase() : "case";
  const many = `${one}s`;
  // One case: every check holds. Several: as many cases pass as the lab asks for.
  const held = cases ? (result?.passed ?? false) : ran && passedCount === checks.length && !unjudged;
  // Practice that goes well is not a pass: the lab is passed by its project.
  const passed = held && practiceFor === undefined;

  // The button stands in for the advice where the lab is one column wide; side by side, the code is already there.
  const offer = toCode !== undefined && ended && !passed && !robot ? toCode : null;
  const advice = readOnly ? null : <span className={cn(offer && "@max-3xl/lab:hidden")}> {words.again}</span>;
  let verdict: ReactNode = words.first;
  if (robot) verdict = "Checks run in the simulator only.";
  else if (phase === "starting" || phase === "live") verdict = words.busy;
  else if (ended && outcome.status === "stopped") verdict = "Not checked, because the run was stopped.";
  else if (cases && held && practiceFor !== undefined) verdict = `${total === 1 ? "Passed" : total === 2 ? "Both cases passed" : `All ${total} cases passed`}. This was practice: press ${practiceFor} to pass the lab.`;
  else if (ran && held && practiceFor !== undefined) verdict = `Every check passed. This was practice: press ${practiceFor} to pass the lab.`;
  else if (cases && result?.enough && result.broken?.length)
    // Enough cases passed, and the run failed all the same: say which case broke a check no case may fail.
    verdict = (
      <span data-lab-broken>
        {good} of {total} {total === 1 ? one : many} passed, which would be enough, but {list(result.broken.map((b) => b.world))} failed a check that no {one} may fail.{advice}
      </span>
    );
  else if (cases)
    verdict = (
      <>
        {good} of {total} {total === 1 ? one : many} passed.{result?.broken?.length ? ` ${brokenLine(result.broken, noun)}` : ""}
        {advice}
      </>
    );
  else if (ended && !ran) verdict = "Not checked, because the program did not finish.";
  else if (ran && !passed)
    verdict = (
      <>
        {passedCount} of {checks.length} passed.{advice}
      </>
    );
  const praise = cases
    ? casesPassed(good, total, noun)
    : checks.length === 1
      ? "Passed"
      : "All checks passed";

  return (
    <div className={cn("border-t-2 border-line px-4 py-3.5 transition-colors duration-200 @3xl/lab:px-5", passed ? "bg-green-soft" : "bg-surface")} data-lab-checks data-passed={passed ? "true" : "false"}>
      {/* One column wide, the row is as tall as the button it may hold, so the button moves nothing when it comes. */}
      <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1 @max-3xl/lab:min-h-9">
        <span className="text-sm font-bold text-ink">{checks.length === 1 ? "Check" : "Checks"}</span>
        {caseLabel !== "" && (
          // Which case the rows below are about: the one in the picture.
          <span className="max-w-full truncate rounded-full bg-sunken px-2.5 py-0.5 text-[0.8125rem] font-bold leading-5 text-ink-2" data-lab-case>
            {caseLabel}
          </span>
        )}
        {passed ? (
          <span key="passed" className="inline-flex animate-pop-in items-center motion-reduce:animate-none gap-1.5 rounded-full bg-green px-3 py-1 text-[0.8125rem] font-bold leading-5 text-bg" role="status">
            <Check className="size-3.5" strokeWidth={3} />
            {praise}
          </span>
        ) : (
          <span className="text-[0.8125rem] font-medium text-ink-3" role="status">
            {verdict}
          </span>
        )}
        {offer && (
          <Button variant="secondary" size="sm" className="ml-auto @3xl/lab:hidden" onClick={offer.go} data-lab-to-code>
            <Pencil className="size-3.5" strokeWidth={2.5} />
            {offer.label}
          </Button>
        )}
      </div>
      {unjudged && (
        <div className="mt-2 text-[0.8125rem] font-medium leading-snug text-ink-3" data-lab-unjudged>
          {caseLabel !== "" ? "This case is here to watch. It is not checked, and it is no part of passing the lab." : "Nothing is checked here."}
        </div>
      )}
      <div role="list" className={cn("mt-2 grid gap-x-8 gap-y-2.5", checks.length > 1 && "@3xl/lab:grid-cols-2", unjudged && "hidden")}>
        {checks.map((spec, i) => {
          const state = states[i];
          const result = results.find((check) => check.index === i);
          const { label, hint } = describeCheck(spec, scene);
          const message = state !== "-" && result ? result.message : null;
          return (
            <div key={i} role="listitem" className="flex min-w-0 gap-2.5" data-check={state === "p" ? "pass" : state === "f" ? "fail" : "pending"}>
              <span key={state} className={cn("mt-px shrink-0", state !== "-" && "animate-pop-in motion-reduce:animate-none")}>
                {state === "p" ? (
                  <CircleCheck className="size-[1.125rem] text-green" strokeWidth={2.5} aria-label="Passed" />
                ) : state === "f" ? (
                  <CircleX className="size-[1.125rem] text-red" strokeWidth={2.5} aria-label="Not passed" />
                ) : (
                  <Circle className="size-[1.125rem] text-ink-4" strokeWidth={2.5} aria-label="Not checked yet" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold leading-snug text-ink">
                  <CodeText text={label} boxed />
                  {spec.always && (cases !== undefined || caseLabel !== "") && (
                    // Not part of "enough of them": one case that fails this fails the run.
                    <span className="ml-2 whitespace-nowrap rounded-full bg-sunken px-2 py-0.5 text-2xs font-bold text-ink-3" data-check-always>
                      in every {one}
                    </span>
                  )}
                </div>
                {/* The hint and the message share one cell, so the row is as tall as the taller of the two
                    and swapping them moves nothing. Narrow labs keep room for two lines. */}
                <div className="mt-0.5 grid min-h-[2lh] text-[0.8125rem] leading-snug @lg/lab:min-h-[1lh]">
                  <div className={cn("col-start-1 row-start-1 text-ink-3", message !== null && "invisible")} aria-hidden={message !== null}>
                    <CodeText text={hint} />
                  </div>
                  {message !== null && (
                    <div className={cn("col-start-1 row-start-1", state === "f" ? "text-ink" : "text-ink-3")} data-check-message>
                      <CodeText text={message} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {notes.length > 0 && (
        // Not a check: something the lab noticed about how the run went, or how the program is written.
        <div className="fade-enter mt-3 flex flex-col gap-1.5 border-t border-line pt-3" data-lab-notes>
          {notes.map((note, i) => (
            <div key={i} className="flex min-w-0 gap-2.5 text-[0.8125rem] font-medium leading-snug text-ink" role="note" data-lab-note>
              <Info className="mt-px size-[1.125rem] shrink-0 text-accent" strokeWidth={2.5} aria-hidden />
              <div className="min-w-0 flex-1">
                <CodeText text={note} boxed />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
