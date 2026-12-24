"use client";

import { useWorld } from "@/components/stage";
import { BENCH_ARM, BIN, ITEMS, type ArmPart, type Bench, type ItemColour } from "@/lib/sim/bench-arm";
import type { BenchFrame } from "@/lib/sim/bench-sim";
import { BenchArm, BenchScene, Item } from "./art";

/**
 * The arm bench at one moment of a run (`BenchSim.frame()`): the bench, the items wherever they are, the arm with
 * its fingers as far shut as they are, and what each bin has taken. Drawn inside a `World`.
 */
export function BenchLive({ bench, frame, touching, camera = bench.tray !== null }: { bench: Bench; frame: BenchFrame; touching?: ArmPart[]; camera?: boolean }) {
  // The bench draws what is fixed to it; everything that can move comes from the frame.
  const fixed: Bench = { ...bench, items: bench.items.filter((item) => ITEMS[item.kind].fixed) };
  const held = frame.items.find((item) => item.id === frame.held);
  const loose = frame.items.filter((item) => item.id !== frame.held);
  const seen = bench.tray ? loose.some((item) => item.state === "standing" && item.x >= bench.tray![0] && item.x <= bench.tray![1]) : false;
  return (
    <g data-bench-live data-bench-sorted={frame.sorted} data-bench-dropped={frame.dropped}>
      {/* An item going into a bin is drawn first, so the bin's front hides it as it drops in. */}
      {loose
        .filter((item) => item.bin !== null && item.state === "falling")
        .map((item) => (
          <Item key={item.id} kind={item.kind} colour={item.colour} x={item.x} bottom={item.bottom} />
        ))}
      <BenchScene bench={fixed} />
      <BinContents bench={bench} frame={frame} />
      {camera && bench.tray && <PadCamera tray={bench.tray} seen={seen} />}
      {loose
        .filter((item) => item.bin === null && item.state !== "off")
        .map((item) => (
          <Item key={item.id} kind={item.kind} colour={item.colour} x={item.x} bottom={item.bottom} spin={ITEMS[item.kind].round ? item.spin : undefined} />
        ))}
      <BenchArm q={frame.q} fingers={frame.fingers} holding={held ? { kind: held.kind, colour: held.colour, bottom: held.bottom } : undefined} touching={touching} />
    </g>
  );
}

const FACE: Record<ItemColour, string> = { red: "var(--red)", blue: "var(--blue)", yellow: "var(--yellow)" };

/** What each bin has taken: one small tile per item, in the item's own colour, so one in the wrong bin stands out. */
function BinContents({ bench, frame }: { bench: Bench; frame: BenchFrame }) {
  const w = useWorld();
  const top = w.y(BENCH_ARM.table.y);
  const depth = w.s(0.05);
  return (
    <g data-bench-bins>
      {bench.bins.map((bin) => {
        const inside = frame.items.filter((item) => item.state === "binned" && item.bin === bin.colour);
        if (inside.length === 0) return null;
        // Up to five across, in as many rows as it takes.
        const tile = Math.max(4, Math.min(11, (w.s(BIN.opening) - 6 - 8) / 5));
        const rows = Math.ceil(inside.length / 5);
        return (
          <g key={bin.colour} data-bench-bin={bin.colour} data-bench-count={inside.length}>
            {inside.map((item, i) => {
              const row = Math.floor(i / 5);
              const inRow = Math.min(5, inside.length - row * 5);
              const left = w.x(bin.x) - (inRow * tile + (inRow - 1) * 2) / 2;
              const x = left + (i % 5) * (tile + 2);
              const y = top + depth - 5 - (rows - row) * (tile + 2) + 2;
              return (
                <rect
                  key={item.id}
                  x={x}
                  y={y}
                  width={tile}
                  height={tile}
                  rx={item.kind === "bottle" ? tile / 2 : Math.min(2, tile * 0.25)}
                  fill={FACE[item.colour]}
                  stroke={item.colour === bin.colour ? "none" : "var(--ink)"}
                  strokeWidth={1.5}
                />
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

/** The camera over the pad: a small body hanging from above, clear of everything on the table, and the patch of table it watches. */
function PadCamera({ tray, seen }: { tray: [number, number]; seen: boolean }) {
  const w = useWorld();
  const { table } = BENCH_ARM;
  const mid = (tray[0] + tray[1]) / 2;
  const lens = { x: w.x(mid), y: w.y(0.295) };
  const body = Math.max(7, w.s(0.016));
  const stroke = Math.max(2, w.s(0.006));
  return (
    <g data-bench-camera={seen ? "sees" : "empty"}>
      <path d={`M${lens.x} ${lens.y}L${w.x(tray[0])} ${w.y(table.y)}H${w.x(tray[1])}Z`} fill="var(--cyan)" opacity={seen ? 0.16 : 0.07} />
      {/* The rod runs up out of the picture. */}
      <path d={`M${lens.x} ${lens.y - body}V${w.y(0.6)}`} fill="none" stroke="var(--wall)" strokeWidth={stroke} strokeLinecap="round" />
      <rect x={lens.x - body} y={lens.y - body * 1.5} width={body * 2} height={body * 1.25} rx={Math.min(3, body * 0.3)} fill="var(--wall)" />
      <rect x={lens.x - body * 0.45} y={lens.y - body * 0.3} width={body * 0.9} height={body * 0.5} rx={1.5} fill="var(--cyan)" />
    </g>
  );
}
