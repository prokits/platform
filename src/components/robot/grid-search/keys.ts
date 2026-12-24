import type { KeyboardEvent } from "react";
import type { Cell } from "./model";

const STEPS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** What a grid the learner can tap says to a screen reader about its keys. */
export const CELL_KEYS_HINT = "Use the arrow keys to move from cell to cell, and Escape to let go.";

/**
 * The keys for a grid whose cells can be tapped: an arrow picks the cell beside the picked one (or `first`, when
 * none is picked yet), Home goes back to `first`, and Escape lets go. Rows count from the top, so up is one row less.
 */
export function cellKeys({
  cols,
  rows,
  picked,
  first,
  disabled = false,
  pick,
}: {
  cols: number;
  rows: number;
  picked: Cell | null;
  first: Cell;
  disabled?: boolean;
  pick: (cell: Cell | null) => void;
}) {
  const inside = (cell: Cell): Cell => [Math.min(cols - 1, Math.max(0, cell[0])), Math.min(rows - 1, Math.max(0, cell[1]))];
  return (event: KeyboardEvent) => {
    if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape") {
      if (picked) pick(null);
      return;
    }
    const step = STEPS[event.key];
    if (!step && event.key !== "Home") return;
    // The arrows would scroll the page otherwise.
    event.preventDefault();
    pick(inside(!step || !picked ? first : [picked[0] + step[0], picked[1] + step[1]]));
  };
}
