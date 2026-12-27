import type { ReactNode } from "react";
import { FileText } from "lucide-react";
import { DocumentCard, type Mark, Typed } from "./document";

/** Part of a memo, an announcement, a licence or a court's ruling, set from its exact text. */
export function DocumentPage({ title, about, body, marks = [], caption, source }: { title: string; about?: string; body: string; marks?: Mark[]; caption?: ReactNode; source: string }) {
  return (
    <DocumentCard caption={caption} source={source}>
      <p className="flex flex-wrap items-center gap-x-2.5 border-b-2 border-line bg-sunken px-5 py-2.5 text-sm sm:px-7">
        <FileText className="size-4 text-ink-3" strokeWidth={2.25} aria-hidden />
        <span className="font-semibold">{title}</span>
        {about && <span className="ml-auto text-ink-3">{about}</span>}
      </p>
      <Typed text={body} marks={marks} />
    </DocumentCard>
  );
}
