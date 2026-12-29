"use client";

import { type ReactNode, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { useReading } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { type Entry, RECORDED, type Writer, about, read, top, treeQuery } from "./directories";

const WRITERS: Record<Writer, { name: string; face: string; edge: string; ink: string }> = {
  people: { name: "People", face: "var(--crate)", edge: "var(--crate-edge)", ink: "text-(--visor)" },
  packages: { name: "Packages", face: "color-mix(in srgb, var(--violet) 34%, var(--raised))", edge: "color-mix(in srgb, var(--violet) 72%, var(--raised))", ink: "text-ink" },
  programs: { name: "Programs", face: "color-mix(in srgb, var(--cyan) 34%, var(--raised))", edge: "color-mix(in srgb, var(--cyan) 72%, var(--raised))", ink: "text-ink" },
  kernel: { name: "The kernel", face: "var(--panel-line)", edge: "color-mix(in srgb, var(--panel-ink-2) 45%, var(--panel-line))", ink: "text-panel-ink" },
};

/** The learner's shell, standing on the directory it is in. */
function Shell() {
  return (
    <span className="absolute -top-3 right-1.5 z-10 rounded-sm bg-accent px-1.5 font-mono text-xs leading-5 font-semibold text-on-accent shadow-[0_3px_0_var(--accent-edge)]">
      bash<span className="sr-only">, your shell, is here</span>
    </span>
  );
}

function Folder({ entry, here, selected, onSelect }: { entry: Entry; here: boolean; selected: boolean; onSelect: () => void }) {
  const { face, edge, ink } = WRITERS[about(entry.name).writer];
  return (
    <button type="button" aria-pressed={selected} onClick={onSelect} className={cn("relative rounded-md pt-2 outline-offset-3 transition-transform duration-100 active:translate-y-0.5", selected && "outline-3 outline-accent")}>
      <span aria-hidden className="absolute top-0 left-0 h-5 w-[42%] rounded-t-md" style={{ background: edge }} />
      {here && <Shell />}
      <span
        className={cn("relative block truncate rounded-md rounded-tl-none px-1 py-2 text-center font-mono text-[0.8125rem] leading-5 font-semibold", ink)}
        style={{ background: face, boxShadow: `0 5px 0 ${edge}, 0 10px 0 var(--scene-shadow)` }}
      >
        {entry.name}
      </span>
    </button>
  );
}

/** A name at the top that only leads somewhere else in the tree. */
function Link({ entry, selected, onSelect }: { entry: Entry; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn("rounded-md border-2 border-dashed border-violet px-2.5 py-1 font-mono text-[0.8125rem] font-semibold text-ink transition-transform duration-100 active:translate-y-0.5", selected && "outline-3 outline-offset-2 outline-accent")}
    >
      {entry.name}
    </button>
  );
}

function Mat({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="relative rounded-lg bg-mat px-3 pt-2.5 pb-5 shadow-[0_6px_0_var(--mat-edge)] @md:px-4">
      <span aria-hidden className="absolute -top-4 left-1/2 h-4 w-2 -translate-x-1/2 bg-(--wall-edge)" />
      <p className="mb-4 flex flex-wrap items-baseline gap-x-2 text-sm font-bold text-ink">
        {title} <span className="font-medium text-ink-3">{note}</span>
      </p>
      {children}
    </section>
  );
}

const GRID = "grid grid-cols-3 gap-x-3 gap-y-5 @md:grid-cols-4";

