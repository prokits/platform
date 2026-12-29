/**
 * Reads a terminal session written as text (a `console` block) into what was typed and what was printed.
 *
 *   learner@gull:~$ ls /etc/station        a prompt and a command
 *   station.conf                           output: every line with no prompt
 *   learner@gull:~$ sudo tee x <<EOF       a command that is not finished on its line...
 *   > wind=18                              ...goes on after the shell's "> "
 *   > EOF
 */
export type ConsoleLine =
  | { kind: "command"; who: string; path: string; sign: string; text: string }
  | { kind: "more"; text: string }
  | { kind: "output"; text: string };

// "learner@gull:~/work$ ls", "root@gull:~# ". A prompt with nothing after it is one waiting for a command.
const PROMPT = /^([a-z_][\w.-]*@[\w.-]+:)([^$#]*)([$#])(?: (.*))?$/;
// What a small container's shell prints: "/ # ls", "/etc $ ls". And bash with no settings: "bash-5.2# ls".
const BARE = /^(\/\S*|(?:ba|da)?sh-[\d.]+)( ?)([$#])(?: (.*))?$/;
// Fedora and Red Hat put theirs in brackets: "[learner@puffin ~]$ ls".
const BRACKETS = /^(\[[a-z_][\w.-]*@[\w.-]+ )([^\]]*)(\][$#])(?: (.*))?$/;

/** The word that ends a here-document, when the command opens one: EOF in `cat <<'EOF' > file`. */
const hereDocument = (text: string): string | undefined => /<<-?\s*(["']?)([A-Za-z_]\w*)\1/.exec(text)?.[2];

/** Whether bash would ask for more after this: a line that ends in a joining word or sign, or inside a quotation. */
function unfinished(text: string): boolean {
  if (/(?:\\|\||&&|\(|\{|(?:^|[\s;])(?:do|then|else))\s*$/.test(text)) return true;
  const bare = text.replace(/\\./g, "");
  const quoted = bare.replace(/'[^']*'|"[^"]*"/g, "");
  if (/['"]/.test(quoted)) return true;
  if (/^\s*(?:for|while|until)\b/.test(quoted)) return !/\bdone\b/.test(quoted);
  return /^\s*if\b/.test(quoted) && !/\bfi\b/.test(quoted);
}

export function readConsole(code: string): ConsoleLine[] {
  const lines: ConsoleLine[] = [];
  // The command being typed so far, while it is not finished.
  let typing: string | null = null;
  for (const line of code.split("\n")) {
    const prompt = PROMPT.exec(line) ?? BARE.exec(line) ?? BRACKETS.exec(line);
    if (prompt) {
      const text = prompt[4] ?? "";
      lines.push({ kind: "command", who: prompt[1], path: prompt[2], sign: prompt[3], text });
      typing = hereDocument(text) || unfinished(text) ? text : null;
    } else if (typing !== null && /^>( |$)/.test(line)) {
      const text = line.slice(2);
      lines.push({ kind: "more", text });
      const end = hereDocument(typing);
      const all: string = `${typing}\n${text}`;
      if (end) typing = text.trim() === end ? null : typing;
      else typing = unfinished(all) || hereDocument(text) ? all : null;
    } else {
      typing = null;
      lines.push({ kind: "output", text: line });
    }
  }
  return lines;
}

/**
 * What the copy button puts on the clipboard: the commands, without prompts and without output. Nothing for a session on
 * two computers, because one paste goes to one of them.
 */
export function commandsOf(lines: ConsoleLine[]): string {
  const hosts = new Set(lines.flatMap((line) => (line.kind === "command" ? (/@([\w-]+)/.exec(line.who)?.[1] ?? []) : [])));
  if (hosts.size > 1) return "";
  return lines.flatMap((line) => (line.kind === "output" || (line.kind === "command" && line.text === "") ? [] : [line.text])).join("\n");
}
