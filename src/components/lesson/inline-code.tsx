import type { ReactNode } from "react";

/**
 * Code within a sentence. A line may break between its words but not at a hyphen inside one: `stty -echo` is not `stty -` and
 * `echo`, and `rw-r--r--` is one thing. A word of more than 24 characters may break, since it may not fit on a phone.
 */
export function InlineCode({ children, className }: { children?: ReactNode; className?: string }) {
  if (typeof children !== "string" || !children.includes("-")) return <code className={className}>{children}</code>;
  return (
    <code className={className}>
      {children.split(/(\S+)/).map((word, i) =>
        word.includes("-") && word.length <= 24 ? <span key={i} className="whitespace-nowrap">{word}</span> : word,
      )}
    </code>
  );
}
