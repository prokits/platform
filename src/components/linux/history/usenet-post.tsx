import type { ReactNode } from "react";
import { DocumentCard, type Mark, Typed } from "./document";

/** A Usenet or e-mail message, set from its exact text. */
export function UsenetPost({ headers, body, marks = [], caption, source }: { headers: [name: string, value: string][]; body: string; marks?: Mark[]; caption?: ReactNode; source: string }) {
  return (
    <DocumentCard caption={caption} source={source}>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-0.5 border-b-2 border-line bg-sunken px-5 py-4 font-mono text-[0.8125rem] leading-relaxed sm:px-7 sm:text-sm">
        {headers.map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-ink-3">{name}:</dt>
            <dd className={name === "Subject" ? "min-w-0 font-semibold text-ink [overflow-wrap:anywhere]" : "min-w-0 text-ink-2 [overflow-wrap:anywhere]"}>{value}</dd>
          </div>
        ))}
      </dl>
      <Typed text={body} marks={marks} />
    </DocumentCard>
  );
}
