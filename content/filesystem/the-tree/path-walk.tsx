"use client";

import { useEffect, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";

/** A small part of gull's tree, in the order it is drawn. */
const TREE = ["/", "/etc", "/home", "/home/learner", "/var", "/var/lib", "/var/lib/station", "/var/lib/station/readings", "/var/log"];
const START = "/var/lib/station";
const PATHS = ["readings", "..", "../../log", "/var/log", "/home/learner"];
const ROW = 38;
const INDENT = 26;

type Step = { at: string; part: number; text: string };

const nameOf = (path: string) => path.split("/").at(-1) || "/";
const parentOf = (path: string) => path.slice(0, path.lastIndexOf("/")) || "/";
const depthOf = (path: string) => (path === "/" ? 0 : path.split("/").length - 1);

/** What the kernel does with a path, one part at a time. */
function walk(path: string): Step[] {
  const absolute = path.startsWith("/");
  const steps: Step[] = [
    absolute
      ? { at: "/", part: 0, text: "The path starts with a slash, so we begin at `/`, the root of the tree." }
      : { at: START, part: -1, text: `The path does not start with a slash, so we begin in the current directory, \`${START}\`.` },
  ];
  path.split("/").forEach((part, i) => {
    if (part === "") return;
    const from = steps[steps.length - 1].at;
    if (part === "..") steps.push({ at: parentOf(from), part: i, text: `\`..\` means: go up one level. We are now in \`${parentOf(from)}\`.` });
    else {
      const at = `${from === "/" ? "" : from}/${part}`;
      steps.push({ at, part: i, text: `\`${part}\` means: go down into the directory \`${part}\`. We are now in \`${at}\`.` });
    }
  });
  return steps;
}

/** The parts of a path as they are written, so that the one being read can be marked. The first slash of an absolute path is a part. */
function Written({ path, part }: { path: string; part: number }) {
  const parts = path.split("/");
  return (
    <span className="font-mono text-base font-semibold">
      {parts.map((text, i) => (
        <span key={i}>
          <span className={cn("rounded-sm px-1 py-0.5 transition-colors duration-150", i === part ? "bg-accent text-on-accent" : "text-ink")}>{text === "" ? "/" : text}</span>
          {i < parts.length - 1 && text !== "" && <span className="text-ink-3">/</span>}
        </span>
      ))}
    </span>
  );
}

/** Choose a path, and watch it being followed through the tree. */
export function PathWalk() {
  const [path, setPath] = useState("../../log");
  const [shown, setShown] = useState(1);
  const steps = walk(path);
  const now = steps[Math.min(shown, steps.length) - 1];
  const done = shown >= steps.length;

  useEffect(() => {
    if (done) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setShown(still ? steps.length : shown + 1), still ? 0 : 1100);
    return () => window.clearTimeout(timer);
  }, [done, shown, steps.length]);

  const seen = new Set(steps.slice(0, shown).map((step) => step.at));

  return (
    <Stage
      title="How a path is followed"
      aspect="auto"
      status={done ? { tone: "green", text: "Arrived" } : null}
      backdrop="plain"
      controlColumns={1}
      controls={
        <div role="group" aria-label="Choose a path" className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-semibold text-ink-2">Choose a path:</span>
          {PATHS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === path}
              onClick={() => {
                setPath(option);
                setShown(1);
              }}
              className={cn(
                "h-9 rounded-md border-2 px-3 font-mono text-[0.8125rem] font-semibold transition-colors duration-100",
                option === path ? "border-accent bg-accent-soft text-accent" : "border-line-strong bg-surface text-ink hover:bg-sunken",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      }
    >
      <div className="@container p-4">
        <div className="grid gap-x-6 gap-y-4 @md:grid-cols-[auto_minmax(0,1fr)]">
          {/* Everything in here is placed by hand, so the column gets its width from this box. */}
          <div aria-hidden className="relative @md:w-60" style={{ height: ROW * TREE.length }}>
            {TREE.map((node, row) => {
              const depth = depthOf(node);
              const above = TREE.indexOf(parentOf(node));
              const here = node === now.at;
              return (
                <div key={node}>
                  {depth > 0 && (
                    <span
                      className="absolute rounded-bl-md border-b-2 border-l-2 border-line-strong"
                      style={{ left: (depth - 1) * INDENT + 13, width: INDENT - 13, top: above * ROW + ROW - 6, height: (row - above) * ROW - ROW / 2 + 6 }}
                    />
                  )}
                  <div className="absolute flex items-center gap-2 whitespace-nowrap" style={{ left: depth * INDENT, top: row * ROW, height: ROW }}>
                    <span
                      className={cn(
                        "rounded-md border-2 px-2.5 py-0.5 font-mono text-sm font-semibold transition-colors duration-200",
                        here ? "border-accent bg-accent text-on-accent" : seen.has(node) ? "border-accent bg-accent-soft text-ink" : "border-line-strong bg-raised text-ink",
                      )}
                    >
                      {nameOf(node)}
                    </span>
                    {node === START && <span className="text-xs font-semibold text-ink-3">you are here</span>}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="min-h-60 @md:min-h-0" aria-live="polite">
            <p className="border-b-2 border-line pb-2.5">
              <span className="font-mono text-base font-semibold text-ink-3">cd </span>
              <Written path={path} part={now.part} />
            </p>
            <ol className="mt-3 flex list-none flex-col gap-2 text-[0.9375rem] leading-snug">
              {steps.slice(0, shown).map((step, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="tabular mt-px grid size-5 shrink-0 place-items-center rounded-full bg-sunken text-xs font-bold text-ink-2">{i + 1}</span>
                  <span>
                    <CodeText text={step.text} />
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </Stage>
  );
}
