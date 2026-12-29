"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { useProgress } from "@/lib/progress/store";

/**
 * "Start learning" for a new visitor, who still has to pick a course. "Continue" once this browser has any progress:
 * it opens the course of the lesson last opened. `chapters` gives the course of every chapter.
 */
export function HeaderCta({ chapters }: { chapters: Record<string, string> }) {
  const { lessons, last } = useProgress();
  const started = Object.keys(lessons).length > 0;
  const course = chapters[(last ?? "").split("/")[0]] ?? "robotics";
  return (
    <Link href={started ? `/courses/${course}` : "/#courses"} className={buttonClass("primary", "sm")}>
      {started ? "Continue" : "Start learning"}
    </Link>
  );
}
