import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { lessonsOf } from "./index";
import type { LabFiles } from "@/lib/machine/machine";
import { setupScript } from "./lab-setup";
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

/**
 * The scripts of a lesson that uses the Linux machine, from its lab/ folder: what to put in place before it starts, how
 * its tasks are checked, and a solution. A lesson that only needs the machine as it is has no folder and gets the shared
 * helpers alone.
 */
export function labFiles(chapter: string, lesson: string): LabFiles | undefined {
  if (!lessonIsPublished(chapter, lesson)) return undefined;
  const read = (name: string): string | undefined => {
    const path = join(CONTENT_DIR, chapter, lesson, "lab", name);
    return existsSync(path) ? readFileSync(path, "utf8") : undefined;
  };
  return {
    id: `${chapter}/${lesson}`,
    lib: readFileSync(join(process.cwd(), "lab/agent/lib.sh"), "utf8"),
    setup: setupScript(CONTENT_DIR, `${chapter}/${lesson}`),
    checks: read("checks.sh"),
    reference: read("reference.sh"),
  };
}
