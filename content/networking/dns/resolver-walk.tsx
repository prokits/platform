"use client";

import { useRef, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { useGate } from "@/components/lesson";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/*
 * docs/curriculum/linux/captures/dig-trace-debian.txt: `dig +trace www.debian.org`, the same question to a.root-servers.net,
 * and to 1.1.1.1. Every name, number and time here is from there. Asking a server a second time shows its recorded answer.
 */
type Records = { name: string; ttl: number; type: "NS" | "A"; data: string[] };
type Reply = { from: string; ms: number; records: Records };

const replies: Reply[] = [
  {
    from: "c.root-servers.net",
    ms: 159,
    records: { name: "org.", ttl: 172800, type: "NS", data: ["v0n0.pir-ns.org.", "v0n1.pir-ns.org.", "v0n2.pir-ns.org.", "v0n3.pir-ns.org.", "v2n0.pir-ns.org.", "v2n1.pir-ns.org."] },
  },
  {
    from: "v0n3.pir-ns.org",
    ms: 40,
    records: { name: "debian.org.", ttl: 3600, type: "NS", data: ["dns4.easydns.info.", "nsp.dnsnode.net.", "sec1.rcode0.net.", "sec2.rcode0.net."] },
  },
  {
    from: "nsp.dnsnode.net",
    ms: 163,
    records: { name: "www.debian.org.", ttl: 28800, type: "NS", data: ["geo1.debian.org.", "geo2.debian.org.", "geo3.debian.org."] },
  },
  {
    from: "geo2.debian.org",
    ms: 231,
    records: { name: "www.debian.org.", ttl: 300, type: "A", data: ["140.211.166.200", "128.31.0.62", "130.89.148.77"] },
  },
];

/** `ms` is there if a question was sent. Without `why` it is the way on. */
type Choice = { ask: string; plain?: true; ms?: number; why?: string };

const choices: Choice[][] = [
  [
    { ask: "www.debian.org", why: "You cannot send a question to this computer, because you do not know its address yet. This address is what you are looking for." },
    { ask: "c.root-servers.net", ms: 159 },
    { ask: "1.1.1.1", why: "This is a public resolver, and it would tell you the address: `130.89.148.77`. But it has only stored the answer after it had asked the other servers itself. In this exercise, you are the resolver, so please find the way without its help." },
  ],
  [
    { ask: "a.root-servers.net", ms: 138, why: "This is another root server, and it gives you the same six names again. All root servers have the same list. They only know who is responsible for `org`." },
    { ask: "A server of debian.org", plain: true, why: "This would be the right server, but you do not know its name yet. The six servers in the last answer are responsible for `org`, and not for `debian.org`." },
    { ask: "v0n3.pir-ns.org", ms: 40 },
  ],
  [
    { ask: "nsp.dnsnode.net", ms: 163 },
    { ask: "v0n3.pir-ns.org", ms: 40, why: "You get the same four names again. The servers of `org` know who is responsible for `debian.org`, but they do not know the names inside this domain." },
    { ask: "c.root-servers.net", ms: 159, why: "This is the root server again, and it gives you the six names of the servers for `org`. It does not know more than this." },
  ],
  [
    { ask: "nsp.dnsnode.net", ms: 163, why: "You get the same three names again. This server is responsible for `debian.org`, but other servers are responsible for `www.debian.org`." },
    { ask: "Nobody. These three are the addresses", plain: true, why: "The last answer contains three names, and its type is `NS`, which stands for name server. So these are servers that you can ask. An address would have the type `A`." },
    { ask: "geo2.debian.org", ms: 231 },
  ],
];

const labels = ["www.", "debian.", "org", "."];
/** What each of the four servers is responsible for. */
const zones = [".", "org.", "debian.org.", "www.debian.org."];

function long(seconds: number): string {
  if (seconds >= 172800) return `${seconds / 86400} days`;
  if (seconds > 3600) return `${seconds / 3600} hours`;
  return seconds === 3600 ? "1 hour" : `${seconds / 60} minutes`;
}

/** What is known at this point: a list of servers to ask, or the addresses. */
function Known({ records }: { records?: Records }) {
  if (!records)
    return (
      <p className="leading-relaxed">
        You know the names and addresses of the 13 root servers, from <span className="font-mono text-sm font-semibold">a.root-servers.net</span> to <span className="font-mono text-sm font-semibold">m.root-servers.net</span>. This list
        comes with every resolver.
      </p>
    );
  const found = records.type === "A";
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <span className="font-mono text-[0.9375rem] font-bold">{records.name}</span>
        <span className={cn("rounded-xs px-1.5 font-mono text-sm font-bold", found ? "bg-green-soft text-green" : "bg-violet-soft text-violet")}>{records.type}</span>
        <span className="text-sm text-ink-2">{found ? "These are the addresses" : "You can ask these servers"}. The answer may be stored for <span className="tabular whitespace-nowrap">{records.ttl.toLocaleString("en-GB")} s</span> ({long(records.ttl)}).</span>
      </p>
      <ul className="mt-2 grid gap-x-6 gap-y-0.5 font-mono text-sm sm:grid-cols-2">
        {records.data.map((one) => <li key={one}>{one}</li>)}
      </ul>
    </>
  );
}

