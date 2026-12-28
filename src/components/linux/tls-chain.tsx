"use client";

import { Check, LoaderCircle, X } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { Stage } from "@/components/stage";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { useMachine } from "@/lib/machine/machine";
import { Gate, labControls, machineFailed, useReading } from "./room/shared";
import { type Certificate, type Setting, type Verdict, chainQuery, check, command, common, readChain } from "./room/tls";
import { debianChain, debianFields } from "./room/tls-recording";

type Goal = "breaks" | "trusted";
export type TlsChainProps = {
  /** The recorded chain of www.debian.org, or what port 443 of gull hands out now. */
  source?: "debian" | "gull";
  /** Hold the step until two different questions were made to fail, or until gull's certificate passes all four. */
  gate?: Goal;
};

const hints: Record<Goal, string> = {
  breaks: "Change the settings so that two different questions are answered with no.",
  trusted: "All four questions should be answered with yes.",
};
const DAY = 86_400_000;
const setups = {
  debian: { names: ["www.debian.org", "debian.org", "gull"], later: Date.UTC(2027, 3, 1) },
  gull: { names: ["gull.station.internal", "gull", "10.20.0.2"], later: undefined },
};
// Browsers do not agree on "Sep" and "Sept", and the server's page must say the same as theirs.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (t: number) => {
  const date = new Date(t);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
};

function Mark({ good }: { good?: boolean }) {
  if (good === undefined) return <span aria-hidden className="size-5 shrink-0 rounded-full border-2 border-line-strong" />;
  const Icon = good ? Check : X;
  return (
    <span className={cn("grid size-5 shrink-0 place-items-center rounded-full text-bg", good ? "bg-green" : "bg-red")}>
      <Icon className="size-3.5" strokeWidth={3.5} aria-label={good ? "Yes:" : "No:"} />
    </span>
  );
}

function Card({ of, at, leaf, away, wrongDate }: { of: Certificate; at: number; leaf: boolean; away?: boolean; wrongDate: boolean }) {
  const [ends, begins] = [of.until < at, of.from > at];
  return (
    <div className={cn("rounded-md border-2 px-3 py-2", of.kept ? "border-accent bg-accent-soft" : "border-line-strong bg-surface", away && "border-dashed opacity-45")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="min-w-0 font-mono text-[15px] font-bold [overflow-wrap:anywhere]">{of.name}</p>
        <p className="text-[13px] font-semibold text-ink-2">{away ? (of.kept ? "removed from desk" : "not sent") : of.kept ? "stored on desk" : leaf ? "the certificate of the website" : "also sent by the server"}</p>
      </div>
      <dl className="mt-0.5 grid grid-cols-[auto_1fr] gap-x-3 text-[13px] leading-5">
        {leaf && <><dt className="text-ink-2">Names</dt><dd className="font-mono [overflow-wrap:anywhere]">{of.names.join(", ") || "none"}</dd></>}
        <dt className="text-ink-2">Valid</dt>
        <dd className={cn(wrongDate && "font-bold text-red")}>{day(of.from)} to {day(of.until)}{wrongDate && (ends ? ", expired" : begins ? ", not valid yet" : "")}</dd>
        <dt className="text-ink-2">May sign others</dt><dd>{of.ca ? "yes" : "no"}</dd>
      </dl>
    </div>
  );
}

function Link({ by, state }: { by: string; state?: "fits" | "gap" | "bad" | "unread" }) {
  return (
    <p className="flex items-center gap-2 py-1.5 pl-3 text-[13px] leading-5">
      <Mark good={state === "fits" ? true : state === "gap" || state === "bad" ? false : undefined} />
      <span className="min-w-0"><span className="text-ink-2">Signed by</span> <strong className="font-mono">{by}</strong>
        <span className={cn(state === "fits" ? "text-green" : "text-red", "font-semibold")}>{state === "fits" ? ", and the signature is right" : state === "gap" ? ", but this certificate is missing" : state === "bad" ? ", but the signature is wrong" : ""}</span>
      </span>
    </p>
  );
}

function Choice<T>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; text: ReactNode }[]; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 w-full text-sm font-bold sm:w-20">{label}</span>
      {options.map((o, i) => (
        <button key={i} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={cn("rounded-full border-2 px-3 text-[13px] font-bold", o.value === value ? "border-accent text-accent" : "border-line-strong text-ink-2 hover:text-ink")}>
          {o.text}
        </button>
      ))}
    </div>
  );
}

