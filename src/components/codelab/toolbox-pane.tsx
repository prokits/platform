"use client";

import { Pencil } from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { COURSE_TOOLBOX, type ProgramKind, type ToolboxEntry, courseVersions, resolveToolbox, toolboxStore } from "@/lib/python";
import { CodeEditor } from "./editor";
import { CodeText } from "./inline";
import { CodeLines } from "./static-code";

/** The functions a lab with this `toolbox` list gets, kept current as the learner saves and edits them. */
export function useToolbox(names: readonly string[] | undefined, lesson: string | null, /** The course's versions only, whatever the learner has saved. */ course = false): { entries: ToolboxEntry[]; missing: string[] } | null {
  // On the server, and until the page wakes up, nothing has been saved: the course's versions stand in.
  const saved = useSyncExternalStore(toolboxStore.subscribe, toolboxStore.get, toolboxStore.empty);
  return useMemo(() => (!names ? null : course ? courseVersions(names, lesson, COURSE_TOOLBOX) : resolveToolbox(names, lesson, saved, COURSE_TOOLBOX)), [names, lesson, saved, course]);
}

/** Where a toolbox function came from, as one sentence. */
function origin(entry: ToolboxEntry, fromLab: boolean, course: boolean): string {
  const call = `\`${entry.name}()\``;
  if (course) return `The course's ${call}, so that this lab does the same for everybody.`;
  if (!entry.own) return entry.lesson ? `Using the course's ${call}. Yours from ${entry.lesson} isn't finished yet.` : `Using the course's ${call}.`;
  if (!fromLab) return entry.lesson ? `The course's version from ${entry.lesson}, with your changes.` : "The course's version, with your changes.";
  if (!entry.lesson) return entry.edited ? "Written by you, changed here since." : "Written by you.";
  return entry.edited ? `Written in ${entry.lesson}, changed here since.` : `Written in ${entry.lesson}.`;
}

const LINE = 1.7 * 0.84375; // rem: one line of code in the editor

/**
 * The toolbox drawer: every function this lab can import, with its text and where it was written.
 * "Edit" opens one in an editor of its own. Saving changes the toolbox for every lab that uses the function.
 */
export function ToolboxPane({
  toolbox,
  kind,
  canEdit,
  course = false,
  errorAt,
  className,
}: {
  toolbox: { entries: ToolboxEntry[]; missing: string[] };
  kind: ProgramKind;
  /** False on a phone and in a read-only lab: the functions can be read, not changed. */
  canEdit: boolean;
  /** The lab runs with the course's versions only. */
  course?: boolean;
  /** The toolbox function the last run stopped in, and the line of its text. */
  errorAt?: { name: string; line: number };
  className?: string;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const { entries, missing } = toolbox;
  return (
    <div className={cn("relative min-h-0 min-w-0", className)} data-lab-toolbox={entries.length}>
      <div className="scroll-quiet absolute inset-0 overflow-y-auto" role="tabpanel" aria-label="Toolbox">
        <p className="px-3 pb-1 pt-3 text-[0.8125rem] leading-snug text-ink-3">
          <CodeText text={entries.length > 0 ? `Functions from earlier labs. Bring one in with \`from toolbox import ${entries[0].name}\`.` : "Functions from earlier labs will be listed here."} />
        </p>
        {entries.map((entry) => (
          <ToolboxFunction
            key={`${entry.name}@${entry.lesson}`}
            entry={entry}
            kind={kind}
            canEdit={canEdit && !course}
            course={course}
            editing={editing === entry.name}
            errorLine={errorAt?.name === entry.name ? errorAt.line : undefined}
            onEdit={(on) => setEditing(on ? entry.name : null)}
          />
        ))}
        {missing.map((name) => (
          <div key={name} className="border-t border-line px-3 py-3 text-[0.8125rem] leading-snug text-ink-3" data-toolbox-missing={name}>
            <CodeText text={`\`${name}()\` has not been written yet, so this lab cannot import it.`} />
          </div>
        ))}
      </div>
    </div>
  );
}

function ToolboxFunction({
  entry,
  kind,
  canEdit,
  course,
  editing,
  errorLine,
  onEdit,
}: {
  entry: ToolboxEntry;
  kind: ProgramKind;
  canEdit: boolean;
  course: boolean;
  editing: boolean;
  errorLine?: number;
  onEdit: (on: boolean) => void;
}) {
  const { name, lesson } = entry;
  const [draft, setDraft] = useState(entry.source);
  const [problem, setProblem] = useState<string | null>(null);
  const saved = useSyncExternalStore(toolboxStore.subscribe, toolboxStore.get, toolboxStore.empty);
  const fromLab = saved[name]?.[lesson]?.lab !== undefined;
  const lines = Math.max(1, entry.source.replace(/\n+$/, "").split("\n").length);

  const save = () => {
    const text = draft.replace(/\s+$/, "") + "\n";
    // Other labs import it by this name: without a function called that, nothing could.
    if (!new RegExp(`^def[ \\t]+${name}[ \\t]*\\(`, "m").test(text)) {
      setProblem(`Keep a function called \`${name}\` in here. Labs import it by that name.`);
      return;
    }
    toolboxStore.edit(name, lesson, text);
    setProblem(null);
    onEdit(false);
  };

  return (
    <section className="mt-2 border-t border-line" aria-label={`${name}()`} data-toolbox-function={name} data-own={entry.own ? "true" : "false"} data-lesson={lesson} data-edited={entry.edited ? "true" : undefined}>
      <div className="flex min-h-10 items-center gap-2 pl-3 pr-1.5 pt-1">
        <span className="font-mono text-[0.84375rem] font-bold text-ink">{name}()</span>
        <div className="ml-auto flex items-center gap-1">
          {editing ? (
            <>
              {entry.edited && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    toolboxStore.undoEdits(name, lesson);
                    setProblem(null);
                    onEdit(false);
                  }}
                  data-toolbox-undo
                >
                  Undo my changes
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setProblem(null);
                  onEdit(false);
                }}
              >
                Cancel
              </Button>
              <Button size="sm" variant="primary" onClick={save} data-toolbox-save>
                Save
              </Button>
            </>
          ) : (
            canEdit && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setDraft(entry.source);
                  onEdit(true);
                }}
                data-toolbox-edit
              >
                <Pencil className="size-3.5" strokeWidth={2.5} />
                Edit
              </Button>
            )
          )}
        </div>
      </div>
      <p className="px-3 pb-1 text-[0.8125rem] leading-snug text-ink-3" data-toolbox-origin>
        <CodeText text={origin(entry, fromLab, course)} />
      </p>
      {problem && (
        <p className="px-3 pb-1 text-[0.8125rem] font-semibold leading-snug text-red" role="alert">
          <CodeText text={problem} />
        </p>
      )}
      {editing ? (
        // Room for the function and a few more lines; a long one scrolls inside its own editor.
        <div className="border-t border-line" style={{ height: `${Math.min(22, Math.max(8, lines + 3)) * LINE + 1.5}rem` }}>
          <CodeEditor key={`${name}@${lesson}`} className="h-full" initialDoc={entry.source} kind={kind} label={`${name}(), Python code`} onChange={setDraft} />
        </div>
      ) : (
        <CodeLines code={entry.source} label={`${name}(), Python code`} errorLine={errorLine} />
      )}
    </section>
  );
}
