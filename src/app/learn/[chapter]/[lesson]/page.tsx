import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LessonInfoProvider, type LessonInfo } from "@/components/lesson";
import { LessonSkeleton } from "@/components/lesson/skeleton";
import { courseHref, findLesson, lessonAfter, lessons } from "@/lib/course";
import { labFiles, labSteps, lessonIsPublished, publishedLessonIds } from "@/lib/course/server";

export function generateStaticParams() {
  const published = lessons.filter((ref) => lessonIsPublished(ref.chapter.slug, ref.lesson.slug));
  // Cache Components needs at least one sample; fall back to the first lesson so the route can be validated.
  const list = published.length > 0 ? published : lessons.slice(0, 1);
  return list.map((ref) => ({ chapter: ref.chapter.slug, lesson: ref.lesson.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/[chapter]/[lesson]">): Promise<Metadata> {
  const { chapter, lesson } = await params;
  const ref = findLesson(chapter, lesson);
  if (!ref) return {};
  return { title: ref.lesson.title, description: ref.lesson.summary };
}

type Params = PageProps<"/learn/[chapter]/[lesson]">["params"];

/**
 * The page itself reads nothing from the URL, so one prefetched shell serves every lesson link.
 * The lesson is resolved inside the boundary and streams in behind the skeleton.
 */
export default function LessonPage({ params }: PageProps<"/learn/[chapter]/[lesson]">) {
  return (
    <Suspense fallback={<LessonSkeleton />}>
      <LessonBody params={params} />
    </Suspense>
  );
}

async function LessonBody({ params }: { params: Params }) {
  const { chapter, lesson } = await params;
  const ref = findLesson(chapter, lesson);
  if (!ref || !lessonIsPublished(chapter, lesson)) notFound();

  const { default: Content } = await import(`@content/${chapter}/${lesson}/lesson.mdx`);

  let next = lessonAfter(ref);
  while (next && !lessonIsPublished(next.chapter.slug, next.lesson.slug)) next = lessonAfter(next);

  const info: LessonInfo = {
    id: ref.id,
    title: ref.lesson.title,
    summary: ref.lesson.summary,
    minutes: ref.lesson.minutes,
    chapterTitle: ref.chapter.title,
    chapterNumber: ref.chapterNumber,
    lessonNumber: ref.lessonNumber,
    hardware: ref.lesson.hardware ?? false,
    course: ref.course.slug,
    backHref: courseHref(ref.course.slug, ref.chapter.slug),
    next: next
      ? { title: next.lesson.title, href: next.href, chapterTitle: next.chapter.title, newChapter: next.chapter.slug !== ref.chapter.slug }
      : null,
    published: next ? undefined : publishedLessonIds(ref.course.slug),
    labs: labSteps(chapter, lesson),
    lab: ref.course.slug === "linux" ? labFiles(chapter, lesson) : undefined,
  };

  return (
    <LessonInfoProvider info={info}>
      <Content />
    </LessonInfoProvider>
  );
}
