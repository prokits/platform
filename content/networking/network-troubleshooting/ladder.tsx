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

/** In the order of the table in the lesson. `well` is what the command says if nothing is wrong, and `clears` what that rules out. */
const rungs: { id: Rung; name: string; command: string; well?: { out: string; says: string; clears: Rung[] } }[] = [
  {
    id: "link", name: "Card", command: "ip -br link show eth0",
    well: { out: "eth0  UP  [...] <BROADCAST,MULTICAST,UP,LOWER_UP>", says: "The network card is switched on, and the cable works.", clears: ["link"] },
  },
  {
    id: "address", name: "Address", command: "ip -br address show eth0",
    well: { out: "eth0  UP  10.20.0.3/24 [...]", says: "desk has the right address, and the network card is switched on.", clears: ["link", "address"] },
  },
  {
    id: "router", name: "Router", command: "ping -c 1 10.20.0.1",
    well: { out: "64 bytes from 10.20.0.1: icmp_seq=1 ttl=64 time=0.841 ms", says: "The router has answered. So the network card and the address of desk are fine too.", clears: ["link", "address", "router"] },
  },
  {
    id: "route", name: "Route", command: "ping -c 1 192.0.2.10",
    well: { out: "64 bytes from 192.0.2.10: icmp_seq=1 ttl=63 time=9.33 ms", says: "The other computer has answered. So packets can travel there and back, and the first four points are fine.", clears: ["link", "address", "router", "route"] },
  },
  {
    id: "name", name: "Name", command: "getent hosts outside.test",
    well: { out: "192.0.2.10      outside.test", says: "This is the right address, and it came from the name server on the router. So desk can reach the router. But this does not tell you whether desk has a route to `outside.test`.", clears: ["link", "address", "router", "name"] },
  },
  {
    id: "port", name: "Port", command: "nc -zv -w 5 outside.test 80",
    well: { out: "Connection to outside.test (192.0.2.10) 80 port [tcp/http] succeeded!", says: "desk can open a connection to this port. So only the program itself can still be the reason.", clears: ["link", "address", "router", "route", "name", "port"] },
  },
  { id: "program", name: "Program", command: "curl -m 5 http://outside.test/tides" },
];

const noConnection: Result = { out: "curl: (7) Failed to connect to outside.test port 80 after 27 ms: Could not connect to server", says: "desk has found an address for the name, but it could not open a connection.", left: ["route", "name", "port"] };
const noName = { says: "No name server has answered. Perhaps the name server does not work, or desk cannot reach it.", left: ["link", "address", "router", "name"] as Rung[] };

