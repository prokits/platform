/*
 * A small model of a repository: the text of /srv/team/on-call.txt, cut into pieces that are kept under their checksums. restic
 * cuts after about a megabyte, where a checksum over the last few bytes comes out right. Here the cut comes behind each space,
 * so that a person can see why a place in the text decides it.
 */
export const MONDAY = "On call until 10 January: amara. Then: tomas.";
export const TUESDAY = `#${MONDAY}`;

/** After every eighth character, whatever stands there. */
export const fixed = (text: string): string[] => text.match(/[^]{1,8}/g) ?? [];
/** Behind each space, wherever that is. */
export const bySense = (text: string): string[] => text.match(/\S+\s*/g) ?? [];

/** The first four digits of what `printf %s PIECE | sha256sum` prints. */
const names: Record<string, string> = {
  "On call ": "8b92", "until 10": "3211", " January": "23d8", ": amara.": "3afb", " Then: t": "bb69", "omas.": "c567",
  "#On call": "da41", " until 1": "be0f", "0 Januar": "1a24", "y: amara": "3725", ". Then: ": "b0ec", "tomas.": "205a",
  "On ": "b2f5", "call ": "febd", "until ": "fc1a", "10 ": "2315", "January: ": "370f", "amara. ": "ab0c", "Then: ": "f850",
  "#On ": "49e3",
};
export const nameOf = (piece: string): string => names[piece] ?? "????";

export type Snapshot = { day: string; files: { name: string; pieces: string[] }[] };

const day = (name: string, cut: (text: string) => string[], ...files: [string, string][]): Snapshot => ({
  day: name,
  files: files.map(([file, text]) => ({ name: file, pieces: cut(text) })),
});

export type Round = {
  title: string;
  before: Snapshot[];
  /** The snapshot that is made in this round, or the day that is forgotten. */
  next?: Snapshot;
  forget?: string;
  ask: string;
  choices: number[];
  tell: (guess: number, right: number) => string;
};

const verdict = (guess: number, right: number) => (guess === right ? "That is right. " : `Your guess was ${guess}, but the answer is ${right === 0 ? "none" : right}. `);

export const rounds: Round[] = [
  {
    title: "Cut every 8 characters",
    before: [day("Monday", fixed, ["on-call.txt", MONDAY])],
    next: day("Tuesday", fixed, ["on-call.txt", TUESDAY]),
    ask: "In this round, the backup program cuts the file after every 8 characters. On Tuesday somebody types a `#` at the front of the file. How many of Tuesday's 6 pieces are new and have to be sent to desk?",
    choices: [0, 1, 3, 6],
    tell: (guess, right) => `${verdict(guess, right)}The \`#\` moves all the other characters one place to the right, so every piece now contains different text and has a different checksum. One new character makes the whole file new.`,
  },
  {
    title: "Cut after each space",
    before: [day("Monday", bySense, ["on-call.txt", MONDAY])],
    next: day("Tuesday", bySense, ["on-call.txt", TUESDAY]),
    ask: "These are the same two files, but now the program cuts after each space. This means that the contents of the file decide where the cuts are. How many of Tuesday's 8 pieces are new?",
    choices: [0, 1, 4, 8],
    tell: (guess, right) => `${verdict(guess, right)}The spaces move to the right together with the text, so the cuts are still between the same words. Only the first piece, which contains the \`#\`, has a new checksum. This is why restic lets the contents decide where to cut.`,
  },
  {
    title: "The same file twice",
    before: [day("Monday", bySense, ["on-call.txt", MONDAY]), day("Tuesday", bySense, ["on-call.txt", TUESDAY])],
    next: day("Wednesday", bySense, ["on-call.txt", TUESDAY], ["copy.txt", TUESDAY]),
    ask: "On Wednesday somebody makes a copy of the file with the name `copy.txt`. Wednesday's snapshot contains two files with 16 pieces in all. How many of these pieces are new?",
    choices: [0, 1, 8, 16],
    tell: (guess, right) => `${verdict(guess, right)}The name of a piece is the checksum of its contents, and the name of the file makes no difference. desk already has all of these pieces, so the program does not send them again.`,
  },
  {
    title: "Remove a snapshot",
    before: [
      day("Monday", bySense, ["on-call.txt", MONDAY]),
      day("Tuesday", bySense, ["on-call.txt", TUESDAY]),
      day("Wednesday", bySense, ["on-call.txt", TUESDAY], ["copy.txt", TUESDAY]),
    ],
    forget: "Monday",
    ask: "desk stores 9 different pieces for these three snapshots. You no longer need Monday's snapshot and remove it. How many of the 9 pieces can be deleted?",
    choices: [0, 1, 8, 9],
    tell: (guess, right) => `${verdict(guess, right)}Tuesday and Wednesday still need the other 8 pieces. You can remove any snapshot, and the snapshots that remain are still complete.`,
  },
];

export const piecesOf = (snapshots: Snapshot[]): string[] => [...new Set(snapshots.flatMap(({ files }) => files.flatMap(({ pieces }) => pieces)))];

/** The pieces that a round adds to desk, or those that nobody needs after it. */
export function changed(round: Round): string[] {
  const { before, next, forget } = round;
  if (next) return piecesOf([next]).filter((piece) => !piecesOf(before).includes(piece));
  const needed = piecesOf(before.filter(({ day }) => day !== forget));
  return piecesOf(before).filter((piece) => !needed.includes(piece));
}
