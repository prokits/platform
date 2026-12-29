#!/usr/bin/env node
/**
 * Checks every quotation in the articles of the Linux course against docs/curriculum/linux/excerpts/<slug>.txt: those of
 * the history chapter, and any other lesson with that slug.
 *
 *   node scripts/check-quotes.mjs            all articles that have excerpts
 *   node scripts/check-quotes.mjs linux-1991 one of them
 *
 * An excerpt file holds the few words around each quotation as the document has them, under the document's address:
 *
 *   # https://example.org/the-document
 *   ... the sentence that is quoted, copied from the document and not from the article ...
 *
 * Words in quotation marks that nobody said (a title, a word talked about) go under "# not a quotation". Keep excerpts
 * short: whole documents do not belong in the repository. Spaces, line breaks, capitals and kinds of quotation mark are
 * not compared, and "..." or "[...]" in an article may stand for words left out.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CONTENT = new URL("../content/", import.meta.url);
const HISTORY = new URL("unix-history/", CONTENT);
const EXCERPTS = new URL("../docs/curriculum/linux/excerpts/", import.meta.url);

export const plain = (text) =>
  text
    .replace(/^[ \t]*>+ ?/gm, "")
    .replace(/(\w)[-\u00ad]\n\s*(\w)/g, "$1$2")
    .replace(/["'“”‘’`*_\\[\]\ufffd\u0080-\u009f]/g, "")
    .replace(/[–—]|--/g, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/** The parts of a quotation between the places where words were left out, without the full stop the sentence needed. */
const parts = (text) =>
  text
    .split(/\[\.\.\.\]|(?<=^|\s)\.\.\.(?=\s|$)/)
    .map((part) => plain(part).replace(/^[.,;:]+|[.,;:]+$/g, "").trim())
    .filter((part) => part.length > 2);

/** Every quotation of an article: in its sentences, set apart as a block, and in its documents. */
export function quotations(mdx) {
  const found = [];
  // The figures' texts are template strings that begin and end on a line of their own.
  let rest = mdx.replace(/\b(?:body|text)=\{`\n([\s\S]*?)\n`\}/g, (_, text) => (found.push(...text.split(/\n{2,}/)), ""));
  rest = rest.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, (code) => code.replace(/"/g, ""));
  rest = rest.replace(/(?:^>.*\n?)+/gm, (block) => (found.push(...block.replace(/^> ?/gm, "").split(/\n{2,}/)), "\n"));
  // An address is written {"name@host"} in MDX.
  rest = rest.replace(/\{"([^"]*)"\}/g, "$1").replace(/<[A-Z][^>]*>/g, " ").replace(/^import .*$/gm, "");
  for (const paragraph of rest.split(/\n{2,}/)) for (const [, words] of paragraph.matchAll(/"([^"]+)"/g)) found.push(words);
  return found.flatMap(parts);
}

export function excerpts(slug) {
  const file = new URL(`${slug}.txt`, EXCERPTS);
  if (!existsSync(file)) return null;
  return readFileSync(file, "utf8").split(/^# (?=https?:|not a quotation)/m).slice(1).map((section) => {
    const end = section.indexOf("\n");
    return { source: section.slice(0, end).trim(), text: plain(section.slice(end)) };
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lessons = new Map();
  for (const chapter of readdirSync(CONTENT, { withFileTypes: true }).filter((one) => one.isDirectory()))
    for (const slug of readdirSync(new URL(`${chapter.name}/`, CONTENT))) lessons.set(slug, new URL(`${chapter.name}/${slug}/lesson.mdx`, CONTENT));
  const withExcerpts = readdirSync(EXCERPTS).map((name) => name.replace(/\.txt$/, ""));
  const slugs = process.argv.length > 2 ? process.argv.slice(2) : [...new Set([...readdirSync(HISTORY), ...withExcerpts])].filter((slug) => lessons.has(slug));
  let wrong = 0;
  for (const slug of slugs) {
    const known = excerpts(slug);
    if (!known) {
      console.log(`warn   ${slug} has no excerpts`);
      continue;
    }
    const all = quotations(readFileSync(lessons.get(slug), "utf8"));
    const lost = all.filter((words) => !known.some(({ text }) => text.includes(words)));
    for (const words of lost) console.log(`error  ${slug}: not in its excerpts: ${words.slice(0, 160)}`);
    wrong += lost.length;
    console.log(`${slug}: ${all.length} quotations, ${known.filter((one) => one.source.startsWith("http")).length} documents`);
  }
  process.exit(wrong ? 1 : 0);
}
