"use client";

import { Check, Laptop, Send } from "lucide-react";
import { type Ref, useImperativeHandle, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { fillBlanks, findBlanks, readFills } from "@/lib/python";
import type { TextStore } from "./controller";
import { StaticCode, type StaticCodeHandle } from "./static-code";

/** A screen this narrow is a phone: there is no keyboard to write code with. Matches Tailwind's `sm` breakpoint. */
const NARROW = "(max-width: 639.98px)";

function subscribe(listener: () => void): () => void {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/** True when the screen (not the lab) is narrower than 640 px. False on the server and until the page has loaded. */
export function useNarrowScreen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

export type PhoneCodeHandle = {
  /** Put the cursor in the first blank that has nothing in it. */
  focusEmptyBlank: () => void;
};

export type PhoneCodeProps = {
  /** The program. Read when this view opens; afterwards this view is what changes it. */
  doc: TextStore;
  starter: string;
  /** Things to pick from for each blank of the starter. */
  choices?: readonly (readonly string[])[];
  /** The code of the run on screen, and the line it stopped on: the mark is shown while the two still match. */
  ranCode: string;
  errorLine?: number;
  onChange: (code: string) => void;
  label: string;
  ref?: Ref<PhoneCodeHandle>;
  className?: string;
};

/**
 * The program on a phone: to read and run, with each blank as a field. What the learner writes in a field goes
 * into the program, so a link sent to a laptop carries it, and a reload finds the fields filled in as they were.
 */
export function PhoneCode({ doc, starter, choices, ranCode, errorLine, onChange, label, ref, className }: PhoneCodeProps) {
  const text = useSyncExternalStore(doc.subscribe, doc.get, doc.get);
  // The starter with its blanks is the form to fill in, as long as the program is still that starter. A program
  // that has been rewritten (at a keyboard, earlier) is shown as it is, with whatever blanks it has left.
  const [form, setForm] = useState(() => {
    const fills = readFills(starter, text);
    return fills ? { template: starter, fills } : { template: text, fills: [] as string[] };
  });
  const inner = useRef<StaticCodeHandle>(null);

  useImperativeHandle(
    ref,
    () => ({
      focusEmptyBlank: () => {
        const count = findBlanks(form.template).length;
        for (let i = 0; i < count; i++) {
          if ((form.fills[i] ?? "").trim() !== "") continue;
          inner.current?.focusBlank(i);
          return;
        }
      },
    }),
    [form],
  );

  const fill = (index: number, value: string) => {
    const count = findBlanks(form.template).length;
    const fills = Array.from({ length: count }, (_, i) => (i === index ? value : (form.fills[i] ?? "")));
    setForm({ template: form.template, fills });
    onChange(fillBlanks(form.template, fills));
  };

  return (
    <StaticCode
      ref={inner}
      code={form.template}
      fills={form.fills}
      choices={form.template === starter ? choices : undefined}
      onFill={fill}
      errorLine={text === ranCode ? errorLine : undefined}
      label={label}
      className={className}
    />
  );
}

type Sent = "idle" | "sent" | "copied" | "manual" | "too-long";

/**
 * The strip a lab ends with on a phone: carry on at a keyboard. "Send me a link" opens the phone's share sheet
 * with the lesson's address and the learner's code in it, or copies the link where there is no share sheet.
 * It is always in the page and hidden by a media query on wider screens, so nothing jumps when the page loads.
 */
export function LaptopStrip({ makeLink, onEditHere, className }: { makeLink: () => string | null; onEditHere?: () => void; className?: string }) {
  const [sent, setSent] = useState<Sent>("idle");
  const [link, setLink] = useState("");

  const send = async () => {
    const url = makeLink();
    if (!url) {
      setSent("too-long");
      return;
    }
    setLink(url);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: document.title, text: "Continue this lab on a laptop", url });
        setSent("sent");
        return;
      } catch (error) {
        // Closing the share sheet is not a failure, and not a reason to copy anything.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setSent("copied");
    } catch {
      setSent("manual");
    }
  };

  return (
    <div className={cn("border-t-2 border-line bg-surface px-4 py-3.5", className)} data-lab-laptop>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
          <Laptop className="size-[1.125rem]" strokeWidth={2.25} />
        </span>
        <div className="min-w-0">
          <div className="text-sm font-bold text-ink">Continue this lab on a laptop</div>
          <div className="mt-0.5 text-[0.8125rem] leading-snug text-ink-3">Code is easier to write with a keyboard. Send yourself a link: it opens this lesson with your code in it.</div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button variant="primary" size="md" onClick={() => void send()} data-lab-send>
          <Send className="size-4" strokeWidth={2.25} />
          Send me a link
        </Button>
        {onEditHere && (
          // Short enough to sit beside the first button on the narrowest phone.
          <Button variant="ghost" size="md" className="px-3" onClick={onEditHere} data-lab-edit-here>
            Edit here
          </Button>
        )}
      </div>
      {/* One line of room for what happened, kept whether or not anything has: nothing below moves. */}
      <div className="mt-2 min-h-5 text-[0.8125rem] font-medium leading-5 text-ink-2" role="status" data-lab-sent={sent}>
        {sent === "sent" && (
          <span className="inline-flex items-center gap-1.5 text-green">
            <Check className="size-4" strokeWidth={3} />
            Sent. Open it on your laptop.
          </span>
        )}
        {sent === "copied" && (
          <span className="inline-flex items-center gap-1.5 text-green">
            <Check className="size-4" strokeWidth={3} />
            Link copied. Paste it into a message to yourself.
          </span>
        )}
        {sent === "too-long" && "This program is too long to fit in a link. Copy the code across instead."}
        {sent === "manual" && "Copy this link and send it to yourself:"}
      </div>
      {sent === "manual" && (
        <input readOnly value={link} aria-label="Link to this lab" onFocus={(event) => event.currentTarget.select()} className="mt-1 h-11 w-full rounded-md border-2 border-line-strong bg-sunken px-3 font-mono text-xs text-ink outline-none" />
      )}
    </div>
  );
}
