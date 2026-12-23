import "server-only";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { lessons } from "./index";

const CONTENT_DIR = join(process.cwd(), "content");

/** A lesson is published when its lesson.mdx file exists. Until then the course map shows it as coming soon. */
export function lessonIsPublished(chapter: string, lesson: string): boolean {
  if (!/^[a-z0-9-]+$/.test(chapter) || !/^[a-z0-9-]+$/.test(lesson)) return false;
  return existsSync(join(CONTENT_DIR, chapter, lesson, "lesson.mdx"));
}

/** Ids of every published lesson, in course order. */
export function publishedLessonIds(): string[] {
  return lessons.filter((ref) => lessonIsPublished(ref.chapter.slug, ref.lesson.slug)).map((ref) => ref.id);
}
