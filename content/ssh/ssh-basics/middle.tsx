"use client";

import { type ReactNode, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate, labControls } from "@/components/linux/room/shared";
import { Stage, type StageStatus } from "@/components/stage";
import { cn } from "@/lib/cn";

/*
 * What desk says was tried on the lab's machines: with a gull that had a new host key, and with a proxy between the two
 * that changed one bit of the signature. That a signature is of no use in another connection is F-A79.
 */
type Login = "new" | "known" | "key";
type Move = "pass" | "theirs" | "own";

const logins: { value: Login; label: string }[] = [
  { value: "new", label: "First login, `yes` without comparing" },
  { value: "known", label: "gull's key is in `known_hosts`" },
  { value: "key", label: "As the first, but with a key and no password" },
];
const moves: { value: Move; label: string }[] = [
  { value: "pass", label: "Pass everything on, and read" },
  { value: "theirs", label: "Answer, and show gull's public key" },
  { value: "own", label: "Answer, and show a key of your own" },
];

type Link = "shared" | "yours" | "broken" | "none";
type Result = { status: StageStatus; links: [Link, Link]; shows: string; have: string; why: string };

const hangsUp: StageStatus = { tone: "red", text: "desk hangs up" };

function result(login: Login, move: Move): Result {
  if (move === "pass")
    return {
      status: { tone: "ink", text: "Sealed bytes" },
      links: ["shared", "shared"],
      shows: login === "key" ? "`learner@gull:~$`" : "`learner@gull's password:`",
      have: "Who talks to whom, when, and how much.",
      why: "desk and gull have worked out a secret. You saw both halves go by, and they are not enough to work it out too. What comes after that is sealed with it.",
    };
  if (move === "theirs")
    return {
      status: hangsUp,
      links: ["broken", "none"],
      shows: "`incorrect signature`",
      have: "Nothing.",
      why: `gull's public key is no secret, and ${login === "known" ? "it is the one that desk expects" : "its fingerprint is right"}. But desk also wants a signature under what the two of you have agreed on, and only the private key on gull can make that.`,
    };
  if (login === "known")
    return {
      status: hangsUp,
      links: ["broken", "none"],
      shows: "`REMOTE HOST IDENTIFICATION HAS CHANGED!`",
      have: "Nothing, not even the name of the account.",
      why: "Your key is not the one that desk has written down. It hangs up before it has sent a name or a password.",
    };
  if (login === "key")
    return {
      status: { tone: "ink", text: "No password" },
      links: ["yours", "none"],
      shows: "What you like. You are the server.",
      have: "The name of the account, its public key and a signature.",
      why: "The signature is good for this connection only, the one between desk and you, so gull does not let you in with it. But desk is connected to you. If you show it a prompt, you read what is typed there.",
    };
  return {
    status: { tone: "green", text: "You have the password" },
    links: ["yours", "yours"],
    shows: "`learner@gull's password:`",
    have: "The password, and then all that is typed and shown.",
    why: "desk shares its secret with you and takes you for gull. You log in to gull with the password and pass everything on, so nobody notices. desk has even written your key down as gull's.",
  };
}

const lines: Record<Link, { line: string; ink: string; text: string }> = {
  shared: { line: "border-accent", ink: "text-accent", text: "sealed" },
  yours: { line: "border-green", ink: "text-green", text: "you read it" },
  broken: { line: "border-red border-dashed", ink: "text-red", text: "ended" },
  none: { line: "border-line border-dashed", ink: "text-ink-3", text: "nothing" },
};

function Wire({ link }: { link: Link }) {
  const { line, ink, text } = lines[link];
  return (
    <span className="grid min-w-0 flex-1 gap-1 text-center">
      <span className={cn("text-xs leading-4 font-semibold sm:text-[13px]", ink)}>{text}</span>
      <span className={cn("border-t-4", line)} />
      <span className="h-4" />
    </span>
  );
}

function Computer({ children, you = false }: { children: ReactNode; you?: boolean }) {
  return <span className={cn("shrink-0 rounded-md px-3 py-2 font-mono text-sm font-bold sm:px-4 sm:text-base", you ? "bg-orange-soft text-orange" : "bg-panel text-panel-ink")}>{children}</span>;
}

function Choice<T extends string>({ title, options, value, onChange }: { title: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={title} className="grid content-start gap-1.5">
      <p aria-hidden className="text-sm font-bold">{title}</p>
      <div className="grid gap-1.5">
        {options.map((option) => (
          <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}
            className={cn("rounded-md border-2 px-3 py-1.5 text-left text-sm leading-snug font-semibold", option.value === value ? "border-accent bg-accent-soft text-ink" : "border-line-strong text-ink-2 hover:text-ink")}>
            <CodeText text={option.label} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Three ways to log in and three things that a computer between desk and gull can do, with what it gets each time. */
export function Middle() {
  const [login, setLogin] = useState<Login>("new");
  const [move, setMove] = useState<Move>("pass");
  const [seen, setSeen] = useState<string[]>([]);
  const { status, links, shows, have, why } = result(login, move);

  const choose = (next: { login?: Login; move?: Move }) => {
    const now = { login, move, ...next };
    setLogin(now.login);
    setMove(now.move);
    setSeen([...seen, `${now.login} ${now.move}`]);
  };

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={seen.includes("new own") && seen.includes("known own")} hint="Get the password. Then try the same where desk has gull's key." />
      <Stage title="Between desk and gull" aspect="auto" backdrop="plain" className={cn("@container/middle", labControls)} status={status}
        controls={
          <>
            <Choice title="On desk" options={logins} value={login} onChange={(value) => choose({ login: value })} />
            <Choice title="What you do" options={moves} value={move} onChange={(value) => choose({ move: value })} />
          </>
        }>
        <div className="px-4 pt-4 pb-3 sm:px-5">
          <div role="img" aria-label={`From desk to you: ${lines[links[0]].text}. From you to gull: ${lines[links[1]].text}.`} className="flex items-center gap-1.5">
            <Computer>desk</Computer>
            <Wire link={links[0]} />
            <Computer you>you</Computer>
            <Wire link={links[1]} />
            <Computer>gull</Computer>
          </div>
          <div role="status" className="mt-3 grid min-h-[15.75rem] content-start gap-3 text-[0.9375rem] leading-relaxed @min-[28rem]/middle:min-h-[8.75rem]">
            <dl className="grid items-baseline gap-x-4 @min-[28rem]/middle:grid-cols-[auto_1fr] @min-[28rem]/middle:gap-y-1.5">
              <dt className="text-sm font-bold text-ink-2">desk shows</dt>
              <dd className="font-semibold [overflow-wrap:anywhere] @max-[28rem]/middle:mb-1.5"><CodeText text={shows} inherit /></dd>
              <dt className="text-sm font-bold text-ink-2">You have</dt>
              <dd className="font-semibold">{have}</dd>
            </dl>
            <p>{why}</p>
          </div>
        </div>
      </Stage>
    </div>
  );
}
