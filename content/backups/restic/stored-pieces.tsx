"use client";

import { useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { changed, nameOf, piecesOf, rounds, type Snapshot } from "./cuts";

type Tone = "waiting" | "known" | "new" | "gone";
const tones: Record<Tone, string> = {
  waiting: "bg-sunken text-ink",
  known: "bg-accent-soft text-ink",
  new: "bg-orange text-bg",
  gone: "bg-sunken text-ink-3 line-through",
};

/** A piece as gull has it: its text, and under it the name that it gets on desk. */
function Piece({ text, tone }: { text: string; tone: Tone }) {
  return (
    <li className={cn("rounded-sm px-1 pt-0.5 pb-1 font-mono leading-tight", tones[tone])}>
      <span className="block text-[0.8125rem] font-semibold whitespace-pre sm:text-[0.9375rem]">{text}</span>
      <span aria-hidden={tone === "waiting"} className={cn("block text-[0.6875rem]", tone === "waiting" && "invisible")}>{nameOf(text)}</span>
    </li>
  );
}

function Day({ snapshot, tone, note }: { snapshot: Snapshot; tone: (piece: string) => Tone; note?: string }) {
  return (
    <section className="grid gap-1 sm:grid-cols-[6.5rem_1fr] sm:gap-x-3">
      <h4 className="text-sm font-bold sm:pt-1">
        {snapshot.day}
        {note && <span className="font-semibold text-ink-2 sm:block"> {note}</span>}
      </h4>
      <div className="grid gap-1.5">
        {snapshot.files.map(({ name, pieces }) => (
          <div key={name}>
            {snapshot.files.length > 1 && <p className="font-mono text-xs text-ink-2">{name}</p>}
            <ul aria-label={`${snapshot.day}, ${name}`} className="flex flex-wrap gap-0.5">
              {pieces.map((text, i) => <Piece key={i} text={text} tone={tone(text)} />)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Which pieces reach desk, and which may go again? Four rounds with one small file, each with a guess first. */
export function StoredPieces() {
  const [at, setAt] = useState(0);
  const [guess, setGuess] = useState<number | null>(null);
  const [arrived, setArrived] = useState(false);

  const round = rounds[at];
  const answered = guess !== null;
  const last = at === rounds.length - 1;
  const moved = changed(round);
  const kept = piecesOf(round.before);
  const stored = answered ? (round.next ? [...kept, ...moved] : kept) : kept;

  const go = (to: number) => {
    setAt(to);
    setGuess(null);
  };
  const answer = (n: number) => {
    if (answered) return;
    setGuess(n);
    if (last) setArrived(true);
  };
  const before = (piece: string): Tone => (answered && round.forget && moved.includes(piece) ? "gone" : "known");
  const after = (piece: string): Tone => (!answered ? "waiting" : moved.includes(piece) ? "new" : "known");

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={arrived} hint="Answer the question in each of the four rounds." />
      <Stage title={round.title} aspect="auto" backdrop="plain" controlColumns={1}
        status={{ tone: answered ? "green" : "ink", text: `${at + 1} of ${rounds.length}` }}
        onReset={at === 0 && !answered ? undefined : () => go(0)}
        caption="This is a small model. The pieces of restic are much larger, 1 MiB on average. The four characters under each piece are the beginning of its SHA-256 checksum."
        readouts={
          <div role="status" className="min-h-[12rem] px-4 py-3.5 text-[0.9375rem] leading-relaxed sm:min-h-[7.75rem] sm:px-5">
            <CodeText text={answered ? round.tell(guess, moved.length) : round.ask} />
          </div>
        }
        controls={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div role="group" aria-label={round.forget ? "Pieces that can be deleted" : "Pieces that are new"} className="flex items-center gap-1.5">
              <span aria-hidden className="mr-1.5 text-sm font-bold">Your guess</span>
              {round.choices.map((n) => (
                <button key={n} type="button" aria-pressed={guess === n} onClick={() => answer(n)}
                  className={cn("tabular h-10 w-11 rounded-md border-2 text-sm font-bold", guess === n ? "border-accent bg-accent-soft text-ink" : answered ? "border-line text-ink-4" : "border-line-strong text-ink-2 hover:text-ink")}>
                  {n}
                </button>
              ))}
            </div>
            <Button size="sm" className="h-10" variant="primary" disabled={!answered} onClick={() => go(last ? 0 : at + 1)}>{last ? "Start again" : "Next round"}</Button>
          </div>
        }>
        <div className="grid gap-3.5 px-3 pt-3.5 pb-4 sm:px-5">
          {round.before.map((snapshot) => (
            <Day key={snapshot.day} snapshot={snapshot} tone={snapshot.day === round.forget && answered ? (piece) => (moved.includes(piece) ? "gone" : "waiting") : before}
              note={snapshot.day === round.forget && answered ? "removed" : undefined} />
          ))}
          {round.next && <Day snapshot={round.next} tone={after} />}
          <section className="grid gap-1.5 border-t-2 border-line pt-3">
            <h4 className="text-sm font-bold">desk stores {answered && round.forget ? stored.length - moved.length : stored.length} pieces, each of them once</h4>
            <ul aria-label="Pieces on desk" className="flex flex-wrap gap-1">
              {stored.map((piece) => {
                const tone = !moved.includes(piece) || !answered ? "known" : round.forget ? "gone" : "new";
                return <li key={piece} className={cn("rounded-sm px-1.5 py-1 font-mono text-xs font-semibold", tones[tone])}>{nameOf(piece)}</li>;
              })}
            </ul>
          </section>
        </div>
      </Stage>
    </div>
  );
}
