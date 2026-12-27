import { cn } from "@/lib/cn";

// F-A89. All times are Eastern, as Eichin and Rochlis give them.
const hours: { day?: string; time: string; text: string; warning?: boolean }[] = [
  { day: "Wednesday", time: "17:01", text: "The first run in Cornell's mail logs" },
  { time: "21:00", text: "Stanford" },
  { time: "21:30", text: "A machine at MIT" },
  { time: "23:00", text: "Berkeley" },
  { day: "Thursday", time: "03:10", text: "The notice at the Media Lab" },
  { time: "03:34", text: "Andy Sudduth writes his warning at Harvard", warning: true },
  { time: "05:58", text: "Berkeley posts the first mend, for sendmail" },
  { time: "18:00", text: "MIT sees that it has a second way in, fingerd" },
  { time: "22:18", text: "Berkeley posts a mended fingerd" },
  { day: "Friday", time: "03:40", text: "At MIT the worm runs on a network of its own, under observation" },
  { day: "Saturday", time: "05:59", text: "The warning reaches MIT", warning: true },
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
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">Eastern time. The hours for Stanford, Berkeley and 18:00 are approximate.</figcaption>
    </figure>
  );
}
