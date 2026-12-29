"use client";

import { useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate, labControls, machineFailed, useReading } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { cn } from "@/lib/cn";
import { useMachine } from "@/lib/machine/machine";
import { GROUPS, RECORDED, RIGHTS, bit, count, readHolders } from "./rights";

const ASK = String.raw`
show() { awk -v n="$1" -v u="$(stat -c %U /proc/$2 2> /dev/null)" '$1 == "CapEff:" { e = $2 } $1 == "CapBnd:" { b = $2 } END { print n, u, e, b }' "/proc/$2/status" 2> /dev/null; }
show systemd 1
for unit in ssh systemd-logind systemd-timesyncd station-api station-line; do
  pid=$(systemctl show -p MainPID --value "$unit")
  [ "$pid" -gt 0 ] && show "$(echo "$unit" | sed s/^ssh$/sshd/)" "$pid"
done
exit 0`;

/** The 41 rights as tiles, lit for the service that the learner chooses. The numbers come from /proc on gull. */
export function CapabilityField() {
  const { phase } = useMachine();
  const { ref, text } = useReading(ASK, "", "poll", 6000);
  const holders = readHolders(text ?? RECORDED);
  const [name, setName] = useState("systemd");
  const [right, setRight] = useState<string>();
  const [found, setFound] = useState(false);
  const holder = holders.find((one) => one.name === name) ?? holders[0];
  const total = count(holder.has);

  function choose(next: string) {
    setRight(next);
    if (holder.name === "systemd-timesyncd" && bit(holder.has, next)) setFound(true);
  }

  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      <Gate done={found} hint="Choose systemd-timesyncd, and then select the only right that it has." />
      <Stage
        title="Which rights does a service have?"
        aspect="auto"
        backdrop="plain"
        className={labControls}
        status={{ tone: total === 0 ? "green" : total === RIGHTS.length ? "ink" : "accent", text: `${total} of ${RIGHTS.length} rights` }}
        caption={<>{phase === "failed" && `${machineFailed} `}{!text && "These values were recorded on gull earlier. "}The user of this service is <code>{holder.user}</code>.</>}
        readouts={
          <div role="status" className="min-h-[5.25rem] px-4 py-3.5 text-[0.9375rem] leading-relaxed sm:min-h-[4.25rem] sm:px-5">
            {right ? <><code className="font-mono text-[13px] font-bold">cap_{right}</code>: <CodeText text={RIGHTS.find((one) => one.name === right)!.allows} /></> : "Select a right to see what it allows."}
          </div>
        }
      >
        <div role="group" aria-label="Service" className="flex flex-wrap gap-1.5 border-b-2 border-line p-3 sm:px-5">
          {holders.map((one) => (
            <button
              key={one.name}
              type="button"
              aria-pressed={one.name === holder.name}
              onClick={() => setName(one.name)}
              className={cn(
                "rounded-md border-2 px-2.5 py-1.5 font-mono text-[13px] font-semibold",
                one.name === holder.name ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-ink-2 hover:text-ink",
              )}
            >
              {one.name}
            </button>
          ))}
        </div>
        <div className="grid gap-3.5 p-3 sm:px-5 sm:py-4">
          {GROUPS.map(({ title, rights }) => (
            <section key={title}>
              <h3 className="mb-1.5 text-sm font-bold">{title}</h3>
              <ul className="flex flex-wrap gap-1.5">
                {rights.map((one) => {
                  const has = bit(holder.has, one);
                  return (
                    <li key={one}>
                      <button
                        type="button"
                        aria-pressed={right === one}
                        aria-label={`${one}, ${has ? "the service has it" : "the service does not have it"}`}
                        onClick={() => choose(one)}
                        className={cn(
                          "!min-h-7 rounded-md border-2 px-2 py-0.5 font-mono text-[12.5px] font-semibold",
                          has ? "border-accent bg-accent text-on-accent" : "border-line bg-sunken text-ink-3 hover:border-line-strong",
                          right === one && "ring-2 ring-orange ring-offset-2 ring-offset-surface",
                        )}
                      >
                        {one}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </Stage>
    </div>
  );
}
