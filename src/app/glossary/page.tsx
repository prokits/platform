import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/site/shell";
import { glossary } from "@/lib/course/glossary";

export const metadata: Metadata = {
  title: "Glossary",
  description: "Every term the courses define, with the lesson that introduces it.",
};

export default function GlossaryPage() {
  const entries = glossary();
  const letters = [...new Set(entries.map((e) => e.term[0].toUpperCase()))];

  return (
    <SiteShell>
      <div className="mx-auto w-full max-w-[820px] px-4 pt-12 sm:px-6 sm:pt-16">
        <h1 className="display text-[2.75rem] sm:text-[3.5rem]">Glossary</h1>
        <p className="mt-4 max-w-[58ch] text-lg text-ink-2 text-pretty">
          Every term the courses define, in one place. Each links to the lesson where you first meet it.
        </p>

        {entries.length === 0 ? (
          <p className="mt-12 rounded-lg bg-sunken px-5 py-6 text-ink-2">Terms appear here as lessons are published.</p>
        ) : (
          <>
            <nav aria-label="Jump to a letter" className={letters.length > 5 ? "mt-8 flex flex-wrap gap-1.5" : "hidden"}>
              {letters.map((letter) => (
                <a
                  key={letter}
                  href={`#letter-${letter}`}
                  className="inline-flex size-9 items-center justify-center rounded-md text-[0.9375rem] font-bold text-ink-2 transition-colors duration-150 hover:bg-sunken hover:text-ink"
                >
                  {letter}
                </a>
              ))}
            </nav>

            <div className="mt-8 flex flex-col gap-10">
              {letters.map((letter) => (
                <section key={letter} id={`letter-${letter}`} className="scroll-mt-24" aria-label={letter}>
                  <h2 className="display-sm border-b-2 border-line pb-2 text-2xl text-accent">{letter}</h2>
                  <dl>
                    {entries
                      .filter((e) => e.term[0].toUpperCase() === letter)
                      .map((entry) => (
                        <div key={entry.term} className="grid gap-x-8 gap-y-1 border-b border-line py-4 sm:grid-cols-[14rem_1fr]">
                          <dt className="text-[1.0625rem] font-bold">{entry.term}</dt>
                          <dd className="text-[1.0625rem] leading-relaxed text-ink-2">
                            {entry.definition}{" "}
                            <Link
                              href={entry.lesson.href}
                              className="whitespace-nowrap text-[0.9375rem] font-bold text-accent underline-offset-4 hover:underline"
                            >
                              {entry.lesson.course.name} {entry.lesson.chapterNumber}.{entry.lesson.lessonNumber}
                            </Link>
                          </dd>
                        </div>
                      ))}
                  </dl>
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </SiteShell>
  );
}