const faults: { at: Rung; end: string; fails: Partial<Record<Rung, Result>> }[] = [
  {
    at: "route", end: "desk has no default route. The router works, but desk does not know that it should send these packets to it.",
    fails: {
      program: noConnection,
      port: { out: "nc: connect to outside.test (192.0.2.10) port 80 (tcp) failed: Network is unreachable", says: "desk has found the right address for the name. But it has no route to this address.", left: ["route"] },
      route: { out: "ping: connect: Network is unreachable", says: "desk has no route to this address. This also happens if the network card is switched off, or if desk has no address.", left: ["link", "address", "route"] },
    },
  },
  {
    at: "port", end: "A firewall throws away all packets that come from port 80. Other packets, such as those of `ping`, get through.",
    fails: {
      program: { out: "curl: (28) Connection timed out after 5002 milliseconds", says: "desk has found an address for the name. But there was no answer from this address.", left: ["route", "name", "port"] },
      port: { out: "nc: connect to outside.test (192.0.2.10) port 80 (tcp) timed out: Operation now in progress", says: "The address is right, but there was no answer. So the reason is the route or the port.", left: ["route", "port"] },
    },
  },
  {
    at: "link", end: "The network card is switched off. `curl` only complained about the name, because it needs the network for the first time when it asks for the address.",
    fails: {
      program: { out: "curl: (6) Could not resolve host: outside.test", ...noName },
      port: { out: 'nc: getaddrinfo for host "outside.test" port 80: Temporary failure in name resolution', ...noName },
      name: { out: "(no output)", ...noName },
      route: { out: "ping: connect: Network is unreachable", says: "desk has no route to this address. This also happens if the network card is switched off, or if desk has no address.", left: ["link", "address", "route"] },
      router: { out: "ping: connect: Network is unreachable", says: "desk does not even have a route to its own network. This route exists only if the network card is switched on and has an address.", left: ["link", "address"] },
      address: { out: "eth0  DOWN  10.20.0.3/24", says: "desk has the right address, but the network card is `DOWN`.", left: ["link"] },
      link: { out: "eth0  DOWN  [...] <BROADCAST,MULTICAST>", says: "The network card is `DOWN`, and the words `UP` and `LOWER_UP` are missing.", left: ["link"] },
    },
  },
  {
    at: "name", end: "There is an old line for `outside.test` in the file `/etc/hosts` on desk, with the address 192.0.2.77. So desk did not ask the name server.",
    fails: {
      program: noConnection,
      port: { out: "nc: connect to outside.test (192.0.2.77) port 80 (tcp) failed: Network is unreachable", says: "Look at the address in this message. desk has tried 192.0.2.77, but this is not the address of `outside.test`.", left: ["name"] },
      name: { out: "192.0.2.77      outside.test", says: "desk has found an address, but it is the wrong one.", left: ["name"] },
    },
  },
  {
    at: "program", end: "This page does not exist on the web server. If a web server sends you an error message, the first six points are fine.",
    fails: { program: { out: "Not found", says: "The web server has received the question, and it has sent an answer. So the network works.", left: ["program"] } },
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
/** How many commands somebody needs who begins with the first point. */
const climbing = (fault: number) => all.findIndex((_, i) => remaining(fault, all.slice(0, i + 1)).length === 1) + 1;

const MOST = 3;
const plural = (n: number) => `${n} test${n === 1 ? "" : "s"}`;

/** Seven points, one fault, and a command for each point. What a command rules out is struck off. */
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
      <Gate done={done.length >= 2} hint={`Find two of the faults, and use at most ${MOST} tests for each of them.`} />
      <Stage title="Where is the fault?" aspect="auto" backdrop="plain" controlColumns={1}
        status={found ? { tone: used.length <= MOST ? "green" : "ink", text: `Found with ${plural(used.length)}` } : used.length > 0 ? { tone: "ink", text: plural(used.length) } : null}
        onReset={used.length > 0 ? () => begin(fault) : undefined}
        caption="These outputs were recorded on desk. The tests do not run on your own machines."
        controls={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button size="sm" onClick={() => begin((fault + 1) % faults.length)}>Next fault</Button>
            <p className="tabular text-sm font-semibold text-ink-2">Fault {fault + 1} of {faults.length}. You have found {done.length} with at most {MOST} tests.</p>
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
                    <strong><CodeText text={faults[fault].end} /></strong> If you had started with the first test, you would have needed {plural(climbing(fault))}.
                  </p>
                )}
              </>
            ) : (
              <p>desk cannot open the page <span className="font-mono text-[0.92em] font-medium">http://outside.test/tides</span>. The right address for this name is 192.0.2.10. Which test do you run first?</p>
            )}
          </div>
        }>
        <ol className="grid px-2 py-2 sm:px-3">
          {rungs.map(({ id, name, command }, index) => {
            const possible = left.includes(id);
            return (
              <li key={id}>
                <button type="button" aria-pressed={shown === id} onClick={() => choose(id)}
                  className={cn("flex min-h-12 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-sunken", shown === id && "bg-sunken")}>
                  <span aria-hidden className={cn("h-9 w-1.5 shrink-0 rounded-full", found && possible ? "bg-orange" : possible ? "bg-accent" : "bg-line")} />
                  <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
                    <span className={cn("block text-sm font-bold sm:w-24 sm:shrink-0", !possible && "text-ink-3")}>{index + 1}. {name}</span>
                    <span className={cn("block font-mono text-[0.78125rem] leading-snug font-medium [overflow-wrap:anywhere]", possible ? "text-ink-2" : "text-ink-3")}>{command}</span>
                  </span>
                  <span className={cn("flex shrink-0 items-center gap-1 text-[0.8125rem] font-bold", found && possible ? "text-orange" : possible ? "text-accent" : "text-ink-3")}>
                    {!possible && <Check aria-hidden className="size-3.5" strokeWidth={2.75} />}
                    {found && possible ? "the fault" : possible ? "possible" : "not this"}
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
