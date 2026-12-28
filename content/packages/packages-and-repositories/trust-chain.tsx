"use client";

import { Check, X } from "lucide-react";
import { useRef, useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { useGate } from "@/components/lesson";
import { ConsoleBlock } from "@/components/lesson/console-block";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/*
 * Recorded on gull with apt 3.0.4: cowsay repacked with '$$' for the cow's eyes, to the same size, and /srv/mirror changed
 * one file further each time. A second key signed the list. apt's lists were emptied before every try.
 */
const real = { key: "53D61C8B", list: "470bc7cd", cow: "5b16f90f" };
const theirs = { key: "50648557", list: "0a3f29b0", cow: "a11e1c1e" };

const checks = ["The signature", "The list", "The package"];
const answers = [...checks, "Nothing stops it"];

type Change = {
  /** What the stranger does now, on top of all the changes before. */
  does: string;
  /** The check that stops apt, counted from the top. 3 is none of them. */
  stops: number;
  why: string;
  output: string;
};

const changes: Change[] = [
  {
    does: "They change the package `cowsay`. In their version, the cow has different eyes.",
    stops: 2,
    why: "The list `Packages` still contains the checksum of the original package. apt calculates the checksum of the file that it got, and the two are different.",
    output: `learner@gull:~$ sudo apt install cowsay
[...]
Err:1 file:/srv/mirror ./ cowsay 3.03+dfsg2-8
  Hash Sum mismatch
  Hashes of expected file:
[...]
   - SHA256:5b16f90ff97871aa0f442087abc1878940d00e310f74190ba854a097545204bf
[...]
  Hashes of received file:
[...]
   - SHA256:a11e1c1e52db22c3862b2d7dfda4a241cdf7c8501ad51c256e7498017b8e3250
[...]`,
  },
  {
    does: "They also write the new checksum into the list `Packages`.",
    stops: 1,
    why: "Now the package matches the list. But the list itself has changed, so its checksum has changed too. `InRelease` still contains the old one. apt stops already when it reads the list.",
    output: `learner@gull:~$ sudo apt update
[...]
Err:3 file:/srv/mirror ./ Packages
  Hash Sum mismatch
  Hashes of expected file:
[...]
   - SHA256:470bc7cdc1d9fe8b840286a2a12500851f2583cef769f2774a941f707bf00af1
[...]
  Hashes of received file:
[...]
   - SHA256:0a3f29b088fbad40309a0bc73347254d7557395992ad8b886772a03bee421df8
[...]`,
  },
  {
    does: "They also write the checksum of the new list into `InRelease`.",
    stops: 0,
    why: "All the checksums are right now. But the signature was made for the old text of `InRelease`. For a new signature, they would need the secret key.",
    output: `learner@gull:~$ sudo apt update
[...]
Err:1 file:/srv/mirror ./ InRelease
  Sub-process /usr/bin/sqv returned an error code (1), error message is: Verifying signature:            Message has been manipulated
[...]
Error: The repository 'file:/srv/mirror ./ InRelease' is not signed.`,
  },
  {
    does: "They create a key of their own and sign `InRelease` with it.",
    stops: 0,
    why: "The signature is correct, but it was made with a key that gull does not know. gull only accepts the key that is named in `Signed-By:`.",
    output: `learner@gull:~$ sudo apt update
[...]
Err:1 file:/srv/mirror ./ InRelease
  Sub-process /usr/bin/sqv returned an error code (1), error message is: Missing key 50648557DDFF0D868A80B5CEF6C039C4691FF01D, which is needed to verify signature.
[...]
Error: The repository 'file:/srv/mirror ./ InRelease' is not signed.`,
  },
  {
    does: "They persuade somebody to replace the key on gull with their own key.",
    stops: 3,
    why: "Now everything matches. apt installs the changed package as root and does not print any warning.",
    output: `learner@gull:~$ sudo apt install cowsay
[...]
Unpacking cowsay (3.03+dfsg2-8) ...
Setting up cowsay (3.03+dfsg2-8) ...
[...]
learner@gull:~$ /usr/games/cowsay moo
 _____
< moo >
 -----
        \\   ^__^
         \\  ($$)\\_______
            (__)\\       )\\/\\
                ||----w |
                ||     ||`,
  },
];

type Line = { label: string; value: string; changed: boolean };

function File({ name, where, lines, touched }: { name: string; where: string; lines: Line[]; touched: boolean }) {
  return (
    <div className={cn("rounded-md bg-raised px-3.5 py-2.5 shadow-[0_4px_0_var(--edge)] sm:px-4", touched ? "[--edge:var(--orange)]" : "[--edge:var(--line-strong)]")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="min-w-0">
          <span className="font-mono text-[0.9375rem] font-bold">{name}</span>
          <span className="ml-2 text-[0.8125rem] text-ink-2">{where}</span>
        </p>
        <dl className="ml-auto grid grid-cols-[auto_auto] items-baseline gap-x-2.5 gap-y-0.5 text-sm">
          {lines.map((line) => (
            <div key={line.label} className="contents">
              <dt className="text-right text-ink-2">{line.label}</dt>
              <dd className={cn("rounded-xs px-1.5 font-mono font-semibold", line.changed && "bg-orange-soft text-orange")}>
                {line.value}
                {line.changed && <span className="sr-only"> (changed)</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

function Link({ index, state }: { index: number; state: "idle" | "fits" | "stops" | "unread" }) {
  const said = { idle: "", fits: "is right", stops: "is wrong, so apt stops here", unread: "is not checked any more" }[state];
  return (
    <div className="flex items-center gap-2 py-2 pl-3.5 pt-3 text-sm sm:pl-4">
      <span
        aria-hidden
        className={cn(
          "tabular inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[0.8125rem] font-bold",
          (state === "idle" || state === "unread") && "bg-surface text-ink-2 ring-2 ring-line-strong ring-inset",
          state === "fits" && "bg-green text-bg",
          state === "stops" && "bg-red text-bg",
        )}
      >
        {state === "fits" ? <Check className="size-4" strokeWidth={3.25} /> : state === "stops" ? <X className="size-4" strokeWidth={3} /> : index + 1}
      </span>
      <span className="font-bold">{checks[index]}</span>
      {said && <span className={cn("font-semibold", state === "fits" ? "text-green" : state === "stops" ? "text-red" : "text-ink-2")}>{said}</span>}
    </div>
  );
}

/** From the key on gull down to the package. A stranger changes one more file each time, and the reader says what stops apt. */
export function TrustChain() {
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const next = useRef<HTMLDivElement>(null);
  const gate = useGate({ hint: "Go through all five changes and answer the question each time." });

  const change = step > 0 ? changes[step - 1] : null;
  const shown = change !== null && answer !== null;
  const last = step === changes.length;

  const cow = step >= 1 ? theirs.cow : real.cow;
  const listedCow = step >= 2 ? theirs.cow : real.cow;
  const list = step >= 2 ? theirs.list : real.list;
  const listedList = step >= 3 ? theirs.list : real.list;
  const signer = step >= 4 ? theirs.key : real.key;
  const trusted = step >= 5 ? theirs.key : real.key;

  const link = (index: number) => {
    if (step === 0) return "fits";
    if (!shown) return "idle";
    return index < change.stops ? "fits" : index === change.stops ? "stops" : "unread";
  };
  const go = (to: number) => {
    setStep(to);
    setAnswer(null);
    // The button that was pressed is gone, so the keyboard goes on from the new question.
    next.current?.focus({ preventScroll: true });
  };
  const pick = (index: number) => {
    setAnswer(index);
    if (last) gate.pass();
  };

  return (
    <div data-enter-passthrough>
      <Stage
        title="From key to package"
        aspect="auto"
        status={shown ? (change.stops < checks.length ? { tone: "green", text: "apt has stopped" } : { tone: "red", text: "The wrong package is installed" }) : null}
        onReset={step > 0 ? () => go(0) : undefined}
        caption="These are real answers of apt on gull. Of every checksum and key, you see only the first eight characters."
        readouts={
          <div ref={next} tabIndex={-1} className="px-4 py-4 outline-none sm:px-5">
            {change === null ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-medium">Nothing has been changed yet. Look at the numbers: above and below each check, they are the same.</p>
                <Button size="sm" variant="primary" onClick={() => go(1)}>Change the package</Button>
              </div>
            ) : (
              <>
                <p className="leading-snug">
                  <span className="tabular mr-2 font-bold text-orange">{step} of {changes.length}</span>
                  <CodeText text={change.does} />
                </p>
                <p id="chain-question" className="mt-3 font-bold">What stops apt now?</p>
                <div role="group" aria-labelledby="chain-question" className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {answers.map((label, i) => {
                    const right = shown && i === change.stops;
                    const wrong = shown && i === answer && !right;
                    return (
                      <Button
                        key={label}
                        size="sm"
                        disabled={shown}
                        onClick={() => pick(i)}
                        className={cn(right && "border-green! bg-green-soft! text-green! [--edge:var(--green)]!", wrong && "border-red! bg-red-soft! text-red! [--edge:var(--red)]!")}
                      >
                        {right && <Check className="size-4" strokeWidth={3} aria-label="Right:" />}
                        {wrong && <X className="size-4" strokeWidth={3} aria-label="Your answer, wrong:" />}
                        {label}
                      </Button>
                    );
                  })}
                </div>
                <div role="status">
                  {shown && (
                    <p className="mt-4 leading-relaxed">
                      <strong>{change.stops < checks.length ? `${checks[change.stops]} stops it. ` : "Nothing stops it. "}</strong>
                      <CodeText text={change.why} />
                    </p>
                  )}
                </div>
                {shown && (
                  <>
                    <div className="mt-3"><ConsoleBlock code={change.output} /></div>
                    {!last && (
                      <Button size="sm" variant="primary" className="mt-4" onClick={() => go(step + 1)}>
                        Next change
                      </Button>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        }
      >
        <div className="px-3 pt-4 pb-5 sm:px-5">
          <File name="course-archive.pgp" where="the key on gull" touched={trusted !== real.key} lines={[{ label: "key", value: trusted, changed: trusted !== real.key }]} />
          <Link index={0} state={link(0)} />
          <File
            name="InRelease"
            where="in the source"
            touched={step >= 3}
            lines={[
              { label: "signed with", value: signer, changed: signer !== real.key },
              { label: "checksum of Packages", value: listedList, changed: listedList !== real.list },
            ]}
          />
          <Link index={1} state={link(1)} />
          <File
            name="Packages"
            where="in the source"
            touched={step >= 2}
            lines={[
              { label: "its own checksum", value: list, changed: list !== real.list },
              { label: "checksum of cowsay", value: listedCow, changed: listedCow !== real.cow },
            ]}
          />
          <Link index={2} state={link(2)} />
          <File name="cowsay_….deb" where="in the source" touched={step >= 1} lines={[{ label: "its own checksum", value: cow, changed: cow !== real.cow }]} />
        </div>
      </Stage>
    </div>
  );
}
