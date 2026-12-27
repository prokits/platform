import { Fragment } from "react";
import { cn } from "@/lib/cn";
import { commandsOf, readConsole } from "./console";
import { CopyCommands } from "./copy-commands";

/**
 * A line that may wrap, but not after a hyphen, where a browser likes to: `-w10` is not `-` and `w10`, nor is a date two
 * halves. A long row of data may break after its commas.
 */
function Line({ text }: { text: string }) {
  return text.split(/(\S*-\S*)/).map((word, i) => {
    if (i % 2 === 0) return word;
    const pieces = word.length > 24 ? word.split(/(?<=,)/) : [word];
    return pieces.map((piece, j) => (
      <Fragment key={`${i} ${j}`}>
        {j > 0 && <wbr />}
        {piece.length > 24 ? piece : <span className="whitespace-nowrap">{piece}</span>}
      </Fragment>
    ));
  });
}

/**
 * A terminal session: what was typed stands out from what the machine printed. The prompts have the colours Debian's
 * bash gives them (green for who and where, blue for the directory), and root's are red.
 *
 * Long lines wrap, as they do in a terminal. Output set in columns would lose them that way, so it scrolls instead.
 */
export function ConsoleBlock({ code }: { code: string }) {
  const lines = readConsole(code);
  const commands = commandsOf(lines);
  const columns = lines.filter((line) => line.kind === "output" && /\S( {2,}|\t)\S/.test(line.text)).length > 1;
  return (
    <div className="not-prose flex items-start rounded-lg bg-sunken font-mono text-[0.875rem] leading-[1.7]" data-console>
      <pre tabIndex={0} className={cn("scroll-quiet min-w-0 flex-1 overflow-x-auto rounded-lg px-5 py-4 [tab-size:8] focus-visible:outline-offset-2", !columns && "wrap-anywhere whitespace-pre-wrap")}>
        <code>
          {lines.map((line, i) => {
            const end = i < lines.length - 1 ? "\n" : "";
            if (line.kind === "output") {
              return (
                <span key={i} className={line.text === "[...]" ? "text-ink-3" : "text-ink-2"}>
                  <Line text={line.text} />
                  {end}
                </span>
              );
            }
            const typed = <span className="font-semibold text-ink"><Line text={line.text} /></span>;
            if (line.kind === "more") {
              return (
                <span key={i}>
                  <span className="select-none text-ink-3">{"> "}</span>
                  {typed}
                  {end}
                </span>
              );
            }
            const root = line.sign.endsWith("#");
            return (
              <span key={i}>
                <span className="select-none">
                  <span className={root ? "text-red" : "text-green"}>{line.who}</span>
                  <span className="text-blue">{line.path}</span>
                  <span className={cn(root ? "text-red" : "text-ink-3")}>{line.sign} </span>
                </span>
                {typed}
                {end}
              </span>
            );
          })}
        </code>
      </pre>
      {commands && <CopyCommands text={commands} many={commands.includes("\n")} />}
    </div>
  );
}
