"use client";

import { useEffect, useState } from "react";
import { useGate } from "@/components/lesson";
import { Block, Words } from "@/components/linux/history/scene";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/*
 * A filesystem that never writes over a block in use: one top, a tree block for each of two files, two blocks of content
 * for each file. A version is the seven places on the disk where these lie. Index 0 is the top, 1 and 2 are the tree
 * blocks, 3 to 6 the content.
 */
type Version = readonly number[];
type State = { now: Version; kept: Version | null; fresh: readonly number[]; said: string };

const PLACES = 18;
const files = ["2026-12-24.csv", "2026-12-25.csv"];
const above = [-1, 0, 0, 1, 1, 2, 2];
const at = [{ x: 180, y: 34 }, { x: 90, y: 108 }, { x: 270, y: 108 }, ...[45, 135, 225, 315].map((x) => ({ x, y: 182 }))];
const START: State = {
  now: [1, 2, 3, 4, 5, 6, 7],
  kept: null,
  fresh: [],
  said: "Each number is a place on the disk. The top knows where the tree blocks are, and a tree block knows where the content of its file is.",
};

const list = (places: readonly number[]) => (places.length < 2 ? places.join("") : `${places.slice(0, -1).join(", ")} and ${places[places.length - 1]}`);

/** New content goes to the next free place. What leads to it has to name that place, so it is written anew as well. */
function change({ now, kept, fresh }: State, content: number): State {
  const next: number[] = [...now];
  const written: number[] = [];
  let place = fresh.length ? fresh[fresh.length - 1] : 7;
  for (let i = content; i >= 0; i = above[i]) {
    do place = (place % PLACES) + 1;
    while (now.includes(place) || kept?.includes(place) || written.includes(place));
    next[i] = place;
    written.push(place);
  }
  const old = now.filter((p) => !next.includes(p)).reverse();
  const stay = old.filter((p) => kept?.includes(p));
  const free = old.filter((p) => !kept?.includes(p));
  const [first, second, top] = written;
  const after = [
    stay.length && `${list(stay)} ${stay.length > 1 ? "stay" : "stays"}, because the snapshot leads there.`,
    free.length && `${list(free)} ${free.length > 1 ? "are" : "is"} free again.`,
  ].filter(Boolean);
  return { now: next, kept, fresh: written, said: `The new content is in ${first}. The tree block has to name that place, so it was written anew too, in ${second}, and the top in ${top}. ${after.join(" ")}` };
}

function snapshot(state: State): State {
  const { now, kept } = state;
  if (!kept) return { ...state, kept: now, fresh: [], said: `The snapshot holds on to the top in ${now[0]}, and with it to all that this top leads to. No content was copied.` };
  const free = kept.filter((p) => !now.includes(p));
  return { ...state, kept: null, fresh: [], said: free.length ? `Nothing leads to ${list(free)} any more. Only now ${free.length > 1 ? "are they" : "is it"} free.` : "The snapshot is gone. It had no block of its own." };
}

type Whose = "now" | "kept" | "both";
const whose = ({ now, kept }: State, place: number): Whose | undefined =>
  now.includes(place) ? (kept?.includes(place) ? "both" : "now") : kept?.includes(place) ? "kept" : undefined;
const looks: Record<Whose, { face: string; edge: string; ink: string; tile: string; name: string }> = {
  now: { face: "var(--accent)", edge: "var(--accent-edge)", ink: "var(--on-accent)", tile: "bg-accent text-on-accent", name: "Now" },
  both: { face: "var(--line-strong)", edge: "var(--ink-4)", ink: "var(--ink)", tile: "bg-line-strong text-ink", name: "Both" },
  kept: { face: "var(--violet)", edge: "var(--ink-3)", ink: "var(--bg)", tile: "bg-violet text-bg", name: "Only the snapshot" },
};
const ring = "outline-2 outline-offset-1 outline-ink";

