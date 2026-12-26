"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { useProgress } from "@/lib/progress/store";

export type PanelLesson = { id: string; href: string };

/**
 * The buttons of a course on the landing page, and how far this browser has got in it. `lessons` are the published
 * ones: a course without any has only its plan to show.
 */
export function CourseActions({ href, name, lessons }: { href: string; name: string; lessons: PanelLesson[] }) {
  const progress = useProgress();
  const done = lessons.filter((lesson) => progress.lessons[lesson.id]?.done).length;
  const started = lessons.some((lesson) => progress.lessons[lesson.id]);
  const last = lessons.find((lesson) => lesson.id === progress.last && !progress.lessons[lesson.id]?.done);
  const next = last ?? lessons.find((lesson) => !progress.lessons[lesson.id]?.done);

  return (
    <div>
      {started && (
        <div className="mb-5 flex items-center gap-4">
          <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={`${name} progress`} aria-valuemin={0} aria-valuemax={lessons.length} aria-valuenow={done}>
            <div className="h-full origin-left rounded-full bg-green" style={{ transform: `scaleX(${done / lessons.length})` }} />
          </div>
          <p className="tabular shrink-0 text-sm font-bold text-ink-2">
            {done} of {lessons.length} lessons
          </p>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {next && (
          <Link href={next.href} className={buttonClass("primary", "lg")}>
            {started ? "Continue" : "Start the first lesson"}
          </Link>
        )}
        <Link href={href} className={buttonClass("secondary", "lg")}>
          {lessons.length > 0 ? "See all chapters" : "See the planned chapters"}
        </Link>
      </div>
    </div>
  );
}
