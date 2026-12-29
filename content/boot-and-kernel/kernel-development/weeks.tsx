/* Linux 7.4, commits that are no merges, from tag to tag. Counted with git, F-L77. */
const parts = [
  { name: "Merge window", weeks: 2, changes: 18591 },
  { name: "rc2", weeks: 1, changes: 913 },
  { name: "rc3", weeks: 1, changes: 779 },
  { name: "rc4", weeks: 1, changes: 908 },
  { name: "rc5", weeks: 1, changes: 1009 },
  { name: "rc6", weeks: 1, changes: 643 },
  { name: "rc7", weeks: 1, changes: 575 },
  { name: "7.4", weeks: 1, changes: 398 },
];
const top = 18591 / 2;

/** How many changes came into Linux 7.4 in each week of its making. A bar's area is its number of changes. */
export function Weeks() {
  return (
    <figure className="not-prose mx-auto max-w-[620px] text-ink">
      <div className="rounded-xl border-2 border-line bg-surface px-3 pt-4 pb-3 sm:px-5">
        <div className="flex h-52 items-end gap-1 border-b-2 border-line-strong sm:gap-1.5">
          {parts.map(({ name, weeks, changes }) => (
            <div key={name} className="flex h-full min-w-0 flex-col justify-end" style={{ flexGrow: weeks, flexBasis: 0 }}>
              {weeks === 1 && <span className="tabular mb-1 text-center text-xs font-bold sm:text-sm">{changes.toLocaleString("en-GB")}</span>}
              <div className={weeks === 2 ? "grid place-items-center rounded-t-lg bg-accent text-on-accent" : "rounded-t-sm bg-orange"} style={{ height: `${(changes / weeks / top) * 92}%` }}>
                {weeks === 2 && <span className="text-center leading-tight"><strong className="tabular block text-lg">{changes.toLocaleString("en-GB")}</strong><span className="text-sm font-semibold">new code</span></span>}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1 text-center text-xs font-semibold text-ink-2 sm:gap-1.5 sm:text-sm">
          {parts.map(({ name, weeks }) => <span key={name} className="min-w-0" style={{ flexGrow: weeks, flexBasis: 0 }}>{name}</span>)}
        </div>
        <div className="mt-2 flex justify-between text-xs font-semibold text-ink-3 sm:text-sm"><span>18 October</span><span>20 December</span></div>
      </div>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">The number of changes that were added to Linux 7.4. The wide bar shows the two weeks of the merge window. Each of the other bars shows one week with repairs.</figcaption>
    </figure>
  );
}
