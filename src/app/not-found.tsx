import Link from "next/link";
import { SiteShell } from "@/components/site/shell";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <SiteShell>
      <div className="mx-auto flex w-full max-w-[720px] flex-col items-start px-4 pt-16 sm:px-6 sm:pt-24">
        {/* A rover whose path runs off the edge of its map. */}
        <svg viewBox="0 0 320 120" className="mb-8 h-28 w-auto max-w-full" aria-hidden>
          <rect x="1.5" y="1.5" width="220" height="117" rx="14" fill="var(--sunken)" stroke="var(--line-strong)" strokeWidth="3" />
          <path d="M28 92c40 0 46-52 92-52h168" fill="none" stroke="var(--ink-4)" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 9" />
          <circle cx="288" cy="40" r="15" fill="var(--accent)" stroke="var(--ink)" strokeWidth="3" />
          <rect x="278" y="20" width="20" height="7" rx="3" fill="var(--ink)" />
          <rect x="278" y="53" width="20" height="7" rx="3" fill="var(--ink)" />
          <path d="M294 34l8 6-8 6z" fill="var(--on-accent)" />
        </svg>
        <h1 className="display text-[2.75rem] sm:text-[3.5rem]">This page is off the map</h1>
        <p className="mt-4 max-w-[52ch] text-lg text-ink-2 text-pretty">
          There is nothing at this address. The lesson may have moved, or the link may be mistyped.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/#courses" className={buttonClass("primary", "lg")}>
            See the courses
          </Link>
          <Link href="/" className={buttonClass("secondary", "lg")}>
            Home
          </Link>
        </div>
      </div>
    </SiteShell>
  );
}
