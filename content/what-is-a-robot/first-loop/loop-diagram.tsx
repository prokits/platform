import { CornerDownRight, CornerLeftUp, Search } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type RowProps = {
  /** The lines of code this row is about, as written, leading spaces included. */
  code: string[];
  /** The small icon beside the note. */
  icon: ReactNode;
  /** What Python does with these lines. */
  children: ReactNode;
  /** The lines are the loop's indented lines: mark them with a bar down the side. */
  body?: boolean;
};

function Row({ code, icon, children, body = false }: RowProps) {
  return (
    <div className="grid grid-cols-1 gap-x-5 gap-y-1.5 px-4 py-3 sm:grid-cols-[17rem_1fr] sm:items-center sm:px-5">
      <pre className={cn("m-0 overflow-x-auto font-mono text-[0.875rem] leading-[1.7] text-ink", body && "border-l-[3px] border-accent")}>
        {code.join("\n")}
      </pre>
      <p className="m-0 flex items-start gap-2 text-[0.9375rem] leading-snug text-ink-2">
        <span aria-hidden className={cn("mt-0.5 shrink-0", body ? "text-accent" : "text-ink-3")}>
          {icon}
        </span>
        <span>{children}</span>
      </p>
    </div>
  );
}

/**
 * How Python runs a `while` loop with a condition, drawn on a four-line program: the check, the indented
 * lines that repeat, and the line the program goes on to when the check fails.
 */
export function LoopDiagram() {
  return (
    <figure
      className="not-prose my-0"
      aria-label="A four-line program with notes. Line 1, while robot.range() < 1.0: Python checks whether the wall is closer than 1.0 m. Lines 2 and 3, indented: if it is, these lines run, then Python goes back up and checks again. Line 4, not indented: if it is not, Python skips to this line and carries on."
    >
      <div className="divide-y-2 divide-line rounded-xl border-2 border-line bg-surface">
        <Row code={["while robot.range() < 1.0:"]} icon={<Search size={18} strokeWidth={2.25} />}>
          <strong className="font-bold text-ink">Check.</strong> Is the wall closer than 1.0 m?
        </Row>
        <Row code={["    robot.wheels(-0.5, -0.5)", "    sleep(0.05)"]} icon={<CornerLeftUp size={18} strokeWidth={2.25} />} body>
          <strong className="font-bold text-ink">True:</strong> run the indented lines, then go back up and check again.
        </Row>
        <Row code={["robot.stop()"]} icon={<CornerDownRight size={18} strokeWidth={2.25} />}>
          <strong className="font-bold text-ink">False:</strong> skip to the first line that is not indented, and carry on.
        </Row>
      </div>
    </figure>
  );
}