/** From the root to the addresses of www.debian.org, one question at a time. The reader is the resolver. */
export function ResolverWalk() {
  const [level, setLevel] = useState(0);
  const [sent, setSent] = useState({ count: 0, ms: 0 });
  const [picked, setPicked] = useState<number | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const gate = useGate({ hint: "Ask one server after another until you have the address of www.debian.org." });

  const found = level === replies.length;
  const wrong = picked === null ? undefined : choices[level]?.[picked];

  const pick = (index: number) => {
    const { ms, why } = choices[level][index];
    if (ms) setSent({ count: sent.count + 1, ms: sent.ms + ms });
    if (why) return setPicked(index);
    setPicked(null);
    setLevel(level + 1);
    if (level + 1 < replies.length) return;
    gate.pass();
    // The buttons are gone, so the keyboard goes on from the result.
    end.current?.focus({ preventScroll: true });
  };
  const reset = () => {
    setLevel(0);
    setSent({ count: 0, ms: 0 });
    setPicked(null);
  };

  return (
    <Stage
      title="You are the resolver"
      aspect="auto"
      backdrop="plain"
      status={found ? { tone: "green", text: "Found" } : sent.count > 0 ? { tone: "ink", text: `${sent.count} ${sent.count === 1 ? "question" : "questions"} sent` } : null}
      onReset={sent.count > 0 || picked !== null ? reset : undefined}
      caption={<>These answers were recorded with <span className="font-mono">dig</span> on 27 December 2026, on a computer with an internet connection.</>}
      readouts={
        <div ref={end} tabIndex={-1} className="@container/walk px-4 py-4 outline-none sm:px-5">
          {!found && (
            <>
              <p id="walk-question" className="font-bold">Which server do you ask {level > 0 ? "next" : "first"}?</p>
              <div role="group" aria-labelledby="walk-question" className="mt-2.5 grid gap-2.5 @min-[34rem]/walk:grid-cols-3">
                {choices[level].map(({ ask, plain }, i) => (
                  <Button key={i} size="sm" onClick={() => pick(i)} className={cn("h-auto! min-h-11 py-1.5 leading-snug whitespace-normal!", !plain && "font-mono text-[0.8125rem]", picked === i && "border-orange!")}>
                    {ask}
                  </Button>
                ))}
              </div>
            </>
          )}
          <div role="status" className="leading-relaxed">
            {wrong?.why && <p className="mt-3.5"><CodeText text={wrong.why} /></p>}
            {picked === null && level > 0 && !found && (
              <p className="mt-3.5"><span className="font-mono text-[0.92em] font-medium">{replies[level - 1].from}</span> does not know the address. But it has told you the names of other servers that may know it.</p>
            )}
            {found && (
              <p>
                You have found the address. There are three addresses, and you can use any of them. {sent.count > replies.length ? `You sent ${sent.count} questions, and four are necessary.` : "You sent four questions, and this is the smallest possible number."}{" "}
                The questions took <span className="tabular font-bold">{sent.ms} ms</span> in total. With many other domains, three questions are enough. But Debian has separate servers
                for <span className="font-mono text-[0.92em] font-medium">www</span>, and their answers may only be stored for five minutes.
              </p>
            )}
          </div>
        </div>
      }
    >
      <div className="px-4 pt-4 pb-4 sm:px-5">
        <p className="font-mono text-xl font-bold sm:text-2xl" aria-label="www.debian.org.">
          {labels.map((label, i) => (
            <span key={label} aria-hidden className={cn("border-b-4 py-1", labels.length - 1 - i > level ? "border-line text-ink-3" : found ? "border-green text-green" : "border-accent text-accent")}>{label}</span>
          ))}
        </p>
        {level > 0 && (
          <table className="mt-4 w-full text-left text-xs leading-6 sm:text-sm">
            <thead>
              <tr className="text-ink-2">
                <th className="font-semibold">Responsible for</th>
                <th className="font-semibold">Server</th>
                <th className="text-right font-semibold">Time</th>
              </tr>
            </thead>
            <tbody>
              {replies.slice(0, level).map((reply, i) => (
                <tr key={reply.from}>
                  <td className="pr-2 font-mono font-semibold text-accent">{zones[i]}</td>
                  <td className="pr-2 font-mono font-semibold">{reply.from}</td>
                  <td className="tabular text-right whitespace-nowrap text-ink-2">{reply.ms} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className={cn("mt-4 min-h-32 rounded-md border-2 px-3.5 py-3", found ? "border-green" : "border-line")}>
          <p className="mb-1.5 text-sm font-bold text-ink-2">{level === 0 ? "What you know" : "The last answer"}</p>
          <Known records={replies[level - 1]?.records} />
        </div>
      </div>
    </Stage>
  );
}
