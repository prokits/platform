import type { ReactNode } from "react";

/** Code within a sentence. A line may break between its words but never inside an option: `stty -echo` is not `stty -` and `echo`. */
export function InlineCode({ children, className }: { children?: ReactNode; className?: string }) {
  if (typeof children !== "string" || !/(^|\s)-/.test(children)) return <code className={className}>{children}</code>;
  return (
    <code className={className}>
      {children.split(/((?:^|(?<=\s))-\S{1,24}(?!\S))/).map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part))}
    </code>
  );
}
