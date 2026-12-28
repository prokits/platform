"use client";

import { useState } from "react";

/* November 2026. F-C11 to F-C14, F-C19. `kernel` adds the systems with Linux's kernel and another name. */
const rows = [
  { name: "The 500 fastest computers", linux: 100, kernel: 100, more: "" },
  { name: "Web servers", linux: 65.1, kernel: 65.1, more: "" },
  { name: "Devices that open web pages", linux: 2.26, kernel: 47.41, more: "with Android" },
  { name: "Desktops and laptops", linux: 6.12, kernel: 7.91, more: "with ChromeOS" },
  { name: "Gaming computers with Steam", linux: 4.18, kernel: 4.18, more: "" },
];
const views = [
  { id: "name", label: "Systems called Linux" },
  { id: "kernel", label: "With the Linux kernel" },
] as const;

/** How many computers of a kind run Linux: by the name of the system, or by its kernel. */
export function Shares() {
  const [view, setView] = useState<(typeof views)[number]["id"]>("name");
  return (
    <figure className="not-prose mx-auto max-w-[620px] text-ink">
      <div className="rounded-xl border-2 border-line bg-surface p-4 sm:p-5">
        <div role="group" aria-label="What to count" className="flex w-fit gap-1 rounded-lg bg-sunken p-1">
          {views.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-bold ${view === id ? "bg-accent text-on-accent" : "text-ink-2 hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <ul className="mt-5 flex flex-col gap-4">
          {rows.map(({ name, linux, kernel, more }) => {
            const extra = view === "kernel" ? kernel - linux : 0;
            return (
              <li key={name}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-semibold sm:text-base">
                    {name}
                    {extra > 0 && <span className="font-medium text-ink-3">, {more}</span>}
                  </span>
                  <span className="tabular text-sm font-bold sm:text-base">{(linux + extra).toFixed(1).replace(".0", "")}%</span>
                </div>
                <div className="mt-1.5 flex h-5 overflow-hidden rounded-md bg-sunken">
                  <div className="bg-accent" style={{ width: `${linux}%` }} />
                  <div className="bg-orange transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${extra}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">The share of computers that use Linux, in November 2026. The number for web servers is from December, and it only includes servers that certainly use Linux.</figcaption>
    </figure>
  );
}
