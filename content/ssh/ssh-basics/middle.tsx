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
  { value: "new", label: "The first login. The user types `yes` without checking" },
  { value: "known", label: "A later login. gull's host key is in `known_hosts`" },
  { value: "key", label: "The first login again, but with a key instead of a password" },
];
const moves: { value: Move; label: string }[] = [
  { value: "pass", label: "Let all packets through, and read them" },
  { value: "theirs", label: "Answer desk yourself, and show the public key of gull" },
  { value: "own", label: "Answer desk yourself, and show a key of your own" },
];

type Link = "shared" | "yours" | "broken" | "none";
type Result = { status: StageStatus; links: [Link, Link]; shows: string; have: string; why: string };

const hangsUp: StageStatus = { tone: "red", text: "Connection ended" };

function result(login: Login, move: Move): Result {
  if (move === "pass")
    return {
      status: { tone: "ink", text: "Encrypted" },
      links: ["shared", "shared"],
      shows: login === "key" ? "`learner@gull:~$`" : "`learner@gull's password:`",
      have: "You know that desk and gull are talking to each other, when, and how much. You cannot read anything.",
      why: "You saw the two values with which desk and gull calculated their common secret. But you cannot calculate the secret from them, because each computer has kept its own number.",
    };
  if (move === "theirs")
    return {
      status: hangsUp,
      links: ["broken", "none"],
      shows: "`incorrect signature`",
      have: "You get nothing.",
      why: `The public key of gull is not a secret, so you can show it, and ${login === "known" ? "it is the one that desk expects" : "its fingerprint is right"}. But desk also wants a signature that is made with the private key. This key is on gull, and you do not have it.`,
    };
  if (login === "known")
    return {
      status: hangsUp,
      links: ["broken", "none"],
      shows: "`REMOTE HOST IDENTIFICATION HAS CHANGED!`",
      have: "You get nothing, not even the name of the user.",
      why: "desk compares your key with the one in `known_hosts`. They are different, so desk ends the connection before it sends a user name or a password.",
    };
  if (login === "key")
    return {
      status: { tone: "ink", text: "No password" },
      links: ["yours", "none"],
      shows: "Whatever you send, because you are the server now.",
      have: "You get the user name, the public key of the user, and a signature.",
      why: "The signature is only valid for this one connection between desk and you. So you cannot use it to log in to gull. But the user is still connected to the wrong computer. If you show them a prompt, you can read everything that they type.",
    };
  return {
    status: { tone: "green", text: "You have the password" },
    links: ["yours", "yours"],
    shows: "`learner@gull's password:`",
    have: "You get the password, and then everything that the user types and sees.",
    why: "desk believes that you are gull, so it shares its secret with you. You log in to gull with the password, and send everything on between the two computers, so nobody notices anything. desk has even stored your key in `known_hosts` as the key of gull.",
  };
}

const lines: Record<Link, { line: string; ink: string; text: string }> = {
  shared: { line: "border-accent", ink: "text-accent", text: "encrypted" },
  yours: { line: "border-green", ink: "text-green", text: "readable" },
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
      <Gate done={seen.includes("new own") && seen.includes("known own")} hint="First get the password of the user. Then try the same attack when the host key of gull is in known_hosts." />
      <Stage title="Your attack" aspect="auto" backdrop="plain" className={cn("@container/middle", labControls)} status={status}
        controls={
          <>
            <Choice title="How the user logs in on desk" options={logins} value={login} onChange={(value) => choose({ login: value })} />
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
          <div role="status" className="mt-3 grid min-h-[19rem] content-start gap-3 text-[0.9375rem] leading-relaxed @min-[28rem]/middle:min-h-[12rem]">
            <dl className="grid items-baseline gap-x-4 @min-[28rem]/middle:grid-cols-[auto_1fr] @min-[28rem]/middle:gap-y-1.5">
              <dt className="text-sm font-bold text-ink-2">The user sees</dt>
              <dd className="font-semibold [overflow-wrap:anywhere] @max-[28rem]/middle:mb-1.5"><CodeText text={shows} inherit /></dd>
              <dt className="text-sm font-bold text-ink-2">Your result</dt>
              <dd className="font-semibold">{have}</dd>
            </dl>
            <p><CodeText text={why} /></p>
          </div>
        </div>
      </Stage>
    </div>
  );
}