/** The top level of the learner's machine, and where their shell stands in it. */
export function TreeMap() {
  const { ref, text } = useReading(treeQuery);
  const { cwd, entries } = read(text ?? RECORDED);
  const here = top(cwd);
  // A choice holds until the shell moves: then the map follows the shell again.
  const [choice, setChoice] = useState({ name: "", cwd: "" });
  const chosen = choice.cwd === cwd ? choice.name : here;
  const current = entries.find((e) => e.name === chosen);

  const folders = entries.filter((e) => !e.link);
  const disk = folders.filter((e) => e.type === "ext4");
  const memory = folders.filter((e) => e.type !== "ext4");
  const links = entries.filter((e) => e.link);
  const draw = (list: Entry[]) =>
    list.map((entry) => <Folder key={entry.name} entry={entry} here={entry.name === here} selected={entry.name === chosen} onSelect={() => setChoice({ name: entry.name, cwd })} />);

  return (
    <div ref={ref}>
      <Stage
        title="Top directories"
        aspect="auto"
        status={{ tone: text === undefined ? "ink" : "accent", text: text === undefined ? "Recorded example" : "Live" }}
        toolbar={
          <code className="mr-2 block max-w-[44vw] truncate font-mono text-[0.8125rem] font-semibold text-ink-2">
            <span className="sr-only">Your shell is in </span>
            {cwd}
          </code>
        }
        readouts={
          <>
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b-2 border-line px-4 py-2.5 text-sm font-semibold text-ink-2">
              <li>The colour shows who writes there:</li>
              {Object.values(WRITERS).map(({ name, edge }) => (
                <li key={name} className="flex items-center gap-1.5">
                  <span aria-hidden className="size-3 rounded-xs" style={{ background: edge }} />
                  {name}
                </li>
              ))}
            </ul>
            <div className="px-4 py-3.5 text-[0.9375rem] leading-relaxed" aria-live="polite">
              <Details entry={current} />
            </div>
          </>
        }
      >
        <div className="@container px-3 pt-5 pb-5 sm:px-4">
          <div className="relative rounded-lg bg-(--wall) px-4 py-1 text-center text-bg shadow-[0_6px_0_var(--wall-edge)]">
            {here === "" && cwd !== "" && <Shell />}
            <p>
              <span className="font-mono text-lg font-bold">/</span> <span className="text-sm font-semibold">the root directory</span>
            </p>
          </div>
          <div className="mt-[1.375rem]">
            <Mat title="On the disk" note="/dev/sda">
              <div className={GRID}>{draw(disk)}</div>
              {links.length > 0 && (
                <div className="mt-6 flex flex-wrap items-center gap-2 text-sm text-ink-2">
                  {links.map((entry) => (
                    <Link key={entry.name} entry={entry} selected={entry.name === chosen} onSelect={() => setChoice({ name: entry.name, cwd })} />
                  ))}
                  <span>are links to directories in /{[...new Set(links.map((entry) => top(entry.link)))].join(", /")}</span>
                </div>
              )}
            </Mat>
          </div>
          <div className="mt-[1.375rem]">
            <Mat title="Not on the disk" note="created again at every start">
              <div className={cn(GRID, "@md:grid-cols-5")}>{draw(memory)}</div>
            </Mat>
          </div>
        </div>
      </Stage>
    </div>
  );
}

function Details({ entry }: { entry: Entry | undefined }) {
  if (!entry)
    return (
      <p>
        Your shell is in the root directory, <Code>/</Code>. Every absolute path starts here.
      </p>
    );
  if (entry.link)
    return (
      <p>
        <Code>/{entry.name}</Code> is a symbolic link. It is a second name for the directory <Code>{entry.link}</Code>.
      </p>
    );
  const { holds, writes, restart, backup, look } = about(entry.name);
  return (
    <>
      <p>
        <Code>/{entry.name}</Code> <CodeText text={holds} />
      </p>
      <dl className="mt-2.5 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
        {[
          ["Who writes there", writes],
          ["After a restart", restart],
          ["Needs a backup", backup],
        ].map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-semibold text-ink-3">{label}</dt>
            <dd className="font-medium">
              <CodeText text={value} />
            </dd>
          </div>
        ))}
        <dt className="font-semibold text-ink-3">Try this</dt>
        <dd>
          <Code>{look}</Code>
        </dd>
      </dl>
    </>
  );
}

const Code = ({ children }: { children: ReactNode }) => <code className="font-mono text-[0.875em] font-semibold break-words">{children}</code>;
