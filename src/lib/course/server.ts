import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { lessonsOf } from "./index";
import { labStepsIn } from "./lab-steps";

const CONTENT_DIR = join(process.cwd(), "content");

/** A lesson is published when its lesson.mdx file exists. Until then the course map shows it as coming soon. */
export function lessonIsPublished(chapter: string, lesson: string): boolean {
  if (!/^[a-z0-9-]+$/.test(chapter) || !/^[a-z0-9-]+$/.test(lesson)) return false;
  return existsSync(join(CONTENT_DIR, chapter, lesson, "lesson.mdx"));
}

/** Ids of the published lessons of one course, in order. */
export function publishedLessonIds(course: string): string[] {
  return lessonsOf(course).filter((ref) => lessonIsPublished(ref.chapter.slug, ref.lesson.slug)).map((ref) => ref.id);
}

/** Which step each code lab of a published lesson is in, by lab id. Empty when the file cannot be read. */
export function labSteps(chapter: string, lesson: string): Record<string, number> {
  if (!lessonIsPublished(chapter, lesson)) return {};
  try {
    return labStepsIn(readFileSync(join(CONTENT_DIR, chapter, lesson, "lesson.mdx"), "utf8"));
  } catch {
    return {};
  }
}
