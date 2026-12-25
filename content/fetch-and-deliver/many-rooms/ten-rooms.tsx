"use client";

import { Lock, X } from "lucide-react";
import { memo, useEffect, useMemo, useState } from "react";
import { usePredictionLock } from "@/components/robot";
import { Stage, useFrame, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { ROOM_SEEDS } from "@/lib/python/scenes";
import { type World, createRng, vacuumRoom } from "@/lib/sim";
import { sample } from "./draw";
import { FALLS } from "./runs";

const SEED = 5;
const DRAWS = 100;
const falls = (rooms: readonly number[]) => rooms.filter((seed) => FALLS.has(seed)).length;

/** Step 4: the 55 rooms of lesson 6.5's test, the ten the reversing vacuum falls in, and what a draw of ten makes of it. */
export function TenRooms() {
  const lock = usePredictionLock();
  const reduced = useReducedMotion();
  const rooms = useMemo(() => ROOM_SEEDS.map((seed) => ({ seed, world: vacuumRoom(seed) })), []);
  // All hundred are drawn beforehand, so that they are the same however fast they are asked for.
  const draws = useMemo(() => {
    const rng = createRng(SEED);
    return Array.from({ length: DRAWS }, () => sample(rng, ROOM_SEEDS, 10));
  }, []);
  const [made, setMade] = useState(0);
  const [asked, setAsked] = useState(false);

  const full = made >= DRAWS;
  const filling = asked && !full;
  const now = made > 0 ? draws[made - 1] : null;
  const bad = now ? falls(now) : 0;
  const passes = draws.slice(0, made).filter((one) => falls(one) === 0).length;

  const more = (n: number) => setMade((k) => Math.min(DRAWS, k + n));
  // The rest of the hundred come in over about two seconds, so that the squares can be seen to add up.
  useFrame(() => more(1), filling);
  const { finish } = lock;
  useEffect(() => {
    if (full) finish();
  }, [full, finish]);

  const press = (all: boolean) => {
    if (made === 0) lock.begin();
    if (!all) more(1);
    else if (reduced) more(DRAWS);
    else setAsked(true);
  };
  const again = () => {
    setAsked(false);
    setMade(0);
  };

  return (
    <Stage
      title={made === 0 ? "The 55 rooms" : `Draw ${made}`}
      status={now === null || filling ? null : bad === 0 ? { tone: "green", text: "No falls: it passes" } : { tone: "red", text: `${bad} ${bad === 1 ? "fall" : "falls"}: it fails` }}
      aspect="auto"
      onReset={again}
      controls={
        lock.locked ? (
          <Button variant="primary" disabled className="sm:col-span-2">
            <Lock className="size-4" strokeWidth={2.5} /> {lock.reason}
          </Button>
        ) : (
          <>
            <Button variant="primary" onClick={() => press(false)} disabled={full || filling}>
              Draw ten rooms
            </Button>
            <Button onClick={() => press(true)} disabled={full || filling}>
              Go on to {DRAWS} draws
            </Button>
          </>
        )
      }
    >
      <ul className="grid grid-cols-8 gap-1.5 px-3 py-3.5 sm:grid-cols-11 sm:gap-2 sm:px-5" aria-label="The rooms a test draws from">
        {rooms.map(({ seed, world }) => {
          const drawn = !filling && now !== null && now.includes(seed);
          const fell = FALLS.has(seed);
          return (
            <li
              key={seed}
              className={cn(
                "relative rounded-[7px] transition-opacity duration-150 ease-out",
                now !== null && !filling && !drawn && "opacity-35",
                drawn && (fell ? "outline-[2.5px] outline-offset-1 outline-red" : "outline-[2.5px] outline-offset-1 outline-accent"),
              )}
              style={drawn ? { outlineStyle: "solid" } : undefined}
            >
              {world && <MiniRoom world={world} at={FALLS.get(seed)} />}
              {fell && (
                <span aria-hidden className={cn("absolute -right-1 flex size-4 items-center justify-center rounded-full bg-red text-bg sm:size-[1.125rem]", FALLS.get(seed)!.y > 0 ? "-bottom-1" : "-top-1")}>
                  <X className="size-3" strokeWidth={3.75} />
                </span>
              )}
              <span className="sr-only">
                Room {seed}
                {fell ? ", it falls here" : ""}
                {drawn ? ", drawn" : ""}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="border-t-2 border-line bg-surface px-3 py-3 sm:px-5">
        <p className="tabular text-[0.9375rem] font-bold text-ink" data-ten-rooms={made} data-passed={passes}>
          {made === 0 ? "No draws yet" : `Passed ${passes} of ${made} ${made === 1 ? "draw" : "draws"}`}
        </p>
        <p className="mt-0.5 text-[0.8125rem] font-medium leading-snug text-ink-2">A square for each draw: tall and green if it had no falls.</p>
        <div className="mt-2 grid grid-cols-[repeat(25,minmax(0,1fr))] auto-rows-[1.25rem] items-end gap-x-[3px] gap-y-0.5 sm:grid-cols-[repeat(50,minmax(0,1fr))]" aria-hidden>
          {Array.from({ length: DRAWS }, (_, i) => {
            const good = i < made && falls(draws[i]) === 0;
            return <span key={i} className={cn("rounded-[3px]", i >= made ? "h-2.5 bg-sunken" : good ? "h-5 bg-green" : "h-2.5 bg-red/45")} />;
          })}
        </div>
      </div>
    </Stage>
  );
}

/** One room from above, small: walls, stairs, boxes, stools, and the vacuum on its dock or, where it fell, over the edge. */
const MiniRoom = memo(function MiniRoom({ world, at }: { world: World; at?: { x: number; y: number } }) {
  const { bounds: b, start } = world;
  const boxes = world.obstacles.flatMap((one) => (one.kind === "rect" ? [one] : []));
  // A stool is four legs. Its seat goes over their middle.
  const legs = world.obstacles.flatMap((one) => (one.kind === "circle" ? [one] : []));
  const stools = legs.filter((_, i) => i % 4 === 0).map((_, i) => legs.slice(i * 4, i * 4 + 4)).map((four) => ({ x: four.reduce((sum, leg) => sum + leg.x, 0) / 4, y: four.reduce((sum, leg) => sum + leg.y, 0) / 4 }));
  const rover = at ?? start;
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  // y points up in the room and down on the screen.
  return (
    <svg viewBox="-1.62 -1.34 3.24 2.68" className="block w-full overflow-visible" aria-hidden>
      <rect x={b.minX - 0.1} y={-b.maxY - 0.1} width={w + 0.2} height={h + 0.24} rx={0.14} fill="var(--wall-edge)" />
      <rect x={b.minX - 0.1} y={-b.maxY - 0.1} width={w + 0.2} height={h + 0.17} rx={0.14} fill="var(--wall)" />
      <rect x={b.minX} y={-b.maxY} width={w} height={h} rx={0.05} fill="var(--mat)" />
      {(world.drops ?? []).map((drop, i) => {
        const wide = drop.w > drop.h;
        const x = drop.x - drop.w / 2;
        const y = -drop.y - drop.h / 2;
        return (
          <g key={i}>
            <rect x={x} y={y} width={drop.w} height={drop.h} fill="var(--panel)" />
            {[1, 2].map((k) =>
              wide ? <rect key={k} x={x} y={y + (k * drop.h) / 3 - 0.02} width={drop.w} height={0.04} fill="var(--panel-ink-2)" /> : <rect key={k} x={x + (k * drop.w) / 3 - 0.02} y={y} width={0.04} height={drop.h} fill="var(--panel-ink-2)" />,
            )}
          </g>
        );
      })}
      {boxes.map((box, i) => (
        <g key={i}>
          <rect x={box.x - box.w / 2} y={-box.y - box.h / 2} width={box.w} height={box.h + 0.05} rx={0.03} fill="var(--crate-edge)" />
          <rect x={box.x - box.w / 2} y={-box.y - box.h / 2} width={box.w} height={box.h - 0.03} rx={0.03} fill="var(--crate)" />
        </g>
      ))}
      {stools.map((stool, i) => (
        <g key={i}>
          <circle cx={stool.x} cy={-stool.y + 0.04} r={0.14} fill="var(--crate-edge)" />
          <circle cx={stool.x} cy={-stool.y} r={0.14} fill="var(--crate-tape)" />
        </g>
      ))}
      <circle cx={rover.x} cy={-rover.y + 0.04} r={0.17} fill="var(--accent-edge)" />
      <circle cx={rover.x} cy={-rover.y} r={0.17} fill="var(--accent)" />
    </svg>
  );
});
