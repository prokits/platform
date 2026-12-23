import Link from "next/link";
import { HeaderCta } from "./header-cta";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";

const NAV = [
  { href: "/learn", label: "Course" },
  { href: "/playground", label: "Playground" },
  { href: "/hardware", label: "Hardware" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-line bg-bg">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-2 px-4 sm:px-6">
        <Link href="/" className="-ml-1 rounded-md p-1" aria-label="Setpoint home">
          <Logo />
        </Link>
        <nav aria-label="Main" className="ml-5 hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-2 text-[0.9375rem] font-bold text-ink-2 transition-colors duration-150 hover:bg-sunken hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <HeaderCta />
        </div>
      </div>
    </header>
  );
}
