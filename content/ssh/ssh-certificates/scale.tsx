"use client";

import { useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate, labControls } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";

/*
 * Counted are the files that somebody has to change, on servers and on people's own workstations, as the lesson does it by
 * hand: with certificates a server has three (the authority's public half, the settings, its own certificate) and a person
 * two (the certificate, and the line for the authority in known_hosts). Accounts and key pairs are needed either way.
 */
type Event = "joins" | "leaves" | "anew";
/** How many servers and how many people have a file to change, how many files that is, and what they are. */
type Work = { servers: number; people: number; files: number; says: string };

const events: { value: Event; label: string }[] = [
  { value: "joins", label: "Somebody joins" },
  { value: "leaves", label: "Somebody leaves" },
  { value: "anew", label: "A server is installed anew" },
];
const MOST = 50;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function withKeys(event: Event, people: number, servers: number): Work {
  const each = servers === 1 ? "on the server" : "on each server";
  if (event === "joins")
    return {
      servers, people: 1, files: servers + 1,
      says: `One line in \`authorized_keys\` ${each}. Their own \`known_hosts\` gets a line for ${servers === 1 ? "it" : "each"} too, with ${count(servers, "fingerprint", "fingerprints")} to compare.`,
    };
  if (event === "leaves")
    return { servers, people: 0, files: servers, says: `One line to delete in \`authorized_keys\` ${each}. Where that is forgotten, they still get in.` };
  return {
    servers: 1, people, files: people + 1,
    says: `Its \`authorized_keys\` needs ${count(people, "line", "lines")}. And it has a new host key, so ${count(people, "person gets a warning and has", "people get a warning and have")} a line to replace in \`known_hosts\`.`,
  };
}

function withCertificates(event: Event): Work {
  if (event === "joins")
    return { servers: 0, people: 1, files: 2, says: "Both on their own workstation: the signed certificate, and one line in `known_hosts` for all servers. No server hears of it." };
  if (event === "leaves")
    return { servers: 0, people: 0, files: 0, says: "Nobody signs for them tomorrow. Until this evening the certificate that they have still works. Then it has run out." };
  return { servers: 1, people: 0, files: 3, says: "All on that server: the authority's public half, the settings, and a certificate for the new host key. Nobody else notices." };
}

/* The heights below are those of the most that can be there. Otherwise a slider would move away under the finger. */
function Computers({ all, changed, square = false, name }: { all: number; changed: number; square?: boolean; name: string }) {
  return (
    <div>
      <p className="text-[0.8125rem] leading-5 font-semibold text-ink-2">
        {name}{changed > 0 && <span className="text-orange">, {changed} to change</span>}
      </p>
      <div aria-hidden className="mt-1 flex min-h-5 flex-wrap content-start gap-[3px] @min-[32rem]/scale:min-h-8 @min-[32rem]/scale:gap-1">
        {Array.from({ length: all }, (_, i) => (
          <span key={i} className={cn("size-2", square ? "rounded-[2px]" : "rounded-full", i < changed ? "bg-orange" : "bg-line-strong")} />
        ))}
      </div>
    </div>
  );
}

function Way({ title, work, people, servers, room }: { title: string; work: Work; people: number; servers: number; room: string }) {
  return (
    <section aria-label={title} className="grid content-start gap-2 px-4 py-3 @min-[32rem]/scale:gap-3 @min-[32rem]/scale:px-5 @min-[32rem]/scale:py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h4 className="text-[0.9375rem] font-bold">{title}</h4>
        <p className="tabular text-xl font-bold">{count(work.files, "file", "files")}</p>
      </div>
      <Computers square all={servers} changed={work.servers} name={count(servers, "server", "servers")} />
      <Computers all={people} changed={work.people} name={count(people, "workstation", "workstations")} />
      <p className={cn("text-[0.9375rem] leading-relaxed @min-[32rem]/scale:min-h-[7.75rem]", room)}><CodeText text={work.says} /></p>
    </section>
  );
}

/** People, servers and three things that happen: the files that have to be changed with keys, and with certificates. */
export function Scale() {
  const [people, setPeople] = useState(30);
  const [servers, setServers] = useState(40);
  const [event, setEvent] = useState<Event>("leaves");
  const [seen, setSeen] = useState<Event[]>(["leaves"]);
  const [found, setFound] = useState(false);
  const keys = withKeys(event, people, servers);
  const certificates = withCertificates(event);

  const change = (next: { event?: Event; people?: number; servers?: number }) => {
    const now = { event, people, servers, ...next };
    setEvent(now.event);
    setPeople(now.people);
    setServers(now.servers);
    if (!seen.includes(now.event)) setSeen([...seen, now.event]);
    if (withCertificates(now.event).files > withKeys(now.event, now.people, now.servers).files) setFound(true);
  };

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={found && seen.length === events.length} hint={seen.length < events.length ? "Look at all three events." : "Find a case where certificates mean more files than keys."} />
      <Stage title="Files to change" aspect="auto" backdrop="plain" className={cn("@container/scale", labControls)}
        status={certificates.files > keys.files ? { tone: "green", text: "More with certificates" } : null}
        controls={
          <>
            <div role="group" aria-label="What happens" className="grid content-start gap-1.5">
              {events.map(({ value, label }) => (
                <button key={value} type="button" aria-pressed={value === event} onClick={() => change({ event: value })}
                  className={cn("rounded-md border-2 px-3 py-1.5 text-left text-sm leading-snug font-semibold", value === event ? "border-accent bg-accent-soft text-ink" : "border-line-strong text-ink-2 hover:text-ink")}>
                  {label}
                </button>
              ))}
            </div>
            <div className="grid content-start gap-3">
              <Slider label="People" value={people} onChange={(value) => change({ people: value })} min={1} max={MOST} step={1} />
              <Slider label="Servers" value={servers} onChange={(value) => change({ servers: value })} min={1} max={MOST} step={1} />
            </div>
          </>
        }>
        <div role="status" className="grid divide-y-2 divide-line @min-[32rem]/scale:grid-cols-2 @min-[32rem]/scale:divide-x-2 @min-[32rem]/scale:divide-y-0">
          <Way title="With keys" work={keys} people={people} servers={servers} room="min-h-[6.125rem]" />
          <Way title="With certificates" work={certificates} people={people} servers={servers} room="min-h-[4.625rem]" />
        </div>
      </Stage>
    </div>
  );
}
