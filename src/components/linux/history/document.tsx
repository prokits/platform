import type { ReactNode } from "react";
import { factSources } from "@content/linux-facts";
import { cn } from "@/lib/cn";

/** A numbered remark on a document: the words it is about, exactly as the document has them, and what they mean. */
export type Mark = { text: string; note: ReactNode };

function Number({ n, small = false }: { n: number; small?: boolean }) {
  return (
    <span className={cn("tabular inline-flex shrink-0 items-center justify-center rounded-full bg-accent font-sans text-xs font-bold leading-none text-on-accent", small ? "size-[1.15rem]" : "size-[1.35rem]")} aria-hidden>
      {n}
    </span>
  );
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The text with its marked words highlighted and numbered. A mark may run over a line break. */
export function withMarks(text: string, marks: Mark[]): ReactNode[] {
  let rest = text;
  const out: ReactNode[] = [];
  const found = marks
    .map((mark, i) => ({ i, hit: new RegExp(mark.text.trim().split(/\s+/).map(escaped).join("\\s+")).exec(text) }))
    .filter((one) => one.hit !== null)
    .sort((a, b) => a.hit!.index - b.hit!.index);
  let at = 0;
  for (const { i, hit } of found) {
    const from = hit!.index - at;
    // The number stays on the line of the last word it belongs to.
    const lastWord = hit![0].search(/\S+$/);
    out.push(rest.slice(0, from));
    out.push(
      <mark key={i} className="rounded-xs bg-accent-soft py-0.5 text-ink">
        {hit![0].slice(0, lastWord)}
        <span className="whitespace-nowrap">
          {hit![0].slice(lastWord)}
          {/* It hangs in a box of no height, so that the lines stay as far apart as they were. */}
          <span className="relative ml-1 inline-block w-[1.2rem]">
            <span className="absolute bottom-[-0.3rem] left-0">
              <Number n={i + 1} small />
            </span>
          </span>
        </span>
      </mark>,
    );
    rest = rest.slice(from + hit![0].length);
    at = hit!.index + hit![0].length;
  }
  out.push(rest);
  return out;
}

export function Notes({ marks }: { marks: Mark[] }) {
  if (marks.length === 0) return null;
  return (
    <ol className="grid gap-x-8 gap-y-3 border-t-2 border-line px-5 py-5 text-[0.9375rem] leading-relaxed text-ink-2 sm:grid-cols-2 sm:px-7">
      {marks.map((mark, i) => (
        <li key={mark.text} className="flex gap-3">
          <Number n={i + 1} />
          <span className="min-w-0">{mark.note}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * What somebody typed, with its remarks below it. Wide screens keep the writer's own line breaks; a phone is narrower
 * than the 72 columns they typed in, so there each paragraph is wrapped again.
 */
export function Typed({ text, marks }: { text: string; marks: Mark[] }) {
  // A few people typed right up to the 80th column.
  const long = text.split("\n").some((line) => line.length > 74);
  const paragraphs = text.replace(/^\n+|\s+$/g, "").split(/\n{2,}/);
  return (
    <>
      <div className={cn("flex flex-col gap-[1.6em] px-5 py-6 font-mono text-[0.875rem] leading-[1.75] sm:px-7", !long && "md:text-[0.9375rem]")}>
        {paragraphs.map((paragraph, i) => (
          <p key={i} className={/^\s{4}/.test(paragraph) ? "whitespace-normal max-md:text-right md:whitespace-pre-wrap" : "whitespace-normal md:whitespace-pre-wrap"}>
            {withMarks(paragraph, marks)}
          </p>
        ))}
      </div>
      <Notes marks={marks} />
    </>
  );
}

/** The card a document is set on, with its caption and where the text comes from. `source` is an address in facts.md. */
export function DocumentCard({ children, caption, source }: { children: ReactNode; caption?: ReactNode; source: string }) {
  const known = factSources[source];
  if (!known) throw new Error(`A document names the source ${source}, which is not in docs/curriculum/linux/facts.md`);
  return (
    <figure className="not-prose">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">{children}</div>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">
        {caption} Source:{" "}
        <a href={source} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-ink-2">
          {known.title}
        </a>
        , {known.by}.
      </figcaption>
    </figure>
  );
}
