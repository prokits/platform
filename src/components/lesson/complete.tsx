"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { type LessonInfo } from "./context";

/**
 * A damped step response settling onto its target line: the product's mark, and the picture of finishing something.
 * Drawn once when the lesson is completed.
 */
function SettlingCurve() {
  const points: string[] = [];
  const zeta = 0.32;
  const wn = 9;
  const wd = wn * Math.sqrt(1 - zeta * zeta);
  for (let i = 0; i <= 120; i++) {
    const t = (i / 120) * 1.6;
    const y = 1 - Math.exp(-zeta * wn * t) * (Math.cos(wd * t) + ((zeta * wn) / wd) * Math.sin(wd * t));
    points.push(`${(8 + (i / 120) * 224).toFixed(1)},${(64 - y * 40).toFixed(1)}`);
  }
  return (
    <svg viewBox="0 0 240 76" className="h-auto w-60" aria-hidden>
      <line x1="8" x2="232" y1="24" y2="24" stroke="var(--line-strong)" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" />
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        className="settle-draw"
      />
      <circle cx="232" cy="24" r="6.5" fill="var(--green)" stroke="var(--bg)" strokeWidth="2.5" className="settle-dot" />
    </svg>
  );
}

/** Only the last lesson needs the whole course's outline. */
const loadEnd = () => import("./course-end").then((m) => m.CourseEnd);
/**
 * `loading` is what keeps the lesson on the page meanwhile: without it Next has no boundary here, the whole page goes
 * blank until the ending has arrived, and the reader is left at the top. It is as tall as the ending, for the scroll.
 */
const CourseEnd = dynamic(loadEnd, { loading: () => <div className="h-[44rem] sm:h-[27rem]" /> });

/** A chapter's name can be longer than a phone is wide: there the button takes the full width and its words may wrap. */
const LONG = "max-sm:h-auto max-sm:min-h-[3.25rem] max-sm:w-full max-sm:whitespace-normal max-sm:px-5 max-sm:py-2.5 max-sm:text-center";

export function LessonComplete({ info, onRestart }: { info: LessonInfo; onRestart: () => void }) {
  const again = (
    <button
      type="button"
      onClick={onRestart}
      className="ml-auto rounded-md px-3 py-2 text-sm font-bold text-ink-3 transition-colors duration-150 hover:text-ink"
    >
      Restart lesson
    </button>
  );
  if (!info.next) {
    return (
      <section id="lesson-complete" className="step-enter mt-20 scroll-mt-24 rounded-2xl bg-sunken px-4 pt-4 pb-10 sm:px-10 sm:pt-10" aria-live="polite">
        <CourseEnd course={info.course} published={info.published} restart={again} />
      </section>
    );
  }
  return (
    <section id="lesson-complete" className="step-enter mt-20 scroll-mt-24 rounded-2xl bg-sunken px-6 py-10 sm:px-10" aria-live="polite">
      <SettlingCurve />
      <h2 className="display mt-6 text-4xl">Lesson complete</h2>
      <p className="mt-2 text-lg text-ink-2">
        You finished {info.chapterNumber}.{info.lessonNumber}, {info.title}.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Link href={info.next.href} className={buttonClass("primary", "lg", LONG)}>
          {info.next.newChapter ? `Start chapter: ${info.next.chapterTitle}` : `Next: ${info.next.title}`}
        </Link>
        <Link href={info.backHref} className={buttonClass("secondary", "lg")}>
          Course overview
        </Link>
        {again}
      </div>
    </section>
  );
}
