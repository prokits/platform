"use client";

import { Check, Copy, Send } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { countWords } from "@/components/codelab/playback";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { CorridorName } from "@/lib/learn/corridors";
import { networkOf } from "@/lib/learn/jobs";
import { type Notebook, type Version, exampleCount, learnedFrom, takesOf } from "@/lib/learn/notebook";
import type { TeachProject } from "@/lib/learn/project";
import { bestOf, judge, tested } from "@/lib/learn/report";
import { gotRound, runText, startsOf, testKey } from "@/lib/learn/tests";
import { Buttons, Message, plural } from "./bits";
import { CopyRun, runLink } from "./replay-view";
import { ScoreBar } from "./test-view";

export type ReportViewProps = {
  scene: CorridorName;
  book: Notebook;
  project: TeachProject;
  /** The report passes and is handed in. */
  onReport: (version: Version) => void;
  caption?: ReactNode;
};

/** The project's report: the count before, the count after, what was added between them, and one failed run in the learner's words. */
export function ReportView({ scene, book, project, onReport, caption }: ReportViewProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const key = testKey(project.test);
  const total = project.test.starts ?? 1;

  const first = networkOf(book, "laps");
  const versions = tested(book, first, key);
  const before = first?.results[key] ?? null;
  const later = versions.filter((version) => version !== first);
  const reported = versions.find((version) => version.id === (picked ?? book.report?.version)) ?? bestOf(later, key) ?? first;
  const same = !reported || reported === first;
  const after = reported?.results[key] ?? null;

  const note = book.note && first && book.note.version === first.id && book.note.test === key ? book.note : null;
  const start = note ? startsOf(scene, project.test)[note.run] : null;
  const verdict = judge(before, after, same, note ? countWords(note.text) : 0, project);
  const handedIn = verdict.passed && book.report !== null && book.report.version === reported?.id;

  const added = reported && first && !same ? takesOf(book, reported).filter((take) => !first.takes.some((ref) => ref.id === take.id)) : [];
  const more = added.reduce((sum, take) => sum + exampleCount(take), 0);
  const failedRun = note && before && start ? `Start ${note.run + 1}, ${start.corridor.name.endsWith("-clockwise") ? "clockwise" : "anticlockwise"}. ${runText(before.outcomes[note.run], before.times[note.run])}.` : null;

  const asText = (): string => {
    const lines = [`Before: a network taught from ${first?.label ?? "nothing"} got round from ${before ? gotRound(before) : 0} of ${total} starts.`];
    if (!same && reported && after) lines.push(`Added: ${learnedFrom(added)}, ${plural(more, "example")}.`, `After: it got round from ${gotRound(after)} of the same ${total}.`);
    if (note && first && start) lines.push(`A failed run of the first network: ${failedRun}`, note.text, runLink(scene, start, first));
    return lines.join("\n");
  };

  return (
    <section className="not-prose overflow-hidden rounded-xl border-2 border-line bg-surface" aria-label="Report" data-teach="report" data-teach-state={handedIn ? "reported" : verdict.passed ? "ready" : "open"}>
      <div className="flex items-center justify-between gap-3 border-b-2 border-line px-4 py-3 sm:px-5">
        <span className="text-[1.0625rem] font-bold leading-snug text-ink">Report</span>
        {handedIn && (
          <span className="flex items-center gap-1.5 text-sm font-bold text-green">
            <Check aria-hidden className="size-4" strokeWidth={3} /> Handed in
          </span>
        )}
      </div>
      <dl className="flex flex-col divide-y-2 divide-line px-4 sm:px-5">
        <Row name="Before">
          {before && first ? (
            <Score label={first.label}>
              <ScoreBar result={before} />
            </Score>
          ) : (
            <Empty>Your first network, once it has been tested.</Empty>
          )}
        </Row>
        <Row name="After">
          {later.length > 1 ? (
            <div role="radiogroup" aria-label="The network you report" className="flex flex-col gap-1">
              {later.map((version) => (
                <button
                  key={version.id}
                  type="button"
                  role="radio"
                  aria-checked={version === reported}
                  onClick={() => setPicked(version.id)}
                  data-teach-report-pick={version.id}
                  className={cn(
                    "-mx-2 flex items-center gap-3 rounded-sm px-2 py-1.5 text-left transition-[background-color,transform] duration-150 ease-out hover:bg-sunken active:scale-[0.99]",
                    version === reported && "bg-sunken",
                  )}
                >
                  <span aria-hidden className={cn("grid size-4.5 shrink-0 place-items-center rounded-full border-2", version === reported ? "border-accent" : "border-line-strong")}>
                    {version === reported && <span className="size-2 rounded-full bg-accent" />}
                  </span>
                  <Score label={version.label} strong={version === reported}>
                    <ScoreBar result={version.results[key]} />
                  </Score>
                </button>
              ))}
            </div>
          ) : !same && reported ? (
            <Score label={reported.label}>
              <ScoreBar result={after} />
            </Score>
          ) : (
            <Empty>The network you make by adding to it.</Empty>
          )}
        </Row>
        <Row name="What you added">{added.length > 0 ? <p className="text-[0.9375rem] font-medium leading-snug text-ink">{`${capital(learnedFrom(added))}: ${plural(more, "example")}.`}</p> : <Empty>A lap clockwise, takeovers, or both.</Empty>}</Row>
        <Row name="A failed run">
          {note && first && start ? (
            <div className="flex flex-col items-start gap-2">
              <p className="tabular text-sm font-semibold text-ink-3">{failedRun}</p>
              <p className="whitespace-pre-line border-l-[3px] border-line-strong pl-3 text-[0.9375rem] font-medium leading-normal text-ink [overflow-wrap:anywhere]" data-teach-report-words>
                {note.text}
              </p>
              <span className="-ml-2.5">
                <CopyRun scene={scene} from={start} version={first} />
              </span>
            </div>
          ) : (
            <Empty>One run your first network failed, with your words on what went wrong.</Empty>
          )}
        </Row>
      </dl>
      <div className="flex flex-col gap-3.5 border-t-2 border-line px-4 py-4 sm:px-5">
        <Message>
          <span data-teach-verdict={verdict.passed ? "passed" : "missing"}>
            {verdict.passed && <b className="font-bold text-green">{handedIn ? "Passed. " : "This passes. "}</b>}
            {verdict.said}
          </span>
        </Message>
        <Buttons>
          {!handedIn && (
            <Button variant="primary" disabled={!verdict.passed} onClick={() => reported && onReport(reported)} data-teach-hand-in>
              <Send aria-hidden className="size-4" strokeWidth={2.5} /> Hand in the report
            </Button>
          )}
          {verdict.passed && <CopyText text={asText} />}
        </Buttons>
      </div>
      {caption && <div className="border-t-2 border-line px-4 py-3 text-sm text-ink-3 sm:px-5">{caption}</div>}
    </section>
  );
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-5 gap-y-1.5 py-3.5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <dt className="pt-px text-[0.9375rem] font-bold leading-snug text-ink-2">{name}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function Score({ label, strong = true, children }: { label: string; strong?: boolean; children: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
      <span className={cn("min-w-0 flex-1 basis-32 text-[0.9375rem] leading-snug", strong ? "font-semibold text-ink" : "font-medium text-ink-2")}>{label}</span>
      <span className="flex items-center gap-3">{children}</span>
    </span>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-[0.9375rem] font-medium leading-snug text-ink-3">{children}</p>;
}

function CopyText({ text }: { text: () => string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text());
      setCopied(true);
    } catch {
      // The browser refused: the report stays on the page.
    }
  };
  return (
    <Button onClick={() => void copy()} data-teach-copy-report>
      {copied ? <Check aria-hidden className="size-4" strokeWidth={2.75} /> : <Copy aria-hidden className="size-4" strokeWidth={2.25} />}
      {copied ? "Copied" : "Copy the report"}
    </Button>
  );
}
