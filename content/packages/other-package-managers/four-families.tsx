"use client";

import { Check, Copy, X } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { useGate } from "@/components/lesson";
import { CopyCommands } from "@/components/lesson/copy-commands";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { Recorded } from "./recorded";
import { type FamilyId, type Job, families, jobs, lines } from "./recordings";

/** All 24 commands as text, set in columns, to paste into a file of one's own. */
const sheet = families
  .map((family) => [`${family.label} (${family.tools})`, ...jobs.map((job) => `  ${job.label.padEnd(24)}${family.jobs[job.id].command}`)].join("\n"))
  .join("\n\n");

function CopySheet() {
  const [said, setSaid] = useState<"copied" | "failed" | null>(null);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), 1800);
    return () => clearTimeout(timer);
  }, [said]);
  const copy = () => navigator.clipboard.writeText(sheet).then(() => setSaid("copied"), () => setSaid("failed"));
  return (
    <>
      <Button size="sm" variant="ghost" className="px-2.5" onClick={() => void copy()}>
        {said === "copied" ? <Check className="size-4 text-green" strokeWidth={2.75} aria-hidden /> : <Copy className="size-4" strokeWidth={2.25} aria-hidden />}
        {said === "copied" ? "Copied" : said === "failed" ? "Your browser did not allow it" : "Copy all 24 commands"}
      </Button>
      {/* Outside the button: a status inside would leave the button without a name. */}
      <span role="status" className="sr-only">
        {said === "copied" ? "All 24 commands have been copied" : said === "failed" ? "Your browser did not allow it" : ""}
      </span>
    </>
  );
}

/** Which family printed this? One line after another, with the table above to look it up in. */
function WhoseLine() {
  const [round, setRound] = useState(0);
  const [answer, setAnswer] = useState<FamilyId | null>(null);
  const question = useRef<HTMLDivElement>(null);
  const gate = useGate({ hint: "Find the right family for all four outputs." });
  const line = lines[round];
  const last = round === lines.length - 1;

  const pick = (id: FamilyId) => {
    setAnswer(id);
    if (last) gate.pass();
  };
  const next = () => {
    setRound(round + 1);
    setAnswer(null);
    // The button that was pressed is gone, so the keyboard goes on from the new line.
    question.current?.focus({ preventScroll: true });
  };

  return (
    <div className="px-4 py-4 sm:px-5">
      <div ref={question} tabIndex={-1} className="outline-none">
        <p id="whose-line" className="font-bold">
          Which family does this output come from?
          <span className="tabular ml-2.5 text-sm font-semibold whitespace-nowrap text-ink-3">{`${round + 1} of ${lines.length}`}</span>
        </p>
        <pre className="mt-2.5 rounded-md bg-sunken px-4 py-3 font-mono text-[0.8125rem] leading-[1.65] wrap-anywhere whitespace-pre-wrap">{line.text}</pre>
      </div>
      <div role="group" aria-labelledby="whose-line" className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {families.map(({ id, label }) => {
          const right = answer !== null && id === line.from;
          const wrong = id === answer && !right;
          return (
            <Button
              key={id}
              size="sm"
              disabled={answer !== null}
              onClick={() => pick(id)}
              className={cn(right && "border-green! bg-green-soft! text-green! [--edge:var(--green)]!", wrong && "border-red! bg-red-soft! text-red! [--edge:var(--red)]!")}
            >
              {right && <Check className="size-4" strokeWidth={3} aria-label="Right:" />}
              {wrong && <X className="size-4" strokeWidth={3} aria-label="Your answer, wrong:" />}
              {label}
            </Button>
          );
        })}
      </div>
      <div role="status">
        {answer && (
          <p className="mt-3.5 leading-relaxed">
            <CodeText text={line.why} />
          </p>
        )}
      </div>
      {answer && !last && (
        <Button size="sm" variant="primary" className="mt-3" onClick={next}>
          Next output
        </Button>
      )}
    </div>
  );
}

/** Six jobs in four families of distributions: the command to keep, and what it printed on a machine of that family. */
export function FourFamilies() {
  const [familyId, setFamily] = useState<FamilyId>("debian");
  const [job, setJob] = useState<Job>("owner");
  const family = families.find((one) => one.id === familyId) ?? families[0];
  const { command, output, note } = family.jobs[job];

  return (
    <Stage title="Six tasks in four families" aspect="auto" backdrop="plain" toolbar={<CopySheet />} readouts={<WhoseLine />}>
      <div className="px-3 pt-3.5 pb-4 sm:px-5">
        <Segmented
          aria-label="Family"
          value={familyId}
          onChange={setFamily}
          options={families.map(({ id, label }) => ({ value: id, label }))}
          className="grid! w-full grid-cols-4 [&>button]:px-1!"
        />
        <p className="mt-3 min-h-12 px-1 text-sm leading-relaxed text-ink-2">
          <CodeText text={family.grammar} />
        </p>
        <ToggleGroup.Root type="single" orientation="vertical" value={job} onValueChange={(value) => value && setJob(value as Job)} aria-label="Task" className="mt-1.5 grid gap-0.5">
          {jobs.map(({ id, label }) => (
            <ToggleGroup.Item
              key={id}
              value={id}
              className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 rounded-sm px-3 py-1.5 text-left text-sm font-semibold transition-colors duration-150 ease-out hover:bg-sunken data-[state=on]:bg-accent-soft data-[state=on]:text-accent"
            >
              <span>{label}</span>{" "}
              <span className="font-mono text-[0.8125rem]">{family.jobs[id].command}</span>
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
        <div className="mt-3 flex items-center border-t border-line pt-2 pl-3">
          <p className="min-w-0 flex-1 font-mono text-[0.9375rem] font-bold wrap-anywhere">{command}</p>
          <CopyCommands key={`${familyId} ${job}`} text={command} many={false} />
        </div>
        <p className="mb-2.5 px-3 text-sm leading-relaxed text-ink-2">
          {family.where}
          {note && <>. <CodeText text={note} /></>}
        </p>
        <Recorded text={output} className="min-h-36" />
      </div>
    </Stage>
  );
}
