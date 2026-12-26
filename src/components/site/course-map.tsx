"use client";

import { Check, Cpu } from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { type Course, type CourseLevel, type LessonRef, findCourse, lessonsOf } from "@/lib/course";
import { chapterTone } from "@/lib/course/tones";
import { useProgress, useProgressReady } from "@/lib/progress/store";
import { CourseRoute } from "./course-route";

const KIND_LABEL: Record<string, string> = { article: "Article", lab: "Lab", project: "Project", checkpoint: "Checkpoint" };

/** One whole course on one page: where you are, what comes next, and everything after it. */
export function CourseMap({ course: slug, published }: { course: string; published: string[] }) {
  const course = findCourse(slug)!;
  const lessons = lessonsOf(slug);
  const progress = useProgress();
  const ready = useProgressReady();
  const open = new Set(published);
  const available = lessons.filter((ref) => open.has(ref.id));
  const done = available.filter((ref) => progress.lessons[ref.id]?.done).length;
  const started = lessons.some((ref) => progress.lessons[ref.id]);

  // Next up: the lesson last opened if it is unfinished, otherwise the first unfinished one.
  const last = available.find((ref) => ref.id === progress.last);
  const next: LessonRef | undefined = last && !progress.lessons[last.id]?.done ? last : available.find((ref) => !progress.lessons[ref.id]?.done);
  const allDone = available.length > 0 && done === available.length;

  return (
    <div className="mx-auto max-w-[1000px] px-4 pb-8 pt-10 sm:px-6 sm:pt-14">
      <header>
        <h1 className="display text-[2.5rem] text-balance sm:text-6xl">{course.title}</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-2 text-pretty">{course.summary}</p>
      </header>

      {/* Where you are */}
      {available.length === 0 ? (
        <section className="mt-9 rounded-2xl bg-orange-soft p-5 sm:p-8" aria-labelledby="in-the-making">
          <h2 id="in-the-making" className="display-sm text-2xl sm:text-3xl">
            This course is in the making
          </h2>
          <p className="mt-1.5 max-w-2xl text-[1.0625rem] leading-relaxed text-ink-2 text-pretty">
            Below is the plan: {course.chapters.length} chapters and {lessons.length} lessons. A lesson opens here as soon as it is ready, and the plan can still change.
          </p>
        </section>
      ) : (
        <section className="mt-9 rounded-2xl bg-sunken p-5 sm:p-8" aria-label="Your progress">
          <div className="flex items-center gap-4">
            <div
              className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-line"
              role="progressbar"
              aria-label="Course progress"
              aria-valuemin={0}
              aria-valuemax={available.length}
              aria-valuenow={done}
            >
              <div
                className="h-full origin-left rounded-full bg-green transition-transform duration-500 ease-(--ease-out)"
                style={{ transform: `scaleX(${available.length ? done / available.length : 0})` }}
              />
            </div>
            <p className="tabular shrink-0 text-sm font-bold text-ink-2">
              {ready ? done : 0} of {available.length} lessons
            </p>
          </div>
          {next ? (
            <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <p className={cn("text-[0.9375rem] font-bold", chapterTone(next.chapterNumber - 1).text)}>
                  {started ? "Next up" : "Start here"}: chapter {next.chapterNumber}, lesson {next.lessonNumber}
                </p>
                <h2 className="display-sm mt-1 text-2xl sm:text-3xl">{next.lesson.title}</h2>
                <p className="mt-1.5 max-w-xl text-[1.0625rem] leading-relaxed text-ink-2">{next.lesson.summary}</p>
              </div>
              <Link href={next.href} className={cn(buttonClass("primary", "lg"), "shrink-0")}>
                {progress.lessons[next.id] ? "Continue lesson" : started ? "Start lesson" : "Start the course"}
              </Link>
            </div>
          ) : allDone && available.length === lessons.length ? (
            <div className="mt-6">
              {slug === "robotics" && <CourseRoute done={course.chapters.map(() => true)} />}
              <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                  <h2 className="display-sm text-2xl sm:text-3xl">You finished the course</h2>
                  <p className="mt-1.5 max-w-xl text-[1.0625rem] leading-relaxed text-ink-2">Every lesson stays open, with your programs in it.</p>
                </div>
                {slug === "robotics" && (
                  <Link href="/playground" className={cn(buttonClass("primary", "lg"), "shrink-0")}>
                    Open the playground
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-5 text-[1.0625rem] font-semibold text-ink-2">
              You have finished every lesson that is out so far. More are on the way.
            </p>
          )}
        </section>
      )}

      {/* Chapters */}
      <div className="mt-14 flex flex-col gap-14">
        {course.chapters.map((chapter, c) => {
          const tone = chapterTone(c);
          const refs = lessons.filter((ref) => ref.chapter.slug === chapter.slug);
          const chapterDone = refs.filter((ref) => progress.lessons[ref.id]?.done).length;
          const level = course.levels?.find((l) => l.first === chapter.slug);
          return (
            <Fragment key={chapter.slug}>
              {level && <LevelHeading course={course} level={level} />}
              <section id={chapter.slug} className="scroll-mt-24" aria-labelledby={`${chapter.slug}-title`}>
                <div className="flex items-start gap-4">
                  <span className={cn("tabular mt-0.5 inline-flex size-12 shrink-0 items-center justify-center rounded-full text-xl font-extrabold", tone.fill, tone.on)}>
                    {c + 1}
                  </span>
                  <div className="min-w-0">
                    <h2 id={`${chapter.slug}-title`} className="display-sm text-2xl sm:text-[1.75rem]">
                      {chapter.title}
                    </h2>
                    <p className="mt-1 max-w-2xl text-[1.0625rem] leading-relaxed text-ink-2">{chapter.summary}</p>
                    {available.length > 0 && (
                      <p className="tabular mt-2 text-sm font-bold text-ink-3">
                        {chapterDone} of {refs.length} done
                      </p>
                    )}
                  </div>
                </div>

                {refs.length > 0 && (
                  <ol className="mt-5 overflow-hidden rounded-xl border-2 border-line sm:ml-16">
                    {refs.map((ref, i) => {
                      const state = progress.lessons[ref.id];
                      const isOpen = open.has(ref.id);
                      const isNext = next?.id === ref.id;
                      const row = (
                        <>
                          <span
                            aria-hidden
                            className={cn(
                              "tabular inline-flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold",
                              state?.done ? "border-green bg-green text-bg" : isNext ? cn(tone.border, tone.text) : "border-line-strong text-ink-3",
                            )}
                          >
                            {state?.done ? <Check className="size-4" strokeWidth={3.25} /> : ref.lessonNumber}
                          </span>
                          {/* On a phone the tags go under the summary, so the summary keeps the row's width. */}
                          <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                            <span className="min-w-0 flex-1">
                              <span className={cn("block font-bold leading-snug", !isOpen && "text-ink-2")}>{ref.lesson.title}</span>
                              <span className="mt-0.5 block text-[0.9375rem] leading-snug text-ink-3">{ref.lesson.summary}</span>
                            </span>
                            <span className="flex shrink-0 items-center gap-2.5 text-sm font-semibold text-ink-3">
                              {ref.lesson.hardware && (
                                <span title="Has an optional part with a real robot" className="inline-flex text-cyan">
                                  <Cpu className="size-4" strokeWidth={2.25} aria-hidden />
                                  <span className="sr-only">Has an optional part with a real robot</span>
                                </span>
                              )}
                              {ref.lesson.kind && KIND_LABEL[ref.lesson.kind] && (
                                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", tone.soft, tone.text)}>{KIND_LABEL[ref.lesson.kind]}</span>
                              )}
                              {isOpen ? <span className="tabular sm:w-12 sm:text-right">{ref.lesson.minutes} min</span> : <span className="sm:w-12 sm:text-right">Soon</span>}
                            </span>
                          </span>
                        </>
                      );
                      return (
                        <li key={ref.id} className={cn(i > 0 && "border-t-2 border-line")}>
                          {isOpen ? (
                            <Link
                              href={ref.href}
                              className={cn("flex items-center gap-4 px-4 py-3.5 transition-colors duration-150 hover:bg-sunken sm:px-5", isNext && tone.soft)}
                            >
                              {row}
                            </Link>
                          ) : (
                            // A lesson to come is not a link, and its title is a step lighter. Its words stay at full strength: the
                            // outline is where a learner reads what is ahead.
                            <div className="flex items-center gap-4 px-4 py-3.5 sm:px-5">{row}</div>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}

                <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink-3 sm:ml-16">
                  <span className="font-bold text-ink-2">After this chapter</span> {lowerFirst(chapter.outcome.replace(/^after this chapter,?\s*/i, ""))}
                </p>
              </section>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}

/** Opens a level of a long course: what it covers, how long it is, and who can stop after it. */
function LevelHeading({ course, level }: { course: Course; level: CourseLevel }) {
  const from = course.chapters.findIndex((chapter) => chapter.slug === level.first);
  const next = course.levels?.[course.levels.indexOf(level) + 1];
  const chapters = course.chapters.slice(from, next && course.chapters.findIndex((chapter) => chapter.slug === next.first));
  const lessons = chapters.flatMap((chapter) => chapter.lessons);
  const hours = lessons.reduce((sum, lesson) => sum + lesson.minutes, 0) / 60;
  return (
    <header className="border-t-2 border-line pt-10 [&:not(:first-child)]:mt-6">
      <h2 className="display text-4xl sm:text-5xl">{level.title}</h2>
      <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink-2 text-pretty">{level.summary}</p>
      <p className="mt-1 max-w-2xl text-lg leading-relaxed text-ink-2 text-pretty">{level.stop}</p>
      <p className="tabular mt-3 text-[0.9375rem] font-bold text-ink-3">
        Chapters {from + 1} to {from + chapters.length}, {lessons.length} lessons, about {hours.toFixed(1)} hours
      </p>
    </header>
  );
}

function lowerFirst(text: string): string {
  return text ? text[0].toLowerCase() + text.slice(1) : text;
}
