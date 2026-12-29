// The same formula as the disk of gull: lab/internals/hdd.c. Times in milliseconds.
const TURN = 8.33;
const ARM_MIN = 1;
const ARM_MAX = 12;
const READ = 4096 / 120e6 * 1000;

export type Pattern = "row" | "random";
/** A block on the platter: how far the arm has to go in (0 to 1), and where on the track the block is, in degrees. */
type Block = { track: number; angle: number };
export type Read = Block & { arm: number; turn: number; read: number };

const start: Block = { track: 0.5, angle: 0 };
const blocks: Record<Pattern, Block[]> = {
  row: Array.from({ length: 8 }, (_, i) => ({ track: 0.3, angle: 200 + 14 * i })),
  random: [
    { track: 0.3, angle: 200 }, { track: 0.92, angle: 75 }, { track: 0.12, angle: 310 }, { track: 0.66, angle: 250 },
    { track: 0.44, angle: 30 }, { track: 0.02, angle: 160 }, { track: 0.8, angle: 340 }, { track: 0.55, angle: 110 },
  ],
};

export function reads(pattern: Pattern): Read[] {
  return blocks[pattern].map((block, i, all) => {
    if (pattern === "row" && i > 0) return { ...block, arm: 0, turn: 0, read: READ };
    const from = all[i - 1] ?? start;
    const arm = ARM_MIN + (ARM_MAX - ARM_MIN) * Math.sqrt(Math.abs(block.track - from.track));
    // While the arm moves, the platter turns on. Then the disk waits for the rest of the way.
    const under = from.angle + (360 * arm) / TURN;
    const turn = ((((block.angle - under) % 360) + 360) % 360) / 360 * TURN;
    return { ...block, arm, turn, read: READ };
  });
}
export const took = ({ arm, turn, read }: Read) => arm + turn + read;
