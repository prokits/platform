"use client";

import { ChevronRight, Cpu, Hand, Info, Lightbulb, Sigma, TriangleAlert } from "lucide-react";
import { Popover } from "radix-ui";
import { type ReactNode, useId, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Highlight a key term where it is first defined. Use it once per term per lesson.
 * With `def`, the term can be tapped to read a one-sentence definition, and it is listed in the course glossary.
 */
export function Term({ children, def }: { children: ReactNode; def?: string }) {
  if (!def) return <dfn className="mark-term not-italic">{children}</dfn>;
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        {/* No <button>: a browser may break the line behind one, and then a full stop stands alone on the next line. */}
        <span
          role="button"
          tabIndex={0}
          data-enter-passthrough
          onKeyDown={(e) => {
            // Enter is left to the lesson, which goes on to the next step.
            if (e.key !== " ") return;
            e.preventDefault();
            e.currentTarget.click();
          }}
          className="mark-term cursor-help rounded-xs box-decoration-clone decoration-ink-3 decoration-dotted underline-offset-[0.28em] hover:underline data-[state=open]:underline"
        >
          <dfn className="not-italic">{children}</dfn>
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 w-[min(20rem,calc(100vw-1.5rem))] origin-[var(--radix-popover-content-transform-origin)] rounded-md border-2 border-line-strong bg-raised px-4 py-3 text-[0.9375rem] leading-relaxed text-ink shadow-[0_3px_0_var(--line-strong)] data-[state=open]:animate-pop-in"
        >
          <p className="font-bold">{children}</p>
          <p className="mt-0.5 text-ink-2">{def}</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

type CalloutTone = "note" | "tip" | "warning" | "math" | "hardware";

const calloutStyle: Record<CalloutTone, { icon: typeof Info; label: string; chip: string; bg: string; text: string }> = {
  note: { icon: Info, label: "Note", chip: "bg-blue", bg: "bg-blue-soft", text: "text-blue" },
  tip: { icon: Lightbulb, label: "Tip", chip: "bg-green", bg: "bg-green-soft", text: "text-green" },
  warning: { icon: TriangleAlert, label: "Watch out", chip: "bg-orange", bg: "bg-orange-soft", text: "text-orange" },
  math: { icon: Sigma, label: "The math", chip: "bg-violet", bg: "bg-violet-soft", text: "text-violet" },
  hardware: { icon: Cpu, label: "On a real robot", chip: "bg-cyan", bg: "bg-cyan-soft", text: "text-cyan" },
};

/**
 * A short aside. `note` adds context, `tip` gives practical advice, `warning` flags a common mistake,
 * `math` holds a formula for those who want it, `hardware` says how reality differs from the simulator.
 */
export function Callout({ tone = "note", title, children }: { tone?: CalloutTone; title?: string; children: ReactNode }) {
  const style = calloutStyle[tone];
  const Icon = style.icon;
  return (
    <aside className={cn("rounded-lg px-5 py-4 text-[1.0625rem] leading-relaxed", style.bg)}>
      <p className={cn("mb-1.5 flex items-center gap-2 text-[0.9375rem] font-bold", style.text)}>
        <span className={cn("inline-flex size-6 items-center justify-center rounded-full text-bg", style.chip)} aria-hidden>
          <Icon className="size-3.5" strokeWidth={2.5} />
        </span>
        {title ?? style.label}
      </p>
      <div className="[&>*+*]:mt-3">{children}</div>
    </aside>
  );
}

/** An instruction that tells the learner what to do with the interactive below it. */
export function Try({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-3 font-semibold">
      <span className="mt-[0.08em] inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent" aria-hidden>
        <Hand className="size-4" strokeWidth={2.25} />
      </span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** Optional depth that stays folded away until asked for: derivations, proofs, edge cases. */
export function Reveal({ label = "Show more", children }: { label?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="rounded-lg border-2 border-line">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 rounded-lg px-4 py-3.5 text-left text-[1.0625rem] font-semibold text-ink-2 transition-colors duration-150 hover:text-ink"
      >
        <ChevronRight className={cn("size-4 shrink-0 transition-transform duration-200 ease-(--ease-out)", open && "rotate-90")} strokeWidth={2.5} aria-hidden />
        {label}
      </button>
      {open && (
        <div id={id} className="fade-enter border-t-2 border-line px-4 py-4 [&>*+*]:mt-4">
          {children}
        </div>
      )}
    </div>
  );
}

/** The closing summary of a lesson: two to four things worth remembering, as a list. */
export function Recap({ title = "What to remember", children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl bg-sunken px-5 py-5 sm:px-7 sm:py-6">
      <h3 className="!mt-0 display-sm text-xl">{title}</h3>
      <div className="mt-3 [&>*+*]:mt-3">{children}</div>
    </section>
  );
}

/** Let one block run wider than the text column: code labs, big stages, wide figures. */
export function Wide({ children }: { children: ReactNode }) {
  return <div className="relative left-1/2 w-[min(1120px,100vw-var(--dock-right,0px)-1.5rem)] -translate-x-1/2">{children}</div>;
}

/** Two things side by side on wide screens, stacked on narrow ones. */
export function Columns({ children }: { children: ReactNode }) {
  return <div className="grid items-start gap-6 sm:grid-cols-2 [&>*]:min-w-0">{children}</div>;
}

export type FigureProps = {
  src: string;
  /** Describe what the image shows. Required. */
  alt: string;
  caption?: ReactNode;
  /** Where the image came from: a page address (shown as a short link) or a plain name. */
  credit?: string;
  /** Intrinsic size, to reserve space and avoid layout shift. */
  width?: number;
  height?: number;
  /** Crop to this shape (width / height, e.g. 4 / 3). Use it to make side-by-side photos the same height. */
  ratio?: number;
  /** Put the image on a white plate, for diagrams with transparent or white backgrounds that must stay light in dark mode. */
  plate?: boolean;
  /** Limit the displayed width in pixels (centred). */
  maxWidth?: number;
};

const SOURCE_NAMES: Record<string, string> = {
  "commons.wikimedia.org": "Wikimedia Commons",
  "upload.wikimedia.org": "Wikimedia Commons",
  "en.wikipedia.org": "Wikipedia",
  "images.nasa.gov": "NASA",
  "www.nasa.gov": "NASA",
  "www.flickr.com": "Flickr",
  "unsplash.com": "Unsplash",
};

function Credit({ credit }: { credit: string }) {
  if (!/^https?:\/\//.test(credit)) return <>{credit}</>;
  let host = credit;
  try {
    host = new URL(credit).hostname;
  } catch {
    return <>{credit}</>;
  }
  return (
    <a href={credit} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-ink-2">
      {SOURCE_NAMES[host] ?? host.replace(/^www\./, "")}
    </a>
  );
}

/** A photo or diagram with a caption. Files live in /public/media/<chapter>/<lesson>/. */
export function Figure({ src, alt, caption, credit, width, height, ratio, plate, maxWidth }: FigureProps) {
  return (
    <figure className="mx-auto w-full" style={maxWidth ? { maxWidth } : undefined}>
      <div className={cn("overflow-hidden rounded-xl border-2 border-line", plate ? "bg-white p-4" : "bg-sunken")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
          className={cn("mx-auto block max-w-full", ratio ? "h-auto w-full object-cover" : "h-auto")}
          style={ratio ? { aspectRatio: String(ratio) } : undefined}
        />
      </div>
      {(caption || credit) && (
        <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3 [overflow-wrap:anywhere]">
          {caption}
          {credit && (
            <span>
              {caption ? " " : ""}Source: <Credit credit={credit} />
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}
