"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/*
 * Every output was recorded on desk, with one fault at a time: no default route, a filter that drops what comes from port 80,
 * the card switched off, and an old line in /etc/hosts. outside.test really has no page /tides. Long lines are cut.
 */
type Rung = "link" | "address" | "router" | "route" | "name" | "port" | "program";
type Result = { out: string; says: string; left: Rung[] };

/** From the bottom up. `well` is what the command says if nothing is wrong, and `clears` what that rules out. */
const rungs: { id: Rung; name: string; command: string; well?: { out: string; says: string; clears: Rung[] } }[] = [
  {
    id: "link", name: "Link", command: "ip -br link show eth0",
    well: { out: "eth0  UP  [...] <BROADCAST,MULTICAST,UP,LOWER_UP>", says: "The card is on, and has a signal from the other side.", clears: ["link"] },
  },
  {
    id: "address", name: "Address", command: "ip -br address show eth0",
    well: { out: "eth0  UP  10.20.0.3/24 [...]", says: "The right address, on a card that is up.", clears: ["link", "address"] },
  },
  {
    id: "router", name: "Neighbour", command: "ping -c 1 10.20.0.1",
    well: { out: "64 bytes from 10.20.0.1: icmp_seq=1 ttl=64 time=0.841 ms", says: "The router has answered, so desk's own network is in order.", clears: ["link", "address", "router"] },
  },
  {
    id: "route", name: "Route", command: "ping -c 1 192.0.2.10",
    well: { out: "64 bytes from 192.0.2.10: icmp_seq=1 ttl=63 time=9.33 ms", says: "The far computer has answered. The way there and back is in order, with all that it needs.", clears: ["link", "address", "router", "route"] },
  },
  {
    id: "name", name: "Name", command: "getent hosts outside.test",
    well: { out: "192.0.2.10      outside.test", says: "The right address, from the name server on the router. So desk's own network is in order too. It says nothing about the route to `outside.test`.", clears: ["link", "address", "router", "name"] },
  },
  {
    id: "port", name: "Port", command: "nc -zv -w 5 outside.test 80",
    well: { out: "Connection to outside.test (192.0.2.10) 80 port [tcp/http] succeeded!", says: "A connection. Only the program itself is left.", clears: ["link", "address", "router", "route", "name", "port"] },
  },
  { id: "program", name: "Program", command: "curl -m 5 http://outside.test/tides" },
];

const noConnection: Result = { out: "curl: (7) Failed to connect to outside.test port 80 after 27 ms: Could not connect to server", says: "The name led to some address, so a name server or a file has answered. The connection failed.", left: ["route", "name", "port"] };
const noName = { says: "No name server has answered. That can be the name server, or anything on the way to it.", left: ["link", "address", "router", "name"] as Rung[] };

const faults: { at: Rung; end: string; fails: Partial<Record<Rung, Result>> }[] = [
  {
    at: "route", end: "desk has no default route. The router is there, and desk does not know what it is for.",
    fails: {
      program: noConnection,
      port: { out: "nc: connect to outside.test (192.0.2.10) port 80 (tcp) failed: Network is unreachable", says: "The name server has answered, with the right address. But desk has no route there.", left: ["route"] },
      route: { out: "ping: connect: Network is unreachable", says: "desk itself says that it has no route. Without a card or an address it has none either.", left: ["link", "address", "route"] },
    },
  },
  {
    at: "port", end: "A filter throws away what comes from port 80. A ping gets through.",
    fails: {
      program: { out: "curl: (28) Connection timed out after 5002 milliseconds", says: "The name led to some address. From there comes nothing at all.", left: ["route", "name", "port"] },
      port: { out: "nc: connect to outside.test (192.0.2.10) port 80 (tcp) timed out: Operation now in progress", says: "The right address, and silence. It is the way, or port 80.", left: ["route", "port"] },
    },
  },
  {
    at: "link", end: "The card is switched off. `curl` blamed the name, because looking it up was the first thing that needed a network.",
    fails: {
      program: { out: "curl: (6) Could not resolve host: outside.test", ...noName },
      port: { out: 'nc: getaddrinfo for host "outside.test" port 80: Temporary failure in name resolution', ...noName },
      name: { out: "(nothing)", ...noName },
      route: { out: "ping: connect: Network is unreachable", says: "desk itself says that it has no route. Without a card or an address it has none either.", left: ["link", "address", "route"] },
      router: { out: "ping: connect: Network is unreachable", says: "No route even to a neighbour. That one comes with the card and its address.", left: ["link", "address"] },
      address: { out: "eth0  DOWN  10.20.0.3/24", says: "The address is there, and the card is down.", left: ["link"] },
      link: { out: "eth0  DOWN  [...] <BROADCAST,MULTICAST>", says: "Neither `UP` nor `LOWER_UP`.", left: ["link"] },
    },
  },
  {
    at: "name", end: "An old line in desk's `/etc/hosts` has 192.0.2.77 for this name. Nobody asked the name server.",
    fails: {
      program: noConnection,
      port: { out: "nc: connect to outside.test (192.0.2.77) port 80 (tcp) failed: Network is unreachable", says: "Look at the address that it tried: 192.0.2.77.", left: ["name"] },
      name: { out: "192.0.2.77      outside.test", says: "An answer, and not the right one.", left: ["name"] },
    },
  },
  {
    at: "program", end: "The page does not exist. An error from the program is proof that all six rungs below it hold.",
    fails: { program: { out: "Not found", says: "Something at the far end has understood the question and answered it.", left: ["program"] } },
  },
];

