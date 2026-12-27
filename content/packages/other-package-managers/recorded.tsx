import { cn } from "@/lib/cn";
import { others } from "./recordings";

type Part = { prompt: string; command: string; output: string[] };

/** A recording in parts: each command, with what it printed. A command stands after "# " or after gull's prompt. */
function partsOf(text: string): Part[] {
  const parts: Part[] = [];
  for (const line of text.split("\n")) {
    const typed = /^(learner@gull:~\$|#) (.*)$/.exec(line);
    if (typed) parts.push({ prompt: typed[1], command: typed[2], output: [] });
    else parts.at(-1)?.output.push(line);
  }
  return parts;
}

/**
 * A session from another distribution, where there is nothing but root's "#" for a prompt. The command wraps, and output
 * that is set in columns scrolls.
 */
export function Recorded({ name, text = name && others[name], className }: { name?: keyof typeof others; text?: string; className?: string }) {
  return (
    <div tabIndex={0} role="group" aria-label="Recorded session" className={cn("not-prose scroll-quiet overflow-x-auto rounded-lg bg-sunken px-4 py-3.5 font-mono text-[0.8125rem] leading-[1.65] sm:px-5", className)}>
      {partsOf(text ?? "").map(({ prompt, command, output }, i) => {
        const columns = output.filter((line) => /\S( {2,}|\t)\S/.test(line)).length > 1;
        return (
          <div key={i} className={cn(i > 0 && "mt-2.5")}>
            <p className="sticky left-0 wrap-anywhere">
              <span className={cn("select-none", prompt === "#" ? "text-red" : "text-green")}>{prompt} </span>
              <span className="font-semibold text-ink">{command}</span>
            </p>
            <pre className={cn("text-ink-2 [tab-size:3]", columns ? "w-max" : "wrap-anywhere whitespace-pre-wrap")}>
              {output.map((line, j) => (
                <span key={j} className={cn(line === "[...]" && "text-ink-3")}>
                  {line}
                  {j < output.length - 1 && "\n"}
                </span>
              ))}
            </pre>
          </div>
        );
      })}
    </div>
  );
}
