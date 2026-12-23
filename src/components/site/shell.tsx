import { type ReactNode } from "react";
import { SiteFooter } from "./footer";
import { SiteHeader } from "./header";

/** Header, page, footer. Lessons do not use this: they have their own focused chrome. */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </>
  );
}
