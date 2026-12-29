"use client";

import { Check, Minus, X } from "lucide-react";
import { useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { decide, type Domain, PROGRAMS, WISHES } from "./policy";

function Answer({ says, what }: { says?: boolean; what: string }) {
  const Icon = says === undefined ? Minus : says ? Check : X;
  return (
    <span className={cn("grid size-6 place-items-center rounded-full", says === undefined ? "bg-sunken text-ink-3" : says ? "bg-green text-bg" : "bg-red text-bg")}>
      <Icon className="size-4" strokeWidth={3} aria-hidden />
      <span className="sr-only">{what}: {says === undefined ? "not asked" : says ? "yes" : "no"}</span>
    </span>
  );
}

const columns = "grid grid-cols-[1fr_2.5rem_2.5rem] items-center gap-x-1 sm:grid-cols-[1fr_3.25rem_3.25rem]";

/** Two answers to every open: the mode's and the label's. Who asks can be changed, and the answers are Fedora's own. */
export function Decision() {
  const [domain, setDomain] = useState<Domain>("httpd_t");
  const [root, setRoot] = useState(false);
  const [chosen, setChosen] = useState("moved");
  const wish = WISHES.find(({ id }) => id === chosen) ?? WISHES[0];
  const { mode, rule, opens } = decide(wish, domain, root);

  return (
    <figure className="not-prose mx-auto max-w-[620px] text-ink">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-3 py-3 sm:px-4">
          <Segmented aria-label="Program" value={domain} onChange={setDomain} options={PROGRAMS.map(({ domain: value, name }) => ({ value, label: name }))} className="max-sm:w-full max-sm:[&_button]:flex-1 max-sm:[&_button]:px-1 [&_button]:h-10" />
          <Switch label="Runs as root" checked={root} onChange={setRoot} />
        </div>
        <div className="border-y-2 border-line bg-stage p-2 sm:p-3">
          <p className={cn(columns, "px-3 pb-1.5 text-[0.8125rem] font-bold text-ink-2")}>
            <span>A process with the type <code className="font-mono">{domain}</code> wants to</span>
            <span className="text-center">Mode</span>
            <span className="text-center">Label</span>
          </p>
          <div className="grid gap-1.5">
            {WISHES.map((w) => {
              const answer = decide(w, domain, root);
              return (
                <button
                  key={w.id}
                  type="button"
                  aria-pressed={w.id === chosen}
                  onClick={() => setChosen(w.id)}
                  className={cn(columns, "min-h-14 rounded-lg border-2 bg-surface px-2.5 py-1.5 text-left", w.id === chosen ? "border-accent" : "border-transparent hover:border-line-strong")}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-bold">{w.verb} <span className="break-all">{w.path}</span></span>
                    <code className="block font-mono text-[0.8125rem] break-all text-ink-2">{w.type}</code>
                  </span>
                  <span className="grid place-items-center"><Answer says={answer.mode} what="Mode" /></span>
                  <span className="grid place-items-center"><Answer says={answer.label} what="Label" /></span>
                </button>
              );
            })}
          </div>
        </div>
        <div role="status" className="grid min-h-[13.5rem] content-start gap-2.5 px-3 py-3 text-sm leading-snug sm:min-h-[10rem] sm:px-4">
          <p className={cn("text-base font-bold", opens ? "text-green" : "text-red")}>{opens ? `The process can ${wish.verb} the file` : "Permission denied"}</p>
          <dl className="grid grid-cols-[3.25rem_1fr] gap-y-2">
            <dt className="font-bold">Mode</dt>
            <dd>
              <code className="font-mono text-[0.8125rem]">{wish.mode} {wish.owner}</code>{" "}
              {wish.others ? `allows every user to ${wish.verb} this file.` : root ? `does not allow every user to ${wish.verb} this file. But the process runs as root, and root may always do it.` : `does not allow every user to ${wish.verb} this file.`}
            </dd>
            <dt className="font-bold">Label</dt>
            <dd>
              {!mode
                ? "The kernel does not ask SELinux any more, because the mode has already refused."
                : rule
                  ? <>This rule allows it: <code className="block pt-0.5 font-mono text-[0.8125rem] break-words">{rule}</code></>
                  : <>No rule allows a process with the type <code className="font-mono text-[0.8125rem]">{domain}</code> to {wish.verb} a file with the type <code className="font-mono text-[0.8125rem] break-all">{wish.type}</code>.</>}
            </dd>
          </dl>
        </div>
      </div>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">
        These are the real answers of a new Fedora 45. For the container, we suppose that somebody has given it access to these files.
      </figcaption>
    </figure>
  );
}
