"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { useProgress } from "@/lib/progress/store";

/** "Start learning" for a new visitor, "Continue" once this browser has any progress. */
export function HeaderCta() {
  const started = Object.keys(useProgress().lessons).length > 0;
  return (
    <Link href="/learn" className={buttonClass("primary", "sm")}>
      {started ? "Continue" : "Start learning"}
    </Link>
  );
}
