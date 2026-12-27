import type { ReactNode } from "react";
import { DocumentCard, type Mark, Notes, withMarks } from "./document";

/**
 * A Usenet or e-mail message, set from its exact text. Wide screens keep the writer's own line breaks; a phone is
 * narrower than the 72 columns they typed in, so there each paragraph is wrapped again.
 */
export function UsenetPost({ headers, body, marks = [], caption, source }: { headers: [name: string, value: string][]; body: string; marks?: Mark[]; caption?: ReactNode; source: string }) {
  const paragraphs = body.replace(/^\n+|\s+$/g, "").split(/\n{2,}/);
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
      <div className="flex flex-col gap-[1.6em] px-5 py-6 font-mono text-[0.875rem] leading-[1.75] sm:px-7 md:text-[0.9375rem]">
        {paragraphs.map((paragraph, i) => (
          <p key={i} className={/^\s{4}/.test(paragraph) ? "whitespace-normal max-md:text-right md:whitespace-pre-wrap" : "whitespace-normal md:whitespace-pre-wrap"}>
            {withMarks(paragraph, marks)}
          </p>
        ))}
      </div>
      <Notes marks={marks} />
    </DocumentCard>
  );
}
