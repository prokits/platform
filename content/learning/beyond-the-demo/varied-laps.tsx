import { Stage } from "@/components/stage";

/**
 * From how many of the 20 varied worlds each of 25 networks got round: the sample driver at seeds 1 to 25, three laps each.
 * In varied worlds each lap was driven in a world of its own (numbers 9000 to 9002 plus ten times the seed), none of
 * them among the 20 of the test. Measured with the engine of `src/lib/learn` by
 * `scripts/study-varied-laps.mjs`; the page's recorder cannot drive laps there.
 */
const MEASURED = [
  { name: "Laps in the clean corridor", middle: 8, got: [8, 6, 8, 1, 7, 8, 8, 12, 10, 11, 9, 6, 7, 7, 2, 9, 8, 7, 9, 7, 7, 8, 8, 4, 6] },
  { name: "Laps in varied worlds, skids left out", middle: 4, got: [6, 3, 4, 2, 4, 4, 5, 4, 4, 4, 3, 3, 4, 6, 3, 4, 10, 3, 4, 8, 6, 10, 3, 1, 14] },
  { name: "Laps in varied worlds, skids and all", middle: 16, got: [20, 18, 3, 20, 17, 17, 14, 17, 14, 8, 17, 3, 16, 11, 17, 18, 19, 5, 9, 14, 11, 17, 16, 19, 15] },
];

/** One count of the axis, and one dot of a stack, in the drawing's own units. */
const STEP = 16;
const PILE = 11;

/** Step 5: what the three laps were driven in, and how the networks taught from them did in the same 20 varied worlds. */
export function VariedLaps() {
  return (
    <Stage title="Starts got round, of 20 in varied worlds" aspect="auto" backdrop="plain" caption="Each dot is one network, taught from three laps by the sample driver. Ringed: the middle one of the 25.">
      <div className="flex flex-col gap-4 px-4 py-4 sm:px-5">
        {MEASURED.map(({ name, middle, got }) => {
          const most = Math.max(...got.map((count) => got.filter((other) => other === count).length));
          const floor = most * PILE + 4;
          return (
            <div key={name} className="grid items-end gap-x-5 gap-y-1 sm:grid-cols-[11rem_1fr]">
              <p className="text-[0.9375rem] leading-snug text-ink-2 sm:pb-5">
                <span className="block font-bold text-ink">{name}</span>
                Middle one: {middle} of 20
              </p>
              <svg viewBox={`0 0 ${21 * STEP} ${floor + 18}`} className="block w-full" role="img" aria-label={`${name}: from ${Math.min(...got)} to ${Math.max(...got)} of 20, the middle one ${middle}.`}>
                <path d={`M0 ${floor}H${21 * STEP}`} stroke="var(--line-strong)" strokeWidth={1.5} />
                {[0, 5, 10, 15, 20].map((count) => (
                  <text key={count} x={(count + 0.5) * STEP} y={floor + 14} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--ink-3)">
                    {count}
                  </text>
                ))}
                {got.map((count, i) => {
                  const under = got.slice(0, i).filter((other) => other === count).length;
                  return <circle key={i} cx={(count + 0.5) * STEP} cy={floor - 6 - under * PILE} r={4.5} fill="var(--accent)" />;
                })}
                <circle cx={(middle + 0.5) * STEP} cy={floor - 6} r={7} fill="none" stroke="var(--ink)" strokeWidth={2} />
              </svg>
            </div>
          );
        })}
      </div>
    </Stage>
  );
}
