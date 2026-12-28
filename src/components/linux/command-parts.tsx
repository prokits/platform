import { cn } from "@/lib/cn";
import { CodeText } from "@/components/codelab/inline";

const TONES = {
  accent: { text: "bg-accent-soft", bar: "bg-accent" },
  violet: { text: "bg-violet-soft", bar: "bg-violet" },
  green: { text: "bg-green-soft", bar: "bg-green" },
  orange: { text: "bg-orange-soft", bar: "bg-orange" },
  cyan: { text: "bg-cyan-soft", bar: "bg-cyan" },
  pink: { text: "bg-pink-soft", bar: "bg-pink" },
} as const;

export type CommandPart = {
  /** The text exactly as it is on the line. Leave `label` out for text that needs no name (a prompt, a space). */
  text: string;
  label?: string;
  /** One short sentence, under the line. Words between backticks are set as code. */
  note?: string;
  tone?: keyof typeof TONES;
};

/**
 * One line from a terminal taken apart: every part in its own colour with its name under it, and what each part does
 * below. For a command line, a prompt, a line of `ls -l`, a crontab entry: anything read from left to right.
 */
export function CommandParts({ parts, caption }: { parts: CommandPart[]; caption?: string }) {
  const order = Object.keys(TONES) as (keyof typeof TONES)[];
  let used = 0;
  const shown = parts.map((part) => ({ ...part, tone: part.label ? TONES[part.tone ?? order[used++ % order.length]] : null }));
  const notes = shown.filter((part) => part.label && part.note);
  return (
    <figure className="not-prose overflow-hidden rounded-xl border-2 border-line bg-surface">
      <div className="flex flex-wrap items-start gap-x-1.5 gap-y-4 px-5 pt-6 pb-5 font-mono text-[1.0625rem] font-semibold sm:px-6 sm:text-xl">
        {shown.map((part, i) => (
          <span key={i} className="flex min-w-0 flex-col items-stretch">
            <code className={cn("rounded-md px-1.5 py-1 text-center [overflow-wrap:anywhere] whitespace-pre-wrap", part.tone ? part.tone.text : "px-0 text-ink-3")}>{part.text}</code>
            {part.tone && (
              <>
                <span aria-hidden className={cn("mt-1.5 h-1 rounded-full", part.tone.bar)} />
                <span className="mt-1.5 px-0.5 text-center font-sans text-sm font-bold text-ink-2">{part.label}</span>
              </>
            )}
          </span>
        ))}
      </div>
      {notes.length > 0 && (
        <dl className="grid gap-x-5 gap-y-2.5 border-t-2 border-line px-5 py-4 text-[0.9375rem] leading-relaxed sm:grid-cols-[max-content_1fr] sm:px-6">
          {notes.map((part) => (
            <div key={part.label} className="contents">
              <dt className="flex items-center gap-2 self-start font-bold">
                <span aria-hidden className={cn("size-2.5 rounded-full", part.tone!.bar)} />
                {part.label}
              </dt>
              <dd className="text-ink-2 max-sm:-mt-2 max-sm:pl-[1.125rem]">
                <CodeText text={part.note!} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {caption && <figcaption className="border-t-2 border-line px-5 py-3 text-sm text-ink-3 sm:px-6">{caption}</figcaption>}
    </figure>
  );
}
