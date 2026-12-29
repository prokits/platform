import type { ReactNode } from "react";

/**
 * Code that a line may break between its words but not at a hyphen inside one: `stty -echo` is not `stty -` and `echo`, and
 * `rw-r--r--` is one thing. A word of more than 24 characters may break, since it may not fit on a phone.
 */
export function WholeWords({ text }: { text: string }) {
  if (!text.includes("-")) return text;
  return text.split(/(\S+)/).map((word, i) =>
    word.includes("-") && word.length <= 24 ? <span key={i} className="whitespace-nowrap">{word}</span> : word,
  );
}

/** Code within a sentence of a lesson. */
export function InlineCode({ children, className }: { children?: ReactNode; className?: string }) {
  return <code className={className}>{typeof children === "string" ? <WholeWords text={children} /> : children}</code>;
}
