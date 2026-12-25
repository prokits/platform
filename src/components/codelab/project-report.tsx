"use client";

/**
 * Under a code lab whose project runs in buildings: the report on its last run. The buildings stay the same from press
 * to press, so the rate before a change stands beside the rate after it, until the learner asks for new ones.
 */
import { Dices } from "lucide-react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import { type KeptReport, type RunNote, type Scene, reportOf, runNote } from "@/lib/python";
import type { LabProject } from "./code-lab";
import { type LabController, useLab } from "./controller";
import { CodeText } from "./inline";
import { CauseList, ReportHead, ReportTiles, reportWords } from "./report";

export function ProjectReport({
  ref,
  lab,
  project,
  count,
  kept,
  stale,
  scene,
  locked,
  onPlay,
  onNew,
}: {
  ref?: Ref<HTMLDivElement>;
  lab: LabController;
  project: LabProject;
  /** How many buildings it draws. */
  count: number;
  /** The draw and the report of the last run, as the browser keeps them. */
  kept: KeptReport | null;
  /** The program, or a function of its toolbox, has been changed since that run. */
  stale: boolean;
  scene: Scene;
  locked: boolean;
  onPlay: (index: number) => void;
  onNew: () => void;
}) {
  // One more building worked out draws the report again; a frame of playback does not.
  useLab(lab, (l) => `${l.runs} ${l.phase} ${l.shown} ${l.project?.counted ? l.progress.done : -1}`);
  const busy = lab.busy;
  const words = reportWords(scene, project.noun);
  // The buildings on screen are the last run's. A run from an earlier visit, made again, is already told by what was kept.
  const live = Boolean(lab.project?.counted) && !lab.again && lab.outcome?.status !== "stopped" && lab.outcome?.status !== "unavailable";
  const blank = Array.from({ length: count }, () => null);
  const notes: readonly (RunNote | null)[] = live ? lab.takes.map(runNote) : kept && kept.notes.length > 0 ? kept.notes : blank;
  const names = live ? lab.worlds.map((world) => world.label) : (kept?.labels ?? blank.map(() => ""));
  const running = live && busy;
  const known = kept && kept.labels.join() === names.join() ? kept.known : [];
  const report = reportOf(notes, known);
  // Until this run is over, the kept report is the one it will be compared with.
  const before = running ? (kept && kept.notes.length > 0 && known === kept.known ? kept.notes : undefined) : kept?.before;
  const chosen = lab.project?.counted ? lab.shown : -1;
  const need = project.require ?? count;
  const ran = report.done > 0;

  let line = `Each building has its shelf, its drop table and its walls somewhere else. ${need < count ? `${need} of the ${count}` : `All ${count}`} have to go well.`;
  if (ran && kept?.usedSolution && !running) line = `These ran the solution. Press ${project.label} for your own program, in the same ${count}.`;
  else if (ran && stale && !running) line = `Your program has changed since. Press ${project.label} to try it in the same ${count}.`;
  else if (ran) line = `${project.label} comes back to these ${count}, so a difference is your change.`;

  return (
    <div ref={ref} className="@container/report scroll-mb-32 scroll-mt-24 border-t-2 border-line px-4 py-4 @3xl/lab:px-5" data-lab-report={running ? "running" : ran ? "done" : "empty"}>
      <div className="grid gap-x-8 gap-y-4 @3xl/report:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0">
          <ReportHead report={report} words={words} need={need} notes={notes} before={before} beforeName={running ? "The last run" : "Before the change"} />
          <ReportTiles
            className="mt-3"
            names={names}
            notes={notes}
            report={report}
            badges={!running}
            now={running && lab.phase === "live" ? report.done : -1}
            loading={lab.again && busy ? lab.shown : -1}
            chosen={chosen}
            onPlay={onPlay}
          />
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="min-w-[14rem] flex-1 text-[0.8125rem] font-medium leading-snug text-ink-3" data-report-line>
              <CodeText text={line} />
            </p>
            {ran && (
              <Button size="sm" onClick={onNew} disabled={busy || locked} data-report-new>
                <Dices className="size-4" strokeWidth={2.25} />
                New {words.noun}s
              </Button>
            )}
          </div>
        </div>
        <div className="min-w-0">
          {running || !ran ? (
            <p className="text-[0.8125rem] font-medium leading-snug text-ink-3">The failures will be sorted here by what went wrong.</p>
          ) : report.groups.length === 0 && !before?.some((note) => !note.passed) ? (
            <p className="text-[0.8125rem] font-medium leading-snug text-ink-3">No failures to look into. Press a tile to watch its {words.noun}.</p>
          ) : (
            <CauseList report={report} before={before} known={known} words={words} names={names} chosen={chosen} onPlay={onPlay} />
          )}
        </div>
      </div>
    </div>
  );
}
