"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { Stage } from "@/components/stage";
import { Switch } from "@/components/ui/switch";
import { useMachine } from "@/lib/machine/machine";
import { Gate, machineFailed, useReading } from "./room/shared";
import { ModeGrid } from "./room/mode-grid";
import { decide, letters, permissionQuery, readPermissions, type Action, type FileMode, type Person } from "./room/permissions";

type Options = { special?: boolean; question?: { who: string; what: Action }; gate?: boolean };
type Props = Options & (
  | { path: string; people?: readonly string[] }
  | { file?: Omit<FileMode, "mode"> & { mode: string | number }; people?: readonly Person[] }
);
const actions: Action[] = ["read", "write", "execute"];
const select = "h-10 min-w-0 max-w-full rounded-sm bg-accent-soft px-1 text-sm font-bold text-accent";

// Recorded on gull with stat and id -Gn.
const recorded = {
  file: { name: "/home/learner/.bashrc", owner: "learner", group: "learner", mode: 0o644 },
  people: [{ name: "learner", groups: ["learner", "sudo"] }, { name: "pat", groups: ["pat", "dialout"] }, { name: "root", groups: ["root"] }],
};

function Special({ directory, mode, change }: { directory?: boolean; mode: number; change: (value: number) => void }) {
  const notes = directory
    ? [
        "On a directory, this bit has no effect in Linux.",
        "New files in this directory get its group. New directories get its group and this bit as well.",
        "A file in this directory can be deleted or renamed only by the owner of the file, the owner of the directory, or root.",
      ]
    : [
        "When somebody runs this program, it runs with the rights of the owner of the file.",
        "When somebody runs this program, it runs with the rights of the group of the file. This works only if x is switched on for the group.",
        "On an ordinary file, this bit has no effect in Linux.",
      ];
  return (
    <div className="grid gap-1 border-b border-line px-3 py-2">
      {["Setuid", "Setgid", "Sticky"].map((label, i) => (
        <div key={label} className="grid grid-cols-[7rem_1fr] items-center gap-1 text-[13px] text-ink-2">
          <Switch label={label} checked={!!(mode & (0o4000 >> i))} onChange={() => change(mode ^ (0o4000 >> i))} />
          <span>{notes[i]}</span>
        </div>
      ))}
    </div>
  );
}

function chmod(file: FileMode, octal: string) {
  const path = /^[\w./-]+$/.test(file.name) ? file.name : `'${file.name.replaceAll("'", "'\\''")}'`;
  // GNU chmod preserves directory set-ID bits unless the mode explicitly clears them.
  const digits = file.directory && file.mode & 0o6000 ? octal.padStart(5, "0") : octal;
  return `chmod ${digits} ${path.startsWith("-") ? "-- " : ""}${path}`;
}

