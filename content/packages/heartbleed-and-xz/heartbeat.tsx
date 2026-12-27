"use client";

import { useState } from "react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";

// F-A46, F-A32. Each stop ends at a boundary in the drawing, except the last.
const lengths = [1, 17, 21, 24, 26, 65535];
const groups = [
  { label: "Data", value: "Q" },
  { label: "Padding", value: "16 B" },
  { label: "Password", value: "fern" },
  { label: "Cookie", value: "w8s" },
  { label: "Key", value: "c2" },
];

function Strip({ through, reply = false }: { through: number; reply?: boolean }) {
  return (
    <div className="grid grid-cols-[0.65fr_1.1fr_1.4fr_1fr_0.8fr] gap-1.5 pb-1 text-center" aria-hidden>
      {groups.map(({ label, value }, i) => (
        <div key={label}>
          {!reply && <div className="mb-1.5 text-xs font-semibold text-ink-2">{label}</div>}
          <div
            className={cn(
              "flex h-10 items-center justify-center rounded-sm font-mono text-sm font-semibold sm:text-base",
              i > through
                ? "bg-[var(--stage-dot)]"
                : [
                    "shadow-[0_4px_0_var(--edge)]",
                    i === 0
                      ? "bg-accent text-on-accent [--edge:var(--accent-edge)]"
                      : i === 1
                        ? "bg-raised text-ink-2 [--edge:var(--line-strong)]"
                        : "bg-violet text-bg [--edge:var(--ink)]",
                  ],
            )}
          >
            {i <= through && value}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Heartbeat() {
  const [stop, setStop] = useState(0);
  const [fixed, setFixed] = useState(false);
  const length = lengths[stop];
  const discarded = fixed && length > 1;
  const result = discarded
    ? "No reply. The claimed data and the padding cannot both fit."
    : stop === 0
      ? "The reply contains Q, the one byte sent."
      : stop === 1
        ? "The reply includes all 16 bytes of padding as data."
        : `The reply includes the padding and ${(length - 17).toLocaleString("en-GB")} bytes beyond the request.`;

  return (
    <figure className="not-prose mx-auto max-w-[530px] text-sm text-ink">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="px-4 pt-4 pb-2 sm:px-5">
          <Slider
            label="Claimed length"
            value={stop}
            onChange={setStop}
            min={0}
            max={lengths.length - 1}
            step={1}
            tone="accent"
            format={(i) => `${lengths[i].toLocaleString("en-GB")} ${i === 0 ? "byte" : "bytes"}`}
          />
          <Switch label="Apply the fix of 6 April 2014" checked={fixed} onChange={setFixed} />
        </div>
        <div className="border-y-2 border-line bg-stage px-3 py-4 sm:px-5">
          <p className="mb-2 font-bold">Request in bytes</p>
          <dl className="mb-5 grid grid-cols-4 gap-1.5 text-center">
            {[
              ["Type (1)", "Request"],
              ["Length (2)", length.toLocaleString("en-GB")],
              ["Data (1)", "Q"],
              ["Padding", "16 B"],
            ].map(([name, value]) => (
              <div key={name} className="rounded-sm bg-raised py-2 shadow-[0_3px_0_var(--line-strong)]">
                <dt className="text-xs font-semibold text-ink-2">{name}</dt>
                <dd className="tabular mt-1 font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mb-1.5 font-bold">Server memory <span className="font-medium text-ink-2">(invented)</span></p>
          <p className="sr-only">Q, 16 padding bytes, another user&apos;s password fern, cookie w8s and part of a key c2.</p>
          <Strip through={groups.length - 1} />
          <p className="mt-5 mb-2 font-bold">Data in the reply</p>
          <Strip reply through={discarded ? -1 : stop} />
          <p role="status" className="mt-3 min-h-10 font-semibold leading-5">
            {result}
            {!discarded && stop >= 2 && (
              <span className="sr-only"> Also copied: {groups.slice(2, stop + 1).map(({ label }) => label).join(", ")}.</span>
            )}
          </p>
        </div>
        <div className="px-4 py-3 sm:px-5">
          <p className="mb-1 font-bold">{fixed ? "After the fix, before copying" : "Before the fix"}</p>
          <code className="block min-h-[3lh] whitespace-pre-wrap font-mono text-[0.8125rem] leading-5">
            {fixed
              ? "if (1 + 2 + payload + 16 >\n    s->s3->rrec.length)\n    return 0;"
              : "memcpy(bp, pl, payload);"}
          </code>
        </div>
      </div>
      <figcaption className="mt-2.5 px-1 leading-snug text-ink-3">
        Nothing is sent. The strips show the first 26 bytes from Q, grouped by what they contain. The password belongs to another user. Only part of a key is shown.
      </figcaption>
    </figure>
  );
}