function Tree({ state, choose }: { state: State; choose: (content: number) => void }) {
  const { now, kept, fresh } = state;
  // Two versions of a block stand side by side, one that both share stands in the middle.
  const x = (i: number, place: number) => at[i].x + (!kept || kept[i] === now[i] ? 0 : place === now[i] ? -21 : 21);
  const lines = above.flatMap((up, i) =>
    up < 0 ? [] : [now, ...(kept ? [kept] : [])].map((v) => ({ id: `${v[up]}-${v[i]}`, from: x(up, v[up]), to: x(i, v[i]), up, i, tone: whose(state, v[up]) ?? "now" })));
  return (
    <svg aria-hidden viewBox="0 0 360 236" className="mx-auto w-full max-w-[470px]">
      {[...new Map(lines.map((line) => [line.id, line])).values()].map(({ id, from, to, up, i, tone }) => (
        <line key={id} x1={from} y1={at[up].y + 32} x2={to} y2={at[i].y} strokeWidth={3} strokeLinecap="round"
          stroke={tone === "both" ? "var(--ink-4)" : tone === "now" ? "var(--accent)" : "var(--violet)"} />
      ))}
      <Words lines={["Top"]} x={8} y={at[0].y + 14} size={13} fill="var(--ink-2)" anchor="start" />
      <Words lines={["Tree"]} x={8} y={at[1].y + 14} size={13} fill="var(--ink-2)" anchor="start" />
      {files.map((name, i) => <Words key={name} lines={[name]} x={[90, 270][i]} y={226} size={13} fill="var(--ink)" mono />)}
      {!kept || kept[0] === now[0]
        ? <Words lines={[kept ? "now and snapshot" : "now"]} x={180} y={20} size={13} fill="var(--ink)" />
        : <><Words lines={["now"]} x={155} y={20} size={13} fill="var(--accent)" anchor="end" /><Words lines={["snapshot"]} x={205} y={20} size={13} fill="var(--violet)" anchor="start" /></>}
      {at.flatMap(({ y }, i) => [...new Set([now[i], ...(kept ? [kept[i]] : [])])].map((place) => {
        const look = looks[whose(state, place) ?? "now"];
        const left = x(i, place) - 19;
        return (
          <g key={place} onClick={i > 2 && now[i] === place ? () => choose(i) : undefined} className={cn(i > 2 && now[i] === place && "cursor-pointer")}>
            {fresh.includes(place) && <rect x={left - 3.5} y={y - 3.5} width={45} height={39} rx={10} fill="none" stroke="var(--ink)" strokeWidth={2} />}
            <Block x={left} y={y} w={38} h={28} r={7} depth={4} shadow={false} face={look.face} edge={look.edge}>
              <Words lines={[String(place)]} x={left + 19} y={y + 14.5} size={14} fill={look.ink} />
            </Block>
          </g>
        );
      }))}
    </svg>
  );
}

/** Change content and see which blocks are new. Take a snapshot and see which of the old ones stay. */
export function TreeOfBlocks() {
  const [state, setState] = useState(START);
  const { now, kept, fresh, said } = state;
  const gate = useGate({ hint: "Take a snapshot, then change a block." });
  const reached = kept !== null && kept.some((place) => !now.includes(place));
  useEffect(() => {
    if (reached && !gate.passed) gate.pass();
  }, [reached, gate]);
  const choose = (content: number) => setState((old) => change(old, content));

  return (
    <div data-enter-passthrough>
      <Stage
        title="Where a change goes"
        aspect="auto"
        backdrop="plain"
        onReset={() => setState(START)}
        caption="Drawn small. A real tree block has room for hundreds of entries, and Btrfs writes the tree once for all changes of some seconds. A snapshot also gets a copy of the top block."
        readouts={
          <div className="grid gap-3 px-4 py-4 sm:px-5">
            <p role="status" className="min-h-[7.5em] text-[0.9375rem] leading-normal sm:min-h-[4.5em]">{said}</p>
            <div className="grid grid-cols-9 gap-1.5" role="img" aria-label={`The disk: ${now.length} places in use now, ${kept ? kept.filter((p) => !now.includes(p)).length : 0} only for the snapshot, of ${PLACES}`}>
              {Array.from({ length: PLACES }, (_, i) => i + 1).map((place) => {
                const user = whose(state, place);
                return <span key={place} className={cn("tabular grid h-7 place-items-center rounded-xs text-[13px] font-bold", user ? looks[user].tile : "bg-sunken text-ink-3", fresh.includes(place) && ring)}>{place}</span>;
              })}
            </div>
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold text-ink-2">
              {(["now", "both", "kept"] as const).map((id) => <span key={id} className="flex items-center gap-1.5"><span aria-hidden className={cn("size-3 rounded-[3px]", looks[id].tile)} />{looks[id].name}</span>)}
              <span className="flex items-center gap-1.5"><span aria-hidden className="size-3 rounded-[3px] bg-sunken ring-1 ring-line-strong ring-inset" />Free</span>
              <span className="flex items-center gap-1.5"><span aria-hidden className={cn("size-2.5 rounded-[3px]", ring)} />New</span>
            </p>
          </div>
        }
        controls={
          <>
            <div role="group" aria-label="Change content" className="grid gap-2">
              <p className="text-sm font-bold">Change the content in</p>
              <div className="flex gap-2">
                {[3, 4, 5, 6].map((i) => <Button key={i} size="sm" className="tabular h-10 min-w-12 max-sm:flex-1" aria-label={`Change block ${now[i]} of ${files[i < 5 ? 0 : 1]}`} onClick={() => choose(i)}>{now[i]}</Button>)}
              </div>
            </div>
            <div className="grid content-end"><Button size="sm" className="h-10" onClick={() => setState(snapshot)}>{kept ? "Delete the snapshot" : "Take a snapshot"}</Button></div>
          </>
        }
      >
        <div className="px-2 pt-3 pb-3 sm:px-4"><Tree state={state} choose={choose} /></div>
      </Stage>
    </div>
  );
}
