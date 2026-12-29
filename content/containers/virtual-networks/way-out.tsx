"use client";

import { Check, X } from "lucide-react";
import { Gate, labControls, machineFailed, useReading } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { useMachine } from "@/lib/machine/machine";
import { PLACES, RECORDED, readWay, type Place } from "./places";

const ASK = `
[ -e /run/netns/box ] || exit 0
echo box ok
try() { ip netns exec box ping -n -q -c 1 -W 1 $2 > /dev/null 2>&1; case $? in 0) echo $1 ok;; 1) echo $1 silent;; *) echo $1 closed;; esac; }
${PLACES.filter((place) => place.address).map((place) => `try ${place.id} ${place.address} &`).join("\n")}
wait
exit 0`;

const says = {
  ok: "Answers",
  silent: "No answer",
  closed: "No way there",
};

/** How far the packets of the box get. Every place on the way is asked with a real ping from inside the box. */
export function WayOut({ goal }: { goal?: Place }) {
  const { phase } = useMachine();
  const { ref, text } = useReading(ASK, "", "poll", 4000);
  const way = readWay(text ?? RECORDED);
  const reached = way.filter((one) => one.state === "ok").length;
  const last = PLACES[Math.max(0, reached - 1)];
  const target = PLACES.find((place) => place.id === goal);

  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      {goal && <Gate done={Boolean(text) && way.find((one) => one.id === goal)?.state === "ok"} hint={`Continue on the machine until ${target!.name} answers.`} />}
      <Stage
        title="How far do the packets of the box get?"
        aspect="auto"
        backdrop="plain"
        className={labControls}
        status={{ tone: reached === PLACES.length ? "green" : reached ? "accent" : "ink", text: way[0].state !== "ok" ? "No box yet" : reached === 1 ? "Only in the box" : `As far as ${last.name}` }}
        caption={<>{phase === "failed" && `${machineFailed} `}{text === undefined ? "This was recorded on gull earlier." : "The picture sends one ping to each address every few seconds, from inside the box."}</>}
      >
        <ol className="grid px-4 py-4 sm:px-6">
          {way.map(({ id, name, what, address, state }, i) => (
            <li key={id} className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-start gap-x-3">
              <div className="grid justify-items-center">
                <span
                  className={cn(
                    "grid size-9 place-items-center rounded-full border-2 text-[0.9375rem] font-bold",
                    state === "ok" ? "border-green bg-green text-bg" : "border-line-strong bg-surface text-ink-3",
                  )}
                  aria-hidden
                >
                  {state === "ok" ? <Check className="size-5" strokeWidth={3} /> : state === "closed" || state === "silent" ? <X className="size-4.5" strokeWidth={3} /> : i + 1}
                </span>
                {i < way.length - 1 && <span className={cn("h-7 w-1 rounded-full", way[i + 1].state === "ok" ? "bg-green" : "bg-line")} aria-hidden />}
              </div>
              <div className="min-w-0 pt-0.5">
                <p className="leading-tight font-bold">{name}</p>
                <p className="text-sm leading-snug text-ink-2">{what}{address && <> <code className="font-mono text-[12.5px]">{address}</code></>}</p>
              </div>
              <span className={cn("pt-1.5 text-sm font-semibold", state === "ok" ? "text-green" : "text-ink-3")}>{state === "none" ? "" : says[state]}</span>
            </li>
          ))}
        </ol>
      </Stage>
    </div>
  );
}
