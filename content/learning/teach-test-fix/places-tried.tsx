import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";

/** What each of the course's robots has been judged on so far. */
const JUDGED = [
  { name: "Vacuum", lesson: "Lesson 6.5", count: 10, unit: "rooms" },
  { name: "Errand", lesson: "Lesson 8.5", count: 1, unit: "flat" },
  { name: "Sorting arm", lesson: "Lesson 9.6", count: 3, unit: "feeds" },
  { name: "Your network", lesson: "This lesson", count: 50, unit: "starts", now: true },
];

/** Step 7: a square for every place each robot was tried in. */
export function PlacesTried() {
  return (
    <Stage title="How many places each was tried in" aspect="auto" backdrop="plain">
      <ul className="flex flex-col divide-y-2 divide-line px-4 sm:px-5">
        {JUDGED.map(({ name, lesson, count, unit, now }) => (
          <li key={name} className="grid grid-cols-[7.25rem_minmax(0,1fr)] items-center gap-x-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)_5.5rem]">
            <p className="leading-snug">
              <span className="block text-[0.9375rem] font-bold text-ink">{name}</span>
              <span className="text-[0.8125rem] font-medium text-ink-3">{lesson}</span>
            </p>
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="grid w-fit grid-cols-10 gap-1" aria-hidden>
                {Array.from({ length: count }, (_, i) => (
                  <span key={i} className={cn("size-3.5 rounded-[4px]", now ? "bg-accent" : "bg-ink-3")} />
                ))}
              </span>
              <span className="tabular text-sm font-bold text-ink sm:hidden">
                {count} {unit}
              </span>
            </div>
            <span className="tabular hidden text-right text-[0.9375rem] font-bold text-ink sm:block">
              {count} {unit}
            </span>
          </li>
        ))}
      </ul>
    </Stage>
  );
}
