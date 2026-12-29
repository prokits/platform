import { course as robotics } from "@content/course";
import { course as linux } from "@content/linux-course";
import type { Course, LessonRef } from "./types";

export type * from "./types";

/** Every course, in the order the site shows them. Their chapter slugs never clash: a lesson's address leaves the course out. */
export const courses: Course[] = [robotics, linux];

export const courseHref = (course: string, chapter?: string): string => `/courses/${course}${chapter ? `#${chapter}` : ""}`;
export const lessonId = (chapter: string, lesson: string): string => `${chapter}/${lesson}`;
export const lessonHref = (chapter: string, lesson: string): string => `/learn/${chapter}/${lesson}`;

const byCourse = new Map(courses.map((course) => [course.slug, refsOf(course)]));

/** Every lesson of every course, course by course. */
export const lessons: LessonRef[] = [...byCourse.values()].flat();

const byId = new Map(lessons.map((ref) => [ref.id, ref]));

function refsOf(course: Course): LessonRef[] {
  const refs = course.chapters.flatMap((chapter, c) =>
    chapter.lessons.map((lesson, l) => ({
      id: lessonId(chapter.slug, lesson.slug),
      href: lessonHref(chapter.slug, lesson.slug),
      course,
      chapter,
      lesson,
      chapterNumber: c + 1,
      lessonNumber: l + 1,
      index: 0,
    })),
  );
  refs.forEach((ref, i) => {
    ref.index = i;
  });
  return refs;
}

export function findCourse(slug: string): Course | undefined {
  return courses.find((course) => course.slug === slug);
}

/** The course a chapter belongs to. */
export function courseOfChapter(chapter: string): Course | undefined {
  return courses.find((course) => course.chapters.some((c) => c.slug === chapter));
}

/** The lessons of one course, in order. */
export function lessonsOf(course: string): LessonRef[] {
  return byCourse.get(course) ?? [];
}

export function minutesOf(course: string): number {
  return lessonsOf(course).reduce((sum, ref) => sum + ref.lesson.minutes, 0);
}

export function findLesson(chapter: string, lesson: string): LessonRef | undefined {
  return byId.get(lessonId(chapter, lesson));
}

/** The next lesson of the same course. */
export function lessonAfter(ref: LessonRef): LessonRef | undefined {
  return lessonsOf(ref.course.slug)[ref.index + 1];
}

export function lessonBefore(ref: LessonRef): LessonRef | undefined {
  return lessonsOf(ref.course.slug)[ref.index - 1];
}
