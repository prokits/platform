"use client";

import { Link2 } from "lucide-react";
import { useState } from "react";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { useMachine } from "@/lib/machine/machine";
import { type BootTimes, type BootUnit, bootQuery, criticalChain, readBoot } from "./room/boot";
import { recordedBoot } from "./room/boot-recording";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";

type View = "chain" | "longest";
const seconds = (value: number) => `${value.toFixed(1)} s`;
const took = (unit: BootUnit) => unit.to - unit.from;

/** Firmware and boot loader are not in it: nobody was counting yet. */
function Stages({ boot }: { boot: BootTimes }) {
  const parts = [
    { name: "Kernel", from: 0, to: boot.init, colour: "bg-violet" },
    { name: "initramfs", from: boot.init, to: boot.userspace, colour: "bg-cyan" },
    { name: "systemd", from: boot.userspace, to: boot.end, colour: "bg-accent" },
  ];
  const step = boot.end > 45 ? 20 : boot.end > 22 ? 10 : 5;
  const ticks = Array.from({ length: Math.floor(boot.end / step) + 1 }, (_, i) => i * step);
  return (
    <div>
      <div aria-hidden className="flex gap-0.5">
        {parts.map((part) => (
          <span key={part.name} style={{ width: `${((part.to - part.from) / boot.end) * 100}%` }} className={cn("h-7 min-w-0 rounded-sm", part.colour)} />
        ))}
      </div>
      <div aria-hidden className="relative mt-1.5 h-5 text-xs font-semibold text-ink-3">
        {ticks.map((at) => (
          <span key={at} style={{ left: `${(at / boot.end) * 100}%` }} className="absolute top-0 border-l-2 border-line pl-1 leading-5 whitespace-nowrap">
            {at / boot.end < 0.92 && (at === 0 ? "0" : `${at} s`)}
          </span>
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] font-semibold text-ink-2" aria-label="The stages of this start">
        {parts.map((part) => (
          <li key={part.name} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("size-3 rounded-xs", part.colour)} />
            <span className="font-bold text-ink">{part.name}</span> {seconds(part.to - part.from)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Row({ unit, end, waited, on, select }: { unit: BootUnit; end: number; waited: boolean; on: boolean; select: () => void }) {
  return (
    <li>
      <button type="button" aria-pressed={on} onClick={select} className={cn("grid w-full gap-1.5 rounded-md px-2 py-2 text-left hover:bg-sunken", on && "bg-accent-soft hover:bg-accent-soft")}>
        <span className="flex min-w-0 items-baseline justify-between gap-3 text-[13px]">
          <code className="min-w-0 truncate font-bold">{unit.name}</code>
          <span className="flex shrink-0 items-center gap-1.5 font-semibold text-ink-2">
            {waited && <Link2 size={15} className="self-center text-orange" aria-label="On the chain" />}
            {took(unit) < 0.05 ? `at ${seconds(unit.to)}` : seconds(took(unit))}
          </span>
        </span>
        <span aria-hidden className="relative block h-2.5 rounded-full bg-sunken">
          <span className={cn("absolute inset-y-0 min-w-2.5 rounded-full", waited ? "bg-orange" : "bg-accent")} style={{ left: `min(${(unit.from / end) * 100}%, 100% - 0.625rem)`, width: `${(took(unit) / end) * 100}%` }} />
        </span>
      </button>
    </li>
  );
}

/** What the unit that was selected has to do with the wait. */
function About({ unit, chain }: { unit: BootUnit; chain: BootUnit[] }) {
  const at = chain.indexOf(unit);
  const next = chain[at - 1];
  return (
    <p>
      <code className="font-bold">{unit.name}</code>{" "}
      {took(unit) < 0.05 ? <>was reached at {seconds(unit.to)}. It takes no time of its own.</> : <>began at {seconds(unit.from)} and was ready at {seconds(unit.to)}.</>}{" "}
      {at < 0 && <>Nothing on the chain waited for it to be ready.</>}
      {next && <><code>{next.name}</code> could begin only then.</>}
    </p>
  );
}

function Timeline({ target, gate }: { target: string; gate: boolean }) {
  const { phase } = useMachine();
  const { ref, latest } = useReading(bootQuery, "", "poll", 6000);
  const [view, setView] = useState<View>("chain");
  const [last, setLast] = useState(target);
  const [chosen, setChosen] = useState<string | null>(null);
  const [found, setFound] = useState(false);

  const read = latest && readBoot(latest.text);
  const boot = read ?? readBoot(recordedBoot)!;
  const end = boot.units.has(last) ? last : target;
  const chain = criticalChain(boot, end);
  const longest = [...boot.units.values()].sort((a, b) => took(b) - took(a)).slice(0, 10);
  const rows = view === "chain" ? chain.toReversed() : longest;
  const unit = chosen ? boot.units.get(chosen) : undefined;

  const select = (next: BootUnit) => {
    setChosen(next.name);
    if (took(next) >= 1 && !chain.includes(next)) setFound(true);
  };

  return (
    <div ref={ref} className="min-w-0 text-sm" data-enter-passthrough>
      {gate && <Gate done={found} hint="Find a unit that took more than a second and that the chain did not wait for." />}
      <Stage
        title="From the kernel to the login"
        aspect="auto"
        className={labControls}
        status={read ? { tone: "accent", text: "This start" } : { tone: "ink", text: "Recorded" }}
        caption={
          <>
            {phase === "failed" && `${machineFailed} `}
            The numbers are seconds since the kernel was started. Each orange unit could only begin when the unit before it was ready. gull needs a few seconds to read the data of its last start.
          </>
        }
      >
        <div className="grid gap-3.5 p-3 sm:p-4">
          <Stages boot={boot} />
          <Segmented<View>
            aria-label="Units"
            value={view}
            className="w-full [&_button]:flex-1"
            options={[
              { value: "chain", label: "What it waited for" },
              { value: "longest", label: "What took longest" },
            ]}
            onChange={setView}
          />
          <ul className="grid gap-0.5" aria-label={view === "chain" ? `The chain to ${end}` : "The ten that took longest"}>
            {rows.map((row) => (
              <Row key={row.name} unit={row} end={boot.end} waited={chain.includes(row)} on={row === unit} select={() => select(row)} />
            ))}
          </ul>
          <div role="status" className="grid min-h-24 content-start gap-2.5 rounded-lg bg-sunken px-3.5 py-3 leading-relaxed [overflow-wrap:anywhere]">
            {unit ? (
              <>
                <About unit={unit} chain={chain} />
                {end !== unit.name && (
                  <div>
                    <Button size="sm" onClick={() => { setLast(unit.name); setView("chain"); }}>
                      What did it wait for?
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <p className="text-ink-2">
                The chain to <code>{end}</code>. Select a unit to see when it began and who waited for it.
              </p>
            )}
            {end !== target && (
              <div>
                <Button size="sm" variant="ghost" className="-ml-2" onClick={() => { setLast(target); setChosen(null); }}>
                  Back to {target}
                </Button>
              </div>
            )}
          </div>
        </div>
      </Stage>
    </div>
  );
}

/** This start of gull: its stages, and the units that the login had to wait for, one after the other. */
export function BootTimeline({ unit = "multi-user.target", gate = false }: { unit?: string; gate?: boolean }) {
  const { run } = useMachine();
  return <Timeline key={`${run}:${unit}`} target={unit} gate={gate} />;
}
