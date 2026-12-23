import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { lessons } from "./index";
import type { LessonRef } from "./types";

export type GlossaryEntry = {
  term: string;
  definition: string;
  /** The lesson that introduces the term. */
  lesson: LessonRef;
};

const TERM = /<Term\s+def=(?:"([^"]+)"|'([^']+)')\s*>([\s\S]*?)<\/Term>/g;

/**
 * Every term the published lessons define, in alphabetical order.
 * The glossary is not written by hand: it is collected from <Term def="..."> in the lesson files,
 * so a term is listed as soon as the lesson that introduces it exists. The first lesson to define a term wins.
 */
export function glossary(): GlossaryEntry[] {
  const seen = new Map<string, GlossaryEntry>();
  for (const ref of lessons) {
    const file = join(process.cwd(), "content", ref.chapter.slug, ref.lesson.slug, "lesson.mdx");
    if (!existsSync(file)) continue;
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(TERM)) {
      const term = match[3].replace(/\s+/g, " ").trim();
      const key = term.toLowerCase();
      if (!term || seen.has(key)) continue;
      seen.set(key, { term, definition: (match[1] ?? match[2]).trim(), lesson: ref });
    }
  }
  return [...seen.values()].sort((a, b) => a.term.localeCompare(b.term, "en", { sensitivity: "base" }));
}
