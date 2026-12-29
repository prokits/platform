/** The part of bash's line editor (readline, with its usual Emacs keys) that the drill needs. */

export type Line = {
  text: string;
  /** Where the cursor is: 0 is before the first letter. */
  at: number;
  /** What the last cutting keys took, for Ctrl+Y. */
  cut: string;
  /** Whether the last key was a cutting key: cuts in a row are kept as one piece. */
  cutting?: boolean;
};

export type Key =
  | { type: "text"; text: string }
  | { type: "left" | "right" | "home" | "end" | "wordLeft" | "wordRight" | "backspace" | "delete" | "cutWord" | "cutArgument" | "cutStart" | "cutEnd" | "paste" };

export const line = (text: string): Line => ({ text, at: text.length, cut: "" });

const LETTER = /[\p{L}\p{N}]/u;

/** Alt+B and Alt+F stop at the edges of runs of letters and digits, so /etc/station holds two words. */
function wordLeft({ text, at }: Line): number {
  while (at > 0 && !LETTER.test(text[at - 1])) at--;
  while (at > 0 && LETTER.test(text[at - 1])) at--;
  return at;
}
function wordRight({ text, at }: Line): number {
  while (at < text.length && !LETTER.test(text[at])) at++;
  while (at < text.length && LETTER.test(text[at])) at++;
  return at;
}
/** Ctrl+W goes by spaces: the whole of /etc/station is one word to it. */
function argumentLeft({ text, at }: Line): number {
  while (at > 0 && text[at - 1] === " ") at--;
  while (at > 0 && text[at - 1] !== " ") at--;
  return at;
}

function cut(now: Line, from: number, to: number): Line {
  if (from === to) return now;
  const piece = now.text.slice(from, to);
  const kept = !now.cutting ? piece : from < now.at ? piece + now.cut : now.cut + piece;
  return { text: now.text.slice(0, from) + now.text.slice(to), at: from, cut: kept, cutting: true };
}

export function press(line: Line, key: Key): Line {
  const now = { ...line, cutting: false };
  const { text, at } = now;
  switch (key.type) {
    case "text":
      return { ...now, text: text.slice(0, at) + key.text + text.slice(at), at: at + key.text.length };
    case "left":
      return { ...now, at: Math.max(0, at - 1) };
    case "right":
      return { ...now, at: Math.min(text.length, at + 1) };
    case "home":
      return { ...now, at: 0 };
    case "end":
      return { ...now, at: text.length };
    case "wordLeft":
      return { ...now, at: wordLeft(now) };
    case "wordRight":
      return { ...now, at: wordRight(now) };
    case "backspace":
      return at === 0 ? now : { ...now, text: text.slice(0, at - 1) + text.slice(at), at: at - 1 };
    case "delete":
      return { ...now, text: text.slice(0, at) + text.slice(at + 1) };
    case "paste":
      return press(now, { type: "text", text: now.cut });
    case "cutWord":
      return cut(line, wordLeft(now), at);
    case "cutArgument":
      return cut(line, argumentLeft(now), at);
    case "cutStart":
      return cut(line, 0, at);
    case "cutEnd":
      return cut(line, at, text.length);
  }
}

export type Drill = {
  /** What is on the line, and what should be. */
  from: string;
  to: string;
  why: string;
  /** A short way to do it. Its number of keys is the mark to beat. */
  best: { keys: Key[]; say: string };
};

const typed = (text: string): Key[] => [...text].map((letter) => ({ type: "text", text: letter }));

export const DRILLS: Drill[] = [
  {
    from: "sl -lh /var/lib/station/readings",
    to: "ls -lh /var/lib/station/readings",
    why: "You typed `sl` instead of `ls`, at the start of a long line.",
    best: { keys: [{ type: "home" }, { type: "delete" }, { type: "delete" }, ...typed("ls")], say: "`Ctrl+A` takes you to the start of the line. Press `Delete` twice to remove `sl`, and type `ls`." },
  },
  {
    from: "ls -l /var/lib/station/readings",
    to: "ls -l /etc",
    why: "The command is right, but the directory is wrong.",
    best: { keys: [{ type: "cutArgument" }, ...typed("/etc")], say: "`Ctrl+W` removes everything back to the last space, which is the whole path. Then type `/etc`." },
  },
  {
    from: "ls -l --human-readable /etc/station",
    to: "ls -l /etc/station",
    why: "There is an option too many in the middle of the line.",
    best: {
      keys: [{ type: "wordLeft" }, { type: "wordLeft" }, { type: "left" }, { type: "cutArgument" }],
      say: "Press `Alt+B` twice to go back over the words `station` and `etc`, and `Left` once to go back over the slash. Then `Ctrl+W` removes the option in front of the cursor.",
    },
  },
  {
    from: "cat /var/lib/station/readings/2026-12-08.csv",
    to: "",
    why: "You do not want to run this line at all.",
    best: { keys: [{ type: "cutStart" }], say: "`Ctrl+U` removes everything from the cursor back to the start of the line. If you change your mind, `Ctrl+Y` brings it back." },
  },
];

/** For the count: a pasted or predicted word arrives in one piece, but each letter is a key. */
export const weight = (key: Key): number => (key.type === "text" ? [...key.text].length : 1);