/** A chain of certificates, link by link, and the four questions a client asks of it. openssl on desk answers them. */
export function TlsChain({ source = "debian", gate }: TlsChainProps) {
  const { phase, busy, hosts, run } = useMachine();
  const setup = setups[source];
  const { ref, text } = useReading(chainQuery, source === "debian" ? debianChain : "", "poll", source === "debian" ? 60_000 : 3000, hosts.includes("desk") ? "desk" : "gull");
  const live = text !== undefined;
  // The clock is on the first line, and it is not a reason to look at the certificates again.
  const shown = text ?? (source === "debian" ? debianFields : "0");
  const certificates = shown.slice(shown.indexOf("\n") + 1);
  const { chain, now } = useMemo(() => {
    const read = readChain(`${shown.split("\n")[0]}\n${certificates}`);
    return { chain: read.chain, now: read.now };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [certificates]);

  const [name, setName] = useState(setup.names[0]);
  const [late, setLate] = useState(false);
  const [middle, setMiddle] = useState(true);
  const [root, setRoot] = useState(true);
  const [verdict, setVerdict] = useState<{ key: string; of?: Verdict }>();
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
  const [passed, setPassed] = useState(false);

  const at = late ? (setup.later ?? now + 120 * DAY) : now;
  const setting: Setting = { name, time: late ? at : undefined, root };
  const kept = chain.find((c) => c.kept);
  const all = chain.filter((c) => !c.kept);
  const sent = middle ? all : all.filter((_, i) => i !== 1);
  const key = JSON.stringify([run, certificates.length, chain[0]?.from, name, late, middle, root]);
  const ready = live && phase === "ready" && !busy && chain.length > 0;

  useEffect(() => {
    if (!ready || verdict?.key === key) return;
    let gone = false;
    const timer = window.setTimeout(async () => {
      const of = await check(sent, setting).catch(() => undefined);
      if (gone) return;
      setVerdict({ key, of });
      if (!of) return;
      const no = [!of.named && "name", sent.some((c) => c.from > at || c.until < at) && "date", !of.signed && "signature", !of.trusted && "trust"].filter((q): q is string => Boolean(q));
      setBroken((old) => new Set([...old, ...no.slice(0, 1)]));
      if (no.length === 0) setPassed(true);
    }, 150);
    return () => { gone = true; window.clearTimeout(timer); };
    // The key stands for everything that is asked: a new reading of the same certificates must not start over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);

  const v = ready && verdict?.key === key ? verdict.of : undefined;
  const dated = [...sent, ...(kept && root ? [kept] : [])].find((c) => c.from > at || c.until < at);
  const upTo = v ? (v.missing ?? sent.length) : -1;
  const signer = common(sent.at(-1)?.issuer ?? "");
  const questions: { ask: string; good?: boolean; why?: ReactNode }[] = v && sent[0] ? [
    { ask: "Is it for this name?", good: v.named, why: v.named ? undefined : <>The certificate is only for {sent[0].names.join(" and ") || "the owner, and it has no list of names"}.</> },
    { ask: "Is it valid today?", good: !dated, why: dated && <>{dated.name} {dated.until < at ? `expired on ${day(dated.until)}` : `is not valid before ${day(dated.from)}`}.</> },
    { ask: "Are all signatures right?", good: v.signed, why: v.missing !== undefined ? <>desk cannot check the signature on {sent[v.missing].name}, because the next certificate is missing.</> : v.signed && !v.trusted && signer !== sent[sent.length - 1].name ? <>desk has checked all of them except the last one, because it does not have the key of {signer}.</> : undefined },
    { ask: "Does it end with an authority that desk trusts?", good: v.trusted, why: v.trusted ? <>{kept?.name ?? signer} is in <code>/etc/ssl/certs</code>.</> : v.missing !== undefined ? <>The chain is not complete.</> : <>{signer} is not in <code>/etc/ssl/certs</code>.</> },
  ] : ["Is it for this name?", "Is it valid today?", "Are all signatures right?", "Does it end with an authority that desk trusts?"].map((ask) => ({ ask }));
  const good = questions.every((q) => q.good);

  return (
    <div ref={ref} className="min-w-0" data-enter-passthrough>
      {gate && <Gate done={gate === "breaks" ? broken.size >= 2 : passed} hint={hints[gate]} />}
      <Stage title={<>Chain of <span className="font-mono">{source === "debian" ? "www.debian.org" : "gull"}</span></>} aspect="auto" backdrop="plain" className={labControls}
        status={v ? (good ? { tone: "green", text: "Accepted" } : { tone: "red", text: "Refused" }) : source === "debian" ? { tone: "ink", text: "Recorded" } : null}
        caption={<>{phase === "failed" && `${machineFailed} `}{source === "debian" ? "The server sent these certificates on 27 December 2026. " : "gull sends this on port 443. "}openssl on desk checks the chain.</>}>
        {chain.length === 0 ? (
          <p className="px-6 py-14 text-center text-sm text-ink-2">{live ? "gull does not send a certificate on port 443 yet." : "You can see the certificates when the machines have started."}</p>
        ) : (
          <>
            <div className="grid gap-1.5 border-b-2 border-line p-3 sm:px-4">
              <Choice label="Website" value={name} onChange={setName} options={setup.names.map((value) => ({ value, text: <span className="font-mono">{value}</span> }))} />
              <Choice label="Today is" value={late} onChange={setLate} options={[{ value: false, text: day(now) }, { value: true, text: day(setup.later ?? now + 120 * DAY) }]} />
              <div className="flex flex-wrap gap-x-5">
                {all.length > 1 && <Switch checked={middle} onChange={setMiddle} label={<>The server sends {all[1].name}</>} />}
                {kept && <Switch checked={root} onChange={setRoot} label={<>desk trusts {kept.name}</>} />}
              </div>
            </div>
            <ol className="p-3 sm:px-4">
              {chain.map((c, i) => {
                const away = c.kept ? !root : !middle && i === 1;
                const place = sent.indexOf(c);
                const next = chain[i + 1];
                const nextAway = next && (next.kept ? !root : !middle && i + 1 === 1);
                const own = c.subject === c.issuer;
                return (
                  <li key={c.subject}>
                    <Card of={c} at={at} leaf={i === 0} away={away} wrongDate={!away && (c.from > at || c.until < at)} />
                    {!own && <Link by={common(c.issuer)} state={!v || away ? undefined : nextAway || !next ? "gap" : place > upTo ? undefined : place < upTo || v.signed ? "fits" : "bad"} />}
                  </li>
                );
              })}
            </ol>
            <ul className="grid gap-1.5 border-t-2 border-line bg-surface p-3 text-sm leading-5 sm:px-4" aria-label="What a client asks">
              {questions.map((q) => (
                <li key={q.ask} className="flex gap-2"><Mark good={q.good} /><span className="min-w-0"><strong>{q.ask}</strong>{q.why && <span className="text-ink-2"> {q.why}</span>}</span></li>
              ))}
            </ul>
            <div role="status" className="min-h-24 border-t-2 border-line p-3 sm:px-4">
              {v ? (
                <pre className="font-mono text-[13px] leading-5 whitespace-pre-wrap [overflow-wrap:anywhere]"><strong>{command(setting, sent.length > 1).split(" ").map((word, i) => <span key={i}>{i > 0 && " "}<span className="inline-block">{word}</span></span>)}</strong>{"\n"}<span className="text-ink-2">{v.said}</span></pre>
              ) : (
                <p className="flex items-center gap-2 text-sm text-ink-2">
                  {ready && !verdict?.of && verdict?.key === key ? "openssl did not answer. Change a setting to try again." : ready ? <><LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />openssl is checking.</> : "openssl can check the chain when the machines have started."}
                </p>
              )}
            </div>
          </>
        )}
      </Stage>
    </div>
  );
}
