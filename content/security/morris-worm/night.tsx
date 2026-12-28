import { cn } from "@/lib/cn";

// F-A89. All times are Eastern, as Eichin and Rochlis give them.
const hours: { day?: string; time: string; text: string; warning?: boolean }[] = [
  { day: "Wednesday", time: "17:01", text: "The worm is started. The mail logs at Cornell show its first run" },
  { time: "21:00", text: "It reaches Stanford" },
  { time: "21:30", text: "It reaches a computer at MIT" },
  { time: "23:00", text: "It reaches Berkeley" },
  { day: "Thursday", time: "03:10", text: "Somebody at MIT writes the warning that you have read above" },
  { time: "03:34", text: "An anonymous message explains how to stop the worm", warning: true },
  { time: "05:58", text: "Berkeley publishes a repaired sendmail" },
  { time: "18:00", text: "MIT finds out that the worm also comes in through fingerd" },
  { time: "22:18", text: "Berkeley publishes a repaired fingerd" },
  { day: "Friday", time: "03:40", text: "MIT lets the worm run in a separate network and watches it" },
  { day: "Saturday", time: "05:59", text: "The anonymous message arrives at MIT", warning: true },
];

export function Night() {
  return (
    <figure className="not-prose mx-auto max-w-[530px] text-ink">
      <ol className="rounded-xl border-2 border-line bg-surface px-4 py-3 sm:px-5">
        {hours.map(({ day, time, text, warning }, i) => (
          <li key={i}>
            {day && <p className={cn("font-bold text-ink-2 text-sm", i > 0 && "mt-3")}>{day}{i === 0 && ", 2 November 1988"}</p>}
            <div className="grid grid-cols-[3.25rem_1.25rem_1fr] items-stretch">
              <span className="tabular py-1.5 text-[0.9375rem] font-semibold">{time}</span>
              <span className="relative flex justify-center" aria-hidden>
                <span className="absolute inset-y-0 w-[3px] bg-line-strong" />
                <span className={cn("relative mt-3 size-3 rounded-full ring-2 ring-surface", warning ? "bg-orange" : "bg-accent")} />
              </span>
              <span className={cn("py-1.5 pl-2 text-[0.9375rem] leading-snug", warning && "font-bold text-orange")}>{text}</span>
            </div>
          </li>
        ))}
      </ol>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">All times are from the American east coast. The times for Stanford and Berkeley, and the time 18:00, are not exact.</figcaption>
    </figure>
  );
}
