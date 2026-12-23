import { course } from "@content/course";
import type { LessonRef } from "./types";

export { course };
export type * from "./types";

export const lessonId = (chapter: string, lesson: string): string => `${chapter}/${lesson}`;
export const lessonHref = (chapter: string, lesson: string): string => `/learn/${chapter}/${lesson}`;

/** Every lesson in course order. */
export const lessons: LessonRef[] = course.chapters.flatMap((chapter, c) =>
  chapter.lessons.map((lesson, l) => ({
    id: lessonId(chapter.slug, lesson.slug),
    href: lessonHref(chapter.slug, lesson.slug),
    chapter,
    lesson,
    chapterNumber: c + 1,
    lessonNumber: l + 1,
    index: 0,
  })),
);
lessons.forEach((ref, i) => {
  ref.index = i;
});

const byId = new Map(lessons.map((ref) => [ref.id, ref]));

export function findLesson(chapter: string, lesson: string): LessonRef | undefined {
  return byId.get(lessonId(chapter, lesson));
}

export function lessonAfter(ref: LessonRef): LessonRef | undefined {
  return lessons[ref.index + 1];
}

export function lessonBefore(ref: LessonRef): LessonRef | undefined {
  return lessons[ref.index - 1];
}

export const totalMinutes = lessons.reduce((sum, ref) => sum + ref.lesson.minutes, 0);
