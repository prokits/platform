"use client";

import { Lightbulb } from "lucide-react";
import { Children, type ReactNode, isValidElement, useState } from "react";
import { Button } from "@/components/ui/button";

const NAMES = ["Where to look", "What to look for", "The step itself"];

/** Up to three hints, each more direct than the last, opened one at a time. */
export function Hints({ children }: { children: ReactNode }) {
  const hints = Children.toArray(children).filter(isValidElement);
  const [open, setOpen] = useState(0);
  return (
    <div className="not-prose flex flex-col items-start gap-3">
      {hints.slice(0, open).map((hint, i) => (
        <div key={i} className="rise-enter w-full rounded-xl bg-yellow-soft px-5 py-4">
          <p className="text-sm font-bold text-ink-2">{NAMES[NAMES.length - hints.length + i] ?? NAMES[i]}</p>
          <div className="mt-1 leading-relaxed text-pretty [&>*+p]:mt-3 [&>p+*]:mt-3 [&_code:not(pre_*)]:rounded-[0.35em] [&_code:not(pre_*)]:bg-surface [&_code:not(pre_*)]:px-[0.35em] [&_code:not(pre_*)]:py-[0.1em] [&_code:not(pre_*)]:font-mono [&_code:not(pre_*)]:text-[0.9em]">{hint}</div>
        </div>
      ))}
      {open < hints.length && (
        <Button variant="ghost" size="sm" onClick={() => setOpen(open + 1)} className="-ml-2">
          <Lightbulb className="size-4" /> {open === 0 ? "Give me a hint" : "Another hint"}
        </Button>
      )}
    </div>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
