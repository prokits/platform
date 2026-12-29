"use client";

import { BookOpen, Check, X } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { Button, buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { progress, useLessonProgress, useProgressReady } from "@/lib/progress/store";
import { type LessonInfo, LessonInfoContext } from "./context";

export type Section = { id: string; title: string };

/** Everything around an article's own text: the bar at the top, the title, the list of sections and the way on. */
export function ArticlePage({ sections, children }: { sections: Section[]; children: ReactNode }) {
  const info = useContext(LessonInfoContext);
  const id = info?.id;
  const done = useLessonProgress(id ?? "preview")?.done ?? false;
  const ready = useProgressReady();
  const text = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [current, setCurrent] = useState("");

  // An article is one step long, so opening it only makes it the page the course map offers to go on with.
  useEffect(() => {
    if (ready && id) progress.reach(id, 0, 1);
  }, [ready, id]);

  // How far down the text the reader is, and in which section. The bar is moved directly, not by rendering the page again.
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = text.current?.getBoundingClientRect();
      if (!box) return;
      const read = Math.min(1, Math.max(0, (window.innerHeight - box.top) / box.height));
      if (bar.current) bar.current.style.scale = `${window.scrollY > 0 ? read : 0} 1`;
      const passed = sections.filter((section) => (document.getElementById(section.id)?.getBoundingClientRect().top ?? Infinity) < window.innerHeight * 0.35);
      setCurrent(passed.at(-1)?.id ?? "");
    };
    const later = () => {
      frame ||= requestAnimationFrame(measure);
    };
    later();
    window.addEventListener("scroll", later, { passive: true });
    window.addEventListener("resize", later);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", later);
      window.removeEventListener("resize", later);
    };
  }, [sections]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 bg-bg">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-3 px-3 sm:gap-5 sm:px-5">
          <Link
            href={info?.backHref ?? "/#courses"}
            aria-label="Close article and return to the course"
            title="Close article"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-md text-ink-2 transition-[background-color,color,transform] duration-150 ease-out hover:bg-sunken hover:text-ink active:scale-[0.94]"
          >
            <X className="size-[1.375rem]" strokeWidth={2.25} />
          </Link>
          <div aria-hidden className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-line">
            <span ref={bar} className="block h-full origin-left scale-x-0 rounded-full bg-green" />
          </div>
          <p className="tabular w-14 shrink-0 text-right text-sm font-bold text-ink-3">{info?.minutes ?? 0} min</p>
          <ThemeToggle className="-ml-1 sm:-ml-2" />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[720px] flex-1 px-5 pt-10 pb-24 sm:px-6 sm:pt-16 lg:max-w-[1120px] lg:px-10">
        {info && (
          <header className="mb-10 sm:mb-14">
            <p className="text-[0.9375rem] font-bold text-accent">
              Chapter {info.chapterNumber}: {info.chapterTitle}
            </p>
            <h1 className="display mt-3 max-w-[16ch] text-[2.75rem] text-balance sm:text-[4.25rem] lg:text-[5.25rem]">{info.title}</h1>
            <p className="mt-5 max-w-[44ch] text-xl leading-normal text-ink-2 text-pretty sm:mt-7 sm:text-[1.4375rem]">{info.summary}</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.9375rem] font-bold text-ink-3">
              <span className="tabular inline-flex items-center gap-2">
                <BookOpen className="size-[1.125rem]" strokeWidth={2.25} aria-hidden />
                {info.minutes} minutes to read
              </span>
              {done && (
                <span className="fade-enter inline-flex items-center gap-2 text-green">
                  <Tick />
                  You have read this
                </span>
              )}
            </div>
          </header>
        )}

        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_12.5rem] lg:gap-14">
          <div className="min-w-0">
            <div ref={text} className="prose article">
              {children}
            </div>
            {info && ready && <ArticleEnd info={info} done={done} />}
          </div>
          {sections.length > 2 && (
            <nav aria-labelledby="on-this-page" className="hidden lg:block">
              <div className="sticky top-24 max-h-[calc(100dvh-7.5rem)] overflow-y-auto pb-4">
                <p id="on-this-page" className="mb-2 pl-4 text-sm font-bold">
                  In this article
                </p>
                <ul className="border-l-2 border-line text-[0.9375rem] leading-snug">
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        aria-current={section.id === current ? "location" : undefined}
                        className={cn(
                          "-ml-0.5 block border-l-2 py-1.5 pl-4 font-medium transition-colors duration-150",
                          section.id === current ? "border-accent text-accent" : "border-transparent text-ink-3 hover:text-ink",
                        )}
                      >
                        {section.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </nav>
          )}
        </div>
      </main>
    </div>
  );
}

function Tick({ big = false }: { big?: boolean }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-green text-bg", big ? "size-11" : "size-5")} aria-hidden>
      <Check className={big ? "size-6" : "size-3"} strokeWidth={3.5} />
    </span>
  );
}

/** A title can be longer than a phone is wide: there the button takes the full width and its words may wrap. */
const LONG = "max-sm:h-auto max-sm:min-h-[3.25rem] max-sm:w-full max-sm:whitespace-normal max-sm:px-5 max-sm:py-2.5 max-sm:text-center";

/** The foot of the page: the button that marks the article as read, and then the way on. */
function ArticleEnd({ info, done }: { info: LessonInfo; done: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // The button that was pressed goes away, so what took its place is given the focus.
  const [pressed, setPressed] = useState(false);
  useEffect(() => {
    if (pressed) (done ? heading : button).current?.focus();
  }, [pressed, done]);

  const press = (change: () => void) => {
    setPressed(true);
    change();
  };

  return (
    <section id="article-end" className={cn("mt-20 scroll-mt-24 rounded-2xl px-6 py-9 sm:px-10", done ? "bg-green-soft" : "bg-sunken")}>
      {done ? (
        <>
          <div className="flex items-center gap-4">
            <Tick big />
            <h2 ref={heading} tabIndex={-1} className="display text-3xl outline-none sm:text-4xl">
              Article read
            </h2>
          </div>
          <p className="mt-4 text-lg text-ink-2">
            You have read {info.chapterNumber}.{info.lessonNumber}, {info.title}.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            {info.next && (
              <Link href={info.next.href} className={buttonClass("primary", "lg", LONG)}>
                {info.next.newChapter ? `Start chapter: ${info.next.chapterTitle}` : `Next: ${info.next.title}`}
              </Link>
            )}
            <Link href={info.backHref} className={buttonClass(info.next ? "secondary" : "primary", "lg")}>
              Course overview
            </Link>
            <button
              type="button"
              onClick={() => press(() => progress.resetLesson(info.id))}
              className="rounded-md px-3 py-2 text-sm font-bold text-ink-3 transition-colors duration-150 hover:text-ink sm:ml-auto"
            >
              Mark as unread
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="display-sm text-2xl sm:text-[1.75rem]">The end of the article</h2>
            <p className="mt-1.5 max-w-[44ch] text-[1.0625rem] leading-relaxed text-ink-2">
              Mark it as read, and the course goes on from here. It stays open to come back to.
            </p>
          </div>
          <Button ref={button} variant="primary" size="lg" className="shrink-0 max-sm:w-full" onClick={() => press(() => progress.complete(info.id, 1))}>
            Done reading
          </Button>
        </div>
      )}
    </section>
  );
}
