import type { ReactNode } from "react";
import { FileText } from "lucide-react";
import { DocumentCard, type Mark, Notes, withMarks } from "./document";

/** Some lines of a file as it was, with their numbers. */
export function DocumentFile({ path, about, text, from = 1, marks = [], caption, source }: { path: string; about?: string; text: string; from?: number; marks?: Mark[]; caption?: ReactNode; source: string }) {
  const lines = text.replace(/^\n|\s+$/g, "").split("\n");
  return (
    <DocumentCard caption={caption} source={source}>
      <p className="flex flex-wrap items-center gap-x-2.5 border-b-2 border-line bg-sunken px-5 py-2.5 text-sm">
        <FileText className="size-4 text-ink-3" strokeWidth={2.25} aria-hidden />
        <span className="font-mono font-semibold">{path}</span>
        {about && <span className="ml-auto text-ink-3">{about}</span>}
      </p>
      <pre tabIndex={0} className="scroll-quiet overflow-x-auto py-4 pr-5 font-mono text-[0.8125rem] leading-[1.8] [tab-size:8] sm:text-[0.9375rem]">
        {lines.map((line, i) => (
          <div key={i} className="flex">
            <span className="tabular w-12 shrink-0 select-none pr-4 text-right text-ink-3 sm:w-14 sm:pr-5" aria-hidden>
              {from + i}
            </span>
            <code>{line === "" ? "\n" : withMarks(line, marks)}</code>
          </div>
        ))}
      </pre>
      <Notes marks={marks} />
    </DocumentCard>
  );
}
