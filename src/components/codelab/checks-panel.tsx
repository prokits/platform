"use client";

import { Check, Circle, CircleCheck, CircleX, Pencil } from "lucide-react";
import { type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { type CheckSpec, type Scene, describeCheck } from "@/lib/python";
import { type LabController, useLab } from "./controller";
import { CodeText } from "./inline";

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
  toCode,
  readOnly = false,
}: {
  lab: LabController;
  checks: CheckSpec[];
  scene: Scene;
  caseLabel?: string;
  toCode?: { label: string; go: () => void };
  /** The code cannot be changed, so a miss is not followed by advice to change it. */
  readOnly?: boolean;
}) {
  const states = useLab(lab, (l) => decided(l, checks.length));
  const phase = useLab(lab, (l) => l.phase);
  const outcome = useLab(lab, (l) => l.outcome);
  const result = useLab(lab, (l) => l.result);
  const robot = useLab(lab, (l) => l.target === "hardware");
  const results = outcome?.checks ?? lab.recording?.outcome?.checks ?? [];

  const ended = phase === "ended" && outcome !== null;
  const ran = ended && (outcome.status === "ok" || outcome.status === "time-limit") && !robot;
  const passedCount = [...states].filter((s) => s === "p").length;
  const cases = !robot && ended ? result?.variants : undefined;
  const total = cases?.length ?? 0;
  const good = cases?.filter((one) => one.passed).length ?? 0;
  // One case: every check holds. Several: as many cases pass as the lab asks for.
  const passed = cases ? (result?.passed ?? false) : ran && passedCount === checks.length;

  // The button stands in for the advice where the lab is one column wide; side by side, the code is already there.
  const offer = toCode !== undefined && ended && !passed && !robot ? toCode : null;
  const advice = readOnly ? null : <span className={cn(offer && "@max-3xl/lab:hidden")}> Change the code and run it again.</span>;
  let verdict: ReactNode = "Run your code to see how it does.";
  if (robot) verdict = "Checks run in the simulator only.";
  else if (phase === "starting" || phase === "live") verdict = "Checking as it runs.";
  else if (ended && outcome.status === "stopped") verdict = "Not checked, because the run was stopped.";
  else if (cases)
    verdict = (
      <>
        {good} of {total} {total === 1 ? "case" : "cases"} passed.{advice}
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
    ? good < total
      ? `Passed in ${good} of ${total} cases`
      : total === 1
        ? "Passed"
        : total === 2
          ? "Passed in both cases"
          : `Passed in all ${total} cases`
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
      <div role="list" className={cn("mt-2 grid gap-x-8 gap-y-2.5", checks.length > 1 && "@3xl/lab:grid-cols-2")}>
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
    </div>
  );
}
