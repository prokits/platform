"use client";

import { useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/*
 * rsync's search, on the first 48 characters of a readings file. The first checksum is rsync's own: two sums of 16 bits each,
 * which can be carried on from one place to the next without reading the window again. The second one decides whether a block
 * is really the same. rsync takes 128 bits for it, and here 32 will do. Nothing below is written in: it is all counted.
 */
const OLD = "time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa";
const SIZE = 8;
const COLUMNS = 24;

const changes = [
  { id: "front", label: "One character is added at the beginning", file: `#${OLD}` },
  { id: "middle", label: "One character is replaced", file: OLD.replace("temp_c", "temp_f") },
  { id: "end", label: "Some characters are added at the end", file: `${OLD},wave_m` },
] as const;
type Change = (typeof changes)[number]["id"];

const wrap = (n: number) => n & 0xffff;
const code = (text: string, at: number) => text.charCodeAt(at);

class Rolling {
  private a = 0;
  private b = 0;
  constructor(private readonly text: string, private at: number) {
    for (let i = 0; i < SIZE; i++) {
      this.a = wrap(this.a + code(text, at + i));
      this.b = wrap(this.b + (SIZE - i) * code(text, at + i));
    }
  }
  /** One character on: one goes out, one comes in, and the six in between are not looked at. */
  roll() {
    const out = code(this.text, this.at);
    this.a = wrap(this.a - out + code(this.text, this.at + SIZE));
    this.b = wrap(this.b - SIZE * out + this.a);
    this.at++;
  }
  get sum() {
    return [this.b, this.a].map((n) => n.toString(16).padStart(4, "0")).join("");
  }
}
const second = (text: string) => [...text].reduce((hash, c) => Math.imul(hash ^ c.charCodeAt(0), 0x01000193) >>> 0, 0x811c9dc5);

/** What desk sends to gull: both checksums of each of its blocks. */
const blocks = Array.from({ length: OLD.length / SIZE }, (_, i) => {
  const text = OLD.slice(i * SIZE, (i + 1) * SIZE);
  return { text, sum: new Rolling(text, 0).sum, second: second(text) };
});
const look = (sum: string, text: string) => blocks.findIndex((block) => block.sum === sum && block.second === second(text));

type Place = { at: number; sum: string; block: number };
/** Every place where the window stops. A block that is found moves it on by a whole block, and otherwise by one character. */
function slide(file: string): Place[] {
  const places: Place[] = [];
  let at = 0;
  let rolling: Rolling | null = null;
  while (at + SIZE <= file.length) {
    rolling ??= new Rolling(file, at);
    const { sum } = rolling;
    const block = look(sum, file.slice(at, at + SIZE));
    places.push({ at, sum, block });
    if (block >= 0) {
      at += SIZE;
      rolling = null;
    } else {
      if (at + SIZE < file.length) rolling.roll();
      at++;
    }
  }
  return places;
}
/** The same file cut at fixed places. */
const cut = (file: string): Place[] =>
  Array.from({ length: Math.ceil(file.length / SIZE) }, (_, i) => {
    const at = i * SIZE;
    const whole = at + SIZE <= file.length;
    const sum = whole ? new Rolling(file, at).sum : "";
    return { at, sum, block: whole ? look(sum, file.slice(at, at + SIZE)) : -1 };
  });

/** For each character the block that it was found in, or -1 if it has to be sent. */
const owners = (file: string, places: Place[]) => {
  const found = Array.from(file, () => -1);
  for (const { at, block } of places) if (block >= 0) found.fill(block, at, at + SIZE);
  return found;
};
const toSend = (file: string, places: Place[]) => owners(file, places).filter((block) => block < 0).length;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const tones = ["bg-accent-soft", "bg-violet-soft", "bg-green-soft", "bg-cyan-soft", "bg-pink-soft", "bg-yellow-soft"];
const grid = { gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` };
const cell = "grid h-8 place-items-center font-mono text-[0.8125rem] font-semibold sm:text-[0.9375rem]";

/** desk's file, cut into blocks, with the first checksum of each. */
function OldFile({ lit }: { lit: number }) {
  return (
    <div className="grid grid-cols-3 gap-y-2">
      {blocks.map(({ text, sum }, i) => (
        <div key={sum} className="px-px">
          <div className={cn("grid grid-cols-8 rounded-sm", tones[i], lit === i && "outline-2 outline-accent")}>
            {[...text].map((c, k) => <span key={k} className={cell}>{c}</span>)}
          </div>
          <p className="flex justify-between px-1 pt-0.5 text-xs text-ink-2">
            <strong>{i + 1}</strong>
            <span className="font-mono">{sum}</span>
          </p>
        </div>
      ))}
    </div>
  );
}

/** gull's file. `done` is how far the search has come: what lies before it is a block that desk has, or has to be sent. */
function NewFile({ file, found, done, at, cuts }: { file: string; found: number[]; done: number; at: number | null; cuts: boolean }) {
  return (
    <div className="grid gap-y-1.5" style={grid}>
      {[...file].map((c, i) => {
        const past = i < done;
        const inside = at !== null && i >= at && i < at + SIZE;
        const begins = cuts ? i % SIZE === 0 : past && (i === 0 || found[i] < 0 || found[i - 1] !== found[i]);
        const ends = cuts ? i % SIZE === SIZE - 1 || i === file.length - 1 : past && (i === done - 1 || found[i] < 0 || found[i + 1] !== found[i]);
        return (
          <span key={i} className={cn(begins && "pl-px", ends && "pr-px")}>
            <span className={cn(cell, past ? (found[i] < 0 ? "bg-orange text-bg" : tones[found[i]]) : "bg-sunken", begins && "rounded-l-sm", ends && "rounded-r-sm",
              inside && "border-y-2 border-accent", inside && i === at && "rounded-l-sm border-l-2", inside && i === at! + SIZE - 1 && "rounded-r-sm border-r-2")}>
              {c}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** Which parts of its file does gull not have to send? First cut at fixed places, as a guess, and then with a window that slides. */
export function SameBlocks() {
  const [change, setChange] = useState<Change>("front");
  const [guess, setGuess] = useState<number | null>(null);
  // Before the first move the file is shown cut at fixed places. Then this is the window's place in the list.
  const [step, setStep] = useState(-1);
  const [arrived, setArrived] = useState(false);

  const { file } = changes.find(({ id }) => id === change)!;
  const fixed = cut(file);
  const places = slide(file);
  const sliding = step >= 0;
  const ended = step >= places.length;
  const place = sliding && !ended ? places[step] : null;
  const back = new Set(fixed.map(({ block }) => block).filter((block) => block >= 0)).size;
  const numbers = places.filter(({ block }) => block >= 0).length;

  const begin = (next: Change) => {
    setChange(next);
    setGuess(null);
    setStep(-1);
  };
  const move = (to: number) => {
    setStep(to);
    if (to >= places.length && change === "front") setArrived(true);
  };

  const letter = place && (file[place.at] === "," ? "the comma" : `the character \`${file[place.at]}\``);
  const [cost, fixedCost] = [toSend(file, places), toSend(file, fixed)];
  const says =
    guess === null ? "Suppose that gull also cuts its new file into blocks of 8 characters. How many of the 6 blocks from desk does it find again? Choose a number."
    : !sliding ? `${guess === back ? "That is right: gull" : "No, gull"} finds ${back === 0 ? "none" : back} of the 6 blocks${back === 0 ? ", because every block has moved by one character" : ""}. It would have to send the orange characters: ${fixedCost === file.length ? "all" : `${fixedCost} of`} ${file.length}. Now let gull search with a window instead.`
    : ended ? `gull has reached the end of the file. It sends ${plural(cost, "character")} and the numbers of ${plural(numbers, "block")}. Without the window, it would ${cost === fixedCost ? "send the same" : `have to send ${plural(fixedCost, "character")}`}.`
    : place!.block < 0 ? `The checksum of this window is \`${place!.sum}\`. desk has no block with this checksum. So gull sends ${letter}, and the window moves by one character.`
    : `The checksum \`${place!.sum}\` belongs to block ${place!.block + 1} from desk, and the second checksum is the same too. So gull only sends the number ${place!.block + 1}, and the window moves by a whole block.`;

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={arrived} hint="Choose “One character is added at the beginning”, make a guess, and let gull search until the end of the file." />
      <Stage title="Search for blocks" aspect="auto" backdrop="plain" controlColumns={1}
        status={ended ? { tone: "green", text: `Sent: ${cost} of ${file.length}` } : null}
        onReset={guess === null ? undefined : () => begin(change)}
        readouts={<div role="status" className="min-h-[9.5rem] px-4 py-3.5 text-[0.9375rem] leading-relaxed sm:min-h-[6.5rem] sm:px-5"><CodeText text={says} /></div>}
        controls={
          <div className="grid gap-4">
            <div role="group" aria-label="Number of blocks that gull finds" className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span aria-hidden className="text-sm font-bold">Your guess</span>
              <div className="flex gap-1.5">
                {Array.from({ length: blocks.length + 1 }, (_, n) => (
                  <button key={n} type="button" aria-pressed={guess === n} onClick={() => guess === null && setGuess(n)}
                    className={cn("tabular h-10 w-9 rounded-md border-2 text-sm font-bold", guess === n ? "border-accent bg-accent-soft text-ink" : guess === null ? "border-line-strong text-ink-2 hover:text-ink" : "border-line text-ink-4")}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button size="sm" className="h-10" variant="primary" disabled={guess === null || ended} onClick={() => move(step + 1)}>Next position</Button>
              <Button size="sm" className="h-10" disabled={guess === null || ended} onClick={() => move(places.length)}>Go to the end</Button>
            </div>
            <div role="group" aria-label="What is different in the new file" className="grid gap-1.5 border-t-2 border-line pt-4">
              <p aria-hidden className="text-sm font-bold">What is different in the new file</p>
              <div className="flex flex-wrap gap-1.5">
                {changes.map(({ id, label }) => (
                  <button key={id} type="button" aria-pressed={id === change} onClick={() => begin(id)}
                    className={cn("min-h-10 rounded-md border-2 px-2.5 py-1.5 text-sm font-semibold", id === change ? "border-accent bg-accent-soft text-ink" : "border-line-strong text-ink-2 hover:text-ink")}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        }>
        <div className="grid gap-2 px-3 pt-3.5 pb-4 sm:px-5">
          <p className="text-sm font-bold">desk: the old file in blocks of 8 characters, with their checksums</p>
          <OldFile lit={place ? place.block : -1} />
          <p className="pt-2 text-sm font-bold">gull: the new file</p>
          <NewFile file={file} cuts={guess !== null && !sliding} found={owners(file, sliding ? places.slice(0, step) : fixed)}
            done={guess === null ? 0 : !sliding || ended ? file.length : place!.at} at={place ? place.at : null} />
        </div>
      </Stage>
    </div>
  );
}
