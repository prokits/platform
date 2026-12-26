import Link from "next/link";
import { site } from "@/lib/site";
import { Logo } from "./logo";

const LINKS = [
  { href: "/#courses", label: "Courses" },
  { href: "/playground", label: "Playground" },
  { href: "/glossary", label: "Glossary" },
  { href: "/hardware", label: "Connect a robot" },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t-2 border-line">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-3">
            {site.tagline}. Your progress is saved in this browser, with no account needed.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-3">
          {LINKS.map((item) => (
            <Link key={item.href} href={item.href} className="text-[0.9375rem] font-bold text-ink-2 transition-colors duration-150 hover:text-ink">
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