const all = rungs.map((rung) => rung.id);
const run = (fault: number, id: Rung): Result => {
  const failed = faults[fault].fails[id];
  if (failed) return failed;
  const { out, says, clears } = rungs.find((rung) => rung.id === id)!.well!;
  return { out, says, left: all.filter((one) => !clears.includes(one)) };
};
/** What can still be wrong after these commands. */
const remaining = (fault: number, used: Rung[]) => used.reduce((left, id) => left.filter((one) => run(fault, id).left.includes(one)), all);
/** How many commands somebody needs who begins at the bottom. */
const climbing = (fault: number) => all.findIndex((_, i) => remaining(fault, all.slice(0, i + 1)).length === 1) + 1;

const MOST = 3;
const plural = (n: number) => `${n} command${n === 1 ? "" : "s"}`;

/** Seven rungs, one fault, and a command for each rung. What a command rules out is struck off. */
export function Ladder() {
  const [fault, setFault] = useState(0);
  const [used, setUsed] = useState<Rung[]>([]);
  const [shown, setShown] = useState<Rung | null>(null);
  const [done, setDone] = useState<number[]>([]);

  const left = remaining(fault, used);
  const found = left.length === 1;
  const result = shown && run(fault, shown);

  const choose = (id: Rung) => {
    setShown(id);
    if (found || used.includes(id)) return;
    const now = [...used, id];
    setUsed(now);
    if (remaining(fault, now).length === 1 && now.length <= MOST && !done.includes(fault)) setDone([...done, fault]);
  };
  const begin = (index: number) => {
    setFault(index);
    setUsed([]);
    setShown(null);
  };

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={done.length >= 2} hint={`Find two of the faults, each with at most ${MOST} commands.`} />
      <Stage title="Where is it?" aspect="auto" backdrop="plain" controlColumns={1}
        status={found ? { tone: used.length <= MOST ? "green" : "ink", text: `Found with ${used.length}` } : used.length > 0 ? { tone: "ink", text: plural(used.length) } : null}
        onReset={used.length > 0 ? () => begin(fault) : undefined}
        caption="Recorded on desk, with one fault at a time. Your own desk is not asked."
        controls={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button size="sm" onClick={() => begin((fault + 1) % faults.length)}>Another fault</Button>
            <p className="tabular text-sm font-semibold text-ink-2">Fault {fault + 1} of {faults.length}. Found with at most {MOST}: {done.length}</p>
          </div>
        }
        readouts={
          <div role="status" className="grid min-h-[13.5rem] content-start gap-1.5 px-4 py-3.5 text-[0.9375rem] leading-relaxed sm:min-h-[11.5rem] sm:px-5">
            {result && shown ? (
              <>
                <p className="font-mono text-[0.8125rem] leading-normal font-bold [overflow-wrap:anywhere]">$ {rungs.find((rung) => rung.id === shown)!.command}</p>
                <p className="font-mono text-[0.8125rem] leading-normal [overflow-wrap:anywhere]">{result.out}</p>
                <p><CodeText text={result.says} /></p>
                {found && (
                  <p>
                    <strong><CodeText text={faults[fault].end} /></strong> From the bottom up you would have needed {plural(climbing(fault))}.
                  </p>
                )}
              </>
            ) : (
              <p>Nothing is known yet, only that desk does not get <span className="font-mono text-[0.92em] font-medium">http://outside.test/tides</span>. The address of outside.test is 192.0.2.10. Which command first?</p>
            )}
          </div>
        }>
        <ol reversed className="grid px-2 py-2 sm:px-3">
          {[...rungs].reverse().map(({ id, name, command }) => {
            const possible = left.includes(id);
            return (
              <li key={id}>
                <button type="button" aria-pressed={shown === id} onClick={() => choose(id)}
                  className={cn("flex min-h-12 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-sunken", shown === id && "bg-sunken")}>
                  <span aria-hidden className={cn("h-9 w-1.5 shrink-0 rounded-full", found && possible ? "bg-orange" : possible ? "bg-accent" : "bg-line")} />
                  <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
                    <span className={cn("block text-sm font-bold sm:w-24 sm:shrink-0", !possible && "text-ink-3")}>{name}</span>
                    <span className={cn("block font-mono text-[0.78125rem] leading-snug font-medium [overflow-wrap:anywhere]", possible ? "text-ink-2" : "text-ink-3")}>{command}</span>
                  </span>
                  <span className={cn("flex shrink-0 items-center gap-1 text-[0.8125rem] font-bold", found && possible ? "text-orange" : possible ? "text-accent" : "text-ink-3")}>
                    {!possible && <Check aria-hidden className="size-3.5" strokeWidth={2.75} />}
                    {found && possible ? "here" : possible ? "possible" : "ruled out"}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </Stage>
    </div>
  );
}
