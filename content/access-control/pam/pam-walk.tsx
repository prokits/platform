"use client";

import { Check, CornerDownRight, Minus, X } from "lucide-react";
import { useState } from "react";
import { CodeText } from "@/components/codelab/inline";
import { Gate, labControls } from "@/components/linux/room/shared";
import { Stage } from "@/components/stage";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { STACKS, type Result, walk } from "./stack";

const LOOK: Record<Result["state"], { box: string; icon: typeof Check; tone: string }> = {
  yes: { box: "border-green bg-green-soft", icon: Check, tone: "bg-green text-on-accent" },
  no: { box: "border-red bg-red-soft", icon: X, tone: "bg-red text-on-accent" },
  "passed over": { box: "border-dashed border-line-strong bg-surface", icon: CornerDownRight, tone: "bg-sunken text-ink-2" },
  "not reached": { box: "border-dashed border-line bg-surface", icon: Minus, tone: "bg-sunken text-ink-3" },
};

/** The lines of a PAM service from top to bottom, with what each one answers for a right and for a wrong password. */
export function PamWalk() {
  const [id, setId] = useState("sudo");
  const [password, setPassword] = useState<"right" | "wrong">("right");
  const [user, setUser] = useState<"user" | "root">("user");
  const [found, setFound] = useState(false);
  const stack = STACKS.find((one) => one.id === id)!;
  const root = Boolean(stack.asksRoot) && user === "root";
  const { results, accepted, asked } = walk(stack.lines, { right: password === "right", root });

  function show(next: { id?: string; password?: "right" | "wrong" }) {
    const lines = STACKS.find((one) => one.id === (next.id ?? id))!;
    const word = next.password ?? password;
    if (next.id) setId(next.id);
    if (next.password) setPassword(next.password);
    if (!lines.asksRoot && word === "wrong" && walk(lines.lines, { right: false, root: false }).accepted) setFound(true);
  }

  return (
    <div className="min-w-0" data-enter-passthrough>
      <Gate done={found} hint="One of the lists accepts a wrong password. Find it." />
      <Stage
        title={stack.title}
        aspect="auto"
        backdrop="plain"
        className={labControls}
        status={{ tone: accepted ? "green" : "red", text: accepted ? "PAM says yes" : "PAM says no" }}
        readouts={
          <div role="status" className="min-h-[6.5rem] px-4 py-3.5 text-[0.9375rem] leading-relaxed sm:min-h-[4.75rem] sm:px-5">
            <strong>{accepted ? "The program lets the user in." : "The program refuses the user."}</strong>{" "}
            <CodeText text={root ? stack.comment.root : stack.comment[password]} />
          </div>
        }
      >
        <div className="grid gap-3 border-b-2 border-line p-3 sm:px-5">
          <div role="group" aria-label="List" className="flex flex-wrap gap-1.5">
            {STACKS.map((one) => (
              <button
                key={one.id}
                type="button"
                aria-pressed={one.id === id}
                onClick={() => show({ id: one.id })}
                className={cn("rounded-md border-2 px-3 py-1.5 text-sm font-semibold", one.id === id ? "border-accent bg-accent-soft text-accent" : "border-line-strong text-ink-2 hover:text-ink")}
              >
                {one.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {stack.asksRoot && <Segmented aria-label="Who runs su" value={user} onChange={setUser} options={[{ value: "user", label: "Normal user" }, { value: "root", label: "root" }]} />}
            <Segmented aria-label="Password" value={password} onChange={(next) => show({ password: next })} options={[{ value: "right", label: "Right password" }, { value: "wrong", label: "Wrong password" }]} />
          </div>
        </div>
        <ol className="grid gap-2 p-3 sm:px-5 sm:py-4">
          {stack.lines.map(({ control, module }, i) => {
            const { state, says } = results[i];
            const { box, icon: Icon, tone } = LOOK[state];
            return (
              <li key={module} className={cn("grid grid-cols-[auto_1fr] items-start gap-3 rounded-lg border-2 px-3 py-2.5", box)}>
                <span className={cn("mt-0.5 grid size-6 place-items-center rounded-full", tone)}>
                  <Icon aria-hidden className="size-4" strokeWidth={3} />
                  <span className="sr-only">{state}</span>
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[13px] leading-snug font-semibold [overflow-wrap:anywhere]">
                    auth <span className="text-ink-2">{control}</span> {module}
                  </p>
                  <p className="mt-1 text-sm leading-snug text-ink-2"><CodeText text={says} /></p>
                </div>
              </li>
            );
          })}
        </ol>
        {!asked && <p className="px-3 pb-3 text-sm font-semibold text-ink-2 sm:px-5 sm:pb-4">Nobody has asked for the password.</p>}
      </Stage>
    </div>
  );
}