function Editor({ file, people, special, question, live, offline, ask, failed }: Options & {
  file: FileMode; people: readonly Person[]; live?: boolean; offline?: boolean; failed?: boolean; ask: (allowed: boolean) => void;
}) {
  const [who, setWho] = useState(question?.who);
  const [what, setWhat] = useState<Action>(question?.what ?? "write");
  const [preview, setPreview] = useState({ source: file.mode, mode: file.mode });
  if (preview.source !== file.mode) setPreview({ source: file.mode, mode: file.mode });
  const mode = preview.mode;
  const changed = mode !== file.mode;
  const type = file.type ?? (file.directory ? "d" : "-");
  const extra = special || !!(file.mode & 0o7000);
  const flags = letters(mode, type);
  const octal = mode.toString(8).padStart(extra ? 4 : 3, "0");
  const person = people.find((p) => p.name === who) ?? people[0];
  const result = decide({ ...file, mode }, person, what);
  const verbs = file.directory ? ["list its names", "add and remove names", "go through it"] : ["read it", "write to it", "run it"];

  function change(next: number) {
    setPreview({ source: file.mode, mode: next });
  }
  function questionFor(next: Person, action: Action) {
    setWho(next.name);
    setWhat(action);
    ask(decide({ ...file, mode }, next, action).allowed);
  }
  return (
    <Stage
      aspect="auto"
      title="Who may do what?"
      status={offline ? { tone: "ink", text: "Recorded example" } : live ? { tone: "accent", text: changed ? "Preview" : "As it is on gull" } : null}
      onReset={() => { change(file.mode); setWho(question?.who); setWhat(question?.what ?? "write"); }}
      caption={
        <>
          {failed && `${machineFailed} `}
          {live && "If you change something here, the file on gull stays as it is. "}
          This tool looks only at the permissions of this one {file.directory ? "directory" : "file"}. Something else can still stop a user, for example a directory in the path.
        </>
      }
      readouts={
        <>
          {live && changed && (
            <p className="bg-panel px-4 py-3 text-sm text-panel-ink" role="status">
              <span className="font-semibold text-panel-cyan">To change the file on gull, run this command: </span>
              <code className="whitespace-pre-wrap [overflow-wrap:anywhere]">{chmod(file, octal)}</code>
            </p>
          )}
          {extra && <Special directory={file.directory} mode={mode} change={change} />}
          <div className="grid gap-3 px-3 py-4">
            <div className="flex flex-wrap items-center gap-1 font-bold">
              May
              <select aria-label="User" className={select} value={person.name} onChange={(e) => questionFor(people[e.target.selectedIndex], what)}>
                {people.map((p) => <option key={p.name}>{p.name}</option>)}
              </select>
              <span className="inline-flex max-w-full items-center gap-1">
                <select aria-label="Action" className={select} value={what} onChange={(e) => questionFor(person, e.target.value as Action)}>
                  {actions.map((a, i) => <option key={a} value={a}>{verbs[i]}</option>)}
                </select>?
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-sm" role="status" aria-atomic>
              <strong className={`flex shrink-0 items-center gap-1 rounded-sm px-2 py-1 ${result.allowed ? "bg-green-soft text-green" : "bg-red-soft text-red"}`}>
                {result.allowed ? <Check size={16} /> : <X size={16} />}{result.allowed ? "Yes" : "No"}
              </strong>
              <p className="min-w-0 font-medium [overflow-wrap:anywhere]"><span className="sr-only">{flags}, mode {octal}. </span>{result.why}</p>
            </div>
          </div>
        </>
      }
    >
      <ModeGrid
        file={file} mode={mode} octal={octal} verbs={verbs} change={change}
        deciding={result.row} rootRun={person.name === "root" && !file.directory && what === "execute"}
      />
    </Stage>
  );
}

function Live({ path, names, ...props }: Options & { path: string; names: readonly string[]; ask: (allowed: boolean) => void }) {
  const { phase } = useMachine();
  const { ref, text } = useReading(permissionQuery, [path, ...new Set(names), ""].join("\0"));
  const sample = text === undefined ? undefined : readPermissions(path, text);
  return (
    <div ref={ref}>
      {text === undefined ? (
        <Editor {...props} {...recorded} offline failed={phase === "failed"} />
      ) : sample && sample.people.length ? (
        <Editor key={path} {...props} {...sample} live />
      ) : (
        <Stage title="Who may do what?" aspect="auto">
          <p role="status" className="p-4 text-sm [overflow-wrap:anywhere]">
            {sample ? "None of these users has an account on gull yet." : `There is no file or directory ${path} on gull.`}
          </p>
        </Stage>
      )}
      {!!sample?.missing.length && <p className="text-sm text-ink-2">These users have no account on gull yet: {sample.missing.join(", ")}.</p>}
    </div>
  );
}

export function PermissionBits(props: Props) {
  const [answers, setAnswers] = useState(0);
  const ask = (allowed: boolean) => setAnswers((seen) => seen | (allowed ? 1 : 2));
  const file = "path" in props ? undefined : props.file;
  return (
    <div className="min-w-0" data-enter-passthrough>
      {props.gate && <Gate done={answers === 3} hint="Choose other users or actions in the question, until you have seen one Yes and one No." />}
      {"path" in props ? (
        <Live {...props} names={props.people ?? ["learner", "pat", "root"]} ask={ask} />
      ) : (
        <Editor
          {...props}
          ask={ask}
          people={props.people?.length ? props.people : recorded.people}
          file={file ? { ...file, mode: typeof file.mode === "string" ? parseInt(file.mode, 8) : file.mode } : recorded.file}
        />
      )}
    </div>
  );
}
