import { cn } from "@/lib/cn";
import { site } from "@/lib/site";

/** The mark: a response that overshoots, then settles on its setpoint. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0", className)} aria-hidden>
      <rect width="32" height="32" rx="9.5" fill="var(--accent)" />
      <path
        d="M6 23.5c3.4 0 3.4-15 7.4-15 3.6 0 3.2 7.6 6.2 7.6 1.6 0 2-1.9 3.6-2.3"
        fill="none"
        stroke="#fff"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25.2" cy="13.4" r="2.5" fill="#fff" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="display-sm text-[1.375rem] leading-none text-ink">{site.name}</span>
    </span>
  );
}
