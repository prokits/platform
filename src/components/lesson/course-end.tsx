"use client";

import Link from "next/link";
import { CourseRoute } from "@/components/site/course-route";
import { buttonClass } from "@/components/ui/button";
import { course, lessons } from "@/lib/course";
import { useProgress } from "@/lib/progress/store";

/** What the card at the end of the last lesson says: the end of the course, or what is still open in it. */
export function CourseEnd({ restart }: { restart: React.ReactNode }) {
  const { lessons: state } = useProgress();
  const open = lessons.filter((ref) => !state[ref.id]?.done);
  const done = course.chapters.map((chapter) => !open.some((ref) => ref.chapter.slug === chapter.slug));
  const next = open[0];

  return (
    <>
      <CourseRoute done={done} play />
      {next ? (
        <>
          <h2 className="display mt-7 text-4xl">That was the last lesson</h2>
          <p className="mt-2 max-w-xl text-lg text-ink-2">
            You have finished {lessons.length - open.length} of the course&apos;s {lessons.length} lessons. The rover waits at chapter {next.chapterNumber}, the first with something still to do.
          </p>
        </>
      ) : (
        <>
          <h2 className="display mt-7 text-4xl">You finished the course</h2>
          <p className="mt-2 max-w-xl text-lg text-ink-2">
            All {lessons.length} lessons. You started with one distance reading, and now your rover can deliver a package in a building it has never seen.
          </p>
        </>
      )}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        {next ? (
          <Link href={next.href} className={buttonClass("primary", "lg", "max-sm:h-auto max-sm:min-h-[3.25rem] max-sm:w-full max-sm:whitespace-normal max-sm:px-5 max-sm:py-2.5 max-sm:text-center")}>
            Go to {next.chapterNumber}.{next.lessonNumber}, {next.lesson.title}
          </Link>
        ) : (
          <Link href="/playground" className={buttonClass("primary", "lg")}>
            Open the playground
          </Link>
        )}
        <Link href="/learn" className={buttonClass("secondary", "lg")}>
          Course overview
        </Link>
        {restart}
      </div>
    </>
  );
}
