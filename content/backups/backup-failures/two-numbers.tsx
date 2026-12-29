import { cn } from "@/lib/cn";

// F-A21, F-A98, F-A105. Hours counted from Tuesday 31 January 2017, 01:00 UTC, when the nightly snapshot was made.
const END = 41.25;
const rows = [
  { name: "What really happened", from: 16.33, lost: "6 h" },
  { name: "What would have happened without the extra snapshot", from: 0, lost: "22 h" },
];
const DELETED = 22.45;
const place = (from: number, to: number) => ({ left: `${(from / END) * 100}%`, width: `${((to - from) / END) * 100}%` });

/** How much was lost, and how long the way back took, on one line of time. */
export function TwoNumbers() {
  return (
    <figure className="not-prose mx-auto max-w-[620px] text-ink">
      <div className="rounded-xl border-2 border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm font-semibold">
          <span className="flex items-center gap-2"><span className="size-3.5 rounded-[4px] bg-orange" aria-hidden />Work that is lost</span>
          <span className="flex items-center gap-2"><span className="size-3.5 rounded-[4px] bg-accent" aria-hidden />Time until everything works again</span>
        </div>
        {rows.map(({ name, from, lost }) => (
          <div key={name} className="mt-4">
            <p className="mb-1.5 text-sm font-bold">{name}</p>
            <div className="relative h-11 rounded-lg bg-sunken text-sm font-bold">
              <span className="absolute inset-y-0 grid place-items-center rounded-l-lg bg-orange text-bg" style={place(from, DELETED)}>{lost}</span>
              <span className="absolute inset-y-0 grid place-items-center rounded-r-lg bg-accent text-on-accent" style={place(DELETED, END)}>18 h</span>
            </div>
          </div>
        ))}
        <div className="relative mt-2 h-9 text-xs leading-tight font-semibold text-ink-3">
          <Tick at={0} side="start" time="01:00" what="daily copy" />
          <Tick at={16.33} time="17:20" what="extra copy" />
          <Tick at={DELETED} time="23:27" what="deleted" />
          <Tick at={END} side="end" time="18:14" what="online" />
        </div>
      </div>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">GitLab.com on 31 January and 1 February 2017. All times are in UTC. The blue part is about equally long in both lines, because the data would have come from the same slow disks.</figcaption>
    </figure>
  );
}

function Tick({ at, time, what, side }: { at: number; time: string; what: string; side?: "start" | "end" }) {
  return (
    <span className={cn("absolute whitespace-nowrap", side === "start" ? "text-left" : side === "end" ? "-translate-x-full text-right" : "-translate-x-1/2 text-center")} style={{ left: `${(at / END) * 100}%` }}>
      <span className="tabular block text-ink-2">{time}</span>
      {what}
    </span>
  );
}
