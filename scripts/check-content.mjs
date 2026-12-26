#!/usr/bin/env node
/**
 * Check lesson content without a browser.
 *
 *   node scripts/check-content.mjs                 every lesson
 *   node scripts/check-content.mjs driving         one chapter
 *   node scripts/check-content.mjs driving/odometry one lesson
 *   node scripts/check-content.mjs --strict        treat warnings as errors
 *
 * What it checks:
 *   - the outlines in content/course.ts and content/linux-course.ts (slugs, required fields, duplicates)
 *   - every lesson.mdx compiles as MDX
 *   - the file is one <Lesson> made of <Step>s
 *   - every component used is either global (src/mdx-components.tsx) or imported, and imports resolve
 *   - quizzes have a right answer, numeric questions have an answer, figures have alt text
 *   - every local image and video a lesson points at exists under public/
 *   - house rules that are easy to break: long steps, more than one question in a step, a missing recap,
 *     hardcoded colours in lesson widgets, a widget that uses hooks without "use client"
 *
 * Errors make the script exit with status 1. Warnings are things to look at, and do not.
 */
import { compile } from "@mdx-js/mdx";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = join(ROOT, "content");
const PUBLIC = join(ROOT, "public");
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const args = process.argv.slice(2);
const strict = args.includes("--strict");
const filter = args.find((a) => !a.startsWith("--")) ?? "";

/** @type {{ level: "error" | "warn"; where: string; text: string }[]} */
const findings = [];
const error = (where, text) => findings.push({ level: "error", where, text });
const warn = (where, text) => findings.push({ level: "warn", where, text });

// ---------------------------------------------------------------------------------------------------------------------
// Outline

/** @type {{ file: string; course: import("../src/lib/course/types").Course }[]} */
const outlines = [];
for (const file of ["course.ts", "linux-course.ts"]) {
  try {
    outlines.push({ file, course: (await import(pathToFileURL(join(CONTENT, file)).href)).course });
  } catch (e) {
    console.error(`Could not load content/${file}: ${e.message}`);
    process.exit(1);
  }
}

const outlineIds = new Set();
const chapterSlugs = new Set();
for (const { file, course } of outlines) {
  for (const [ci, chapter] of course.chapters.entries()) {
    const where = `${file} chapter ${ci + 1}`;
    if (!SLUG.test(chapter.slug ?? "")) error(where, `slug "${chapter.slug}" must be lower-case words joined by hyphens`);
    if (chapterSlugs.has(chapter.slug)) error(where, `duplicate chapter slug "${chapter.slug}"`);
    chapterSlugs.add(chapter.slug);
    for (const field of ["title", "summary", "outcome"]) if (!chapter[field]?.trim()) error(where, `missing ${field}`);
    if (!chapter.lessons?.length) error(where, "has no lessons");
    const seen = new Set();
    for (const [li, lesson] of (chapter.lessons ?? []).entries()) {
      const at = `${file} ${chapter.slug} lesson ${li + 1}`;
      if (!SLUG.test(lesson.slug ?? "")) error(at, `slug "${lesson.slug}" must be lower-case words joined by hyphens`);
      if (seen.has(lesson.slug)) error(at, `duplicate lesson slug "${lesson.slug}"`);
      seen.add(lesson.slug);
      for (const field of ["title", "summary"]) if (!lesson[field]?.trim()) error(at, `missing ${field}`);
      if (!(lesson.minutes >= 2 && lesson.minutes <= 60)) error(at, `minutes should be between 2 and 60 (got ${lesson.minutes})`);
      outlineIds.add(`${chapter.slug}/${lesson.slug}`);
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Which components a lesson may use without importing them

const globals = new Set();
{
  const source = readFileSync(join(ROOT, "src/mdx-components.tsx"), "utf8");
  const block = source.match(/const components: MDXComponents = \{([\s\S]*?)\n\};/);
  for (const line of (block?.[1] ?? "").split("\n")) {
    const name = line.trim().match(/^([A-Za-z][A-Za-z0-9]*)\s*[,:]/)?.[1];
    if (name && /^[A-Z]/.test(name)) globals.add(name);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Lessons

const isDir = (p) => existsSync(p) && statSync(p).isDirectory();

const lessonDirs = [];
for (const chapter of readdirSync(CONTENT).filter((n) => isDir(join(CONTENT, n)))) {
  for (const lesson of readdirSync(join(CONTENT, chapter)).filter((n) => isDir(join(CONTENT, chapter, n)))) {
    const id = `${chapter}/${lesson}`;
    if (filter && id !== filter && chapter !== filter) continue;
    lessonDirs.push({ id, chapter, lesson, dir: join(CONTENT, chapter, lesson) });
  }
}

const attr = (node, name) => node.attributes?.find((a) => a.type === "mdxJsxAttribute" && a.name === name);
/** The value of a JSX attribute: a string, `true` for a bare attribute, or the source text of an expression. */
/** Names of the rooms a lesson can ask for, read from the scene registries. */
const ROOM_NAMES = (() => {
  const names = new Set();
  for (const file of ["src/lib/python/scenes.ts", "src/lib/python/course-scenes.ts"]) {
    const source = readFileSync(join(ROOT, file), "utf8");
    const start = source.search(/export const (COURSE_)?SCENES = \{/);
    if (start < 0) continue;
    const body = source.slice(start, source.indexOf("}", start));
    for (const m of body.matchAll(/^\s*(?:"([^"]+)"|([A-Za-z][\w]*))\s*[,:]/gm)) names.add(m[1] ?? m[2]);
  }
  return names;
})();

/** Scenes made from a number, on demand: "track-12", "vacuum-room-3". See `generatedTrack` and `generatedRoom` in src/lib/python/scenes.ts. */
const GENERATED_ROOM = /^(?:track|vacuum-room|building)-\d{1,9}$/;

/** A `scene` attribute that names a room must name one that exists. */
function roomScene(where, tag, value) {
  const text = String(value ?? "");
  const name = /^[\w-]+$/.test(text) ? text : (text.match(/base:\s*"([^"]+)"/) ?? [])[1];
  if (name && ROOM_NAMES.size > 0 && !ROOM_NAMES.has(name) && !GENERATED_ROOM.test(name)) error(where, `<${tag}> asks for the room "${name}", which does not exist. See the scene list in docs/authoring/lesson-authoring.md`);
}

const attrValue = (node, name) => {
  const a = attr(node, name);
  if (!a) return undefined;
  if (a.value === null || a.value === undefined) return true;
  return typeof a.value === "string" ? a.value : a.value.value;
};
const isJsx = (node) => node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";

function walk(node, visit, parents = []) {
  visit(node, parents);
  for (const child of node.children ?? []) walk(child, visit, [...parents, node]);
}

/** Words of prose in a subtree: text outside code, math and the option lists of questions. */
function proseWords(node) {
  let words = 0;
  walk(node, (n, parents) => {
    if (n.type !== "text") return;
    if (parents.some((p) => isJsx(p) && ["Quiz", "NumericAnswer", "Order", "Sort", "PredictPanel", "Recap", "Reveal"].includes(p.name))) return;
    words += n.value.split(/\s+/).filter(Boolean).length;
  });
  return words;
}

function resolveImport(spec, fromDir) {
  let base;
  if (spec.startsWith("@/")) base = join(ROOT, "src", spec.slice(2));
  else if (spec.startsWith("@content/")) base = join(CONTENT, spec.slice(9));
  else if (spec.startsWith(".")) base = resolve(fromDir, spec);
  else return true; // a package
  return ["", ".tsx", ".ts", ".mdx", "/index.ts", "/index.tsx"].some((ext) => existsSync(base + ext) && !isDir(base + ext));
}

function checkMedia(where, src, what) {
  if (typeof src !== "string" || src === "") return;
  if (/^https?:\/\//.test(src)) {
    warn(where, `${what} loads from the network (${src}). Download it into public/media/ so the lesson works offline and keeps working`);
    return;
  }
  if (!src.startsWith("/")) {
    error(where, `${what} src "${src}" must be an absolute path starting with /media/`);
    return;
  }
  if (!existsSync(join(PUBLIC, src))) error(where, `${what} file is missing: public${src}`);
}

let checked = 0;
for (const { id, dir } of lessonDirs) {
  const file = join(dir, "lesson.mdx");
  const rel = relative(ROOT, file);
  if (!existsSync(file)) {
    warn(relative(ROOT, dir), "folder has no lesson.mdx, so the lesson shows as coming soon");
    continue;
  }
  if (!outlineIds.has(id)) error(rel, `"${id}" is in no course outline, so nothing links to it`);
  checked++;

  const source = readFileSync(file, "utf8");
  let tree = null;
  try {
    await compile(source, {
      remarkPlugins: [remarkGfm, remarkMath, () => (t) => void (tree = t)],
    });
  } catch (e) {
    const place = e.line ? `:${e.line}:${e.column ?? 1}` : "";
    error(`${rel}${place}`, `does not compile: ${e.reason ?? e.message}`);
    continue;
  }

  // Imports
  const imported = new Set();
  for (const node of tree.children.filter((n) => n.type === "mdxjsEsm")) {
    for (const m of node.value.matchAll(/import\s+(?:([A-Za-z_$][\w$]*)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*["']([^"']+)["']/g)) {
      if (m[1]) imported.add(m[1]);
      for (const part of (m[2] ?? "").split(",")) {
        const name = part.trim().split(/\s+as\s+/).pop();
        if (name) imported.add(name);
      }
      if (!resolveImport(m[3], dir)) error(rel, `import "${m[3]}" does not resolve to a file`);
    }
  }

  // Structure: one <Lesson>, made of <Step>s
  const top = tree.children.filter((n) => n.type !== "mdxjsEsm" && !(n.type === "text" && !n.value.trim()));
  const lessonNode = top.find((n) => isJsx(n) && n.name === "Lesson");
  if (!lessonNode) {
    error(rel, "the file must contain one <Lesson> element wrapping everything");
    continue;
  }
  if (top.length > 1) error(rel, "nothing but imports may sit outside <Lesson>");
  const steps = lessonNode.children.filter((n) => isJsx(n));
  const strays = lessonNode.children.filter((n) => !isJsx(n) || n.name !== "Step");
  if (strays.length) error(rel, `everything inside <Lesson> must be inside a <Step> (found ${strays.length} thing(s) outside one)`);
  const stepNodes = steps.filter((n) => n.name === "Step");
  if (stepNodes.length < 3) error(rel, `a lesson needs at least 3 steps (found ${stepNodes.length})`);
  if (stepNodes.length > 10) warn(rel, `${stepNodes.length} steps is long. Aim for 5 to 8, or split the lesson`);

  // Components
  let questions = 0;
  let interactives = 0;
  const terms = new Map();
  // The ids of the code labs and line puzzles in this lesson, for the widgets that name one.
  const labIds = new Set();
  walk(lessonNode, (node) => {
    if (isJsx(node) && (node.name === "CodeLab" || node.name === "OrderAndRun" || node.name === "RewardLab") && typeof attrValue(node, "id") === "string") labIds.add(attrValue(node, "id"));
  });
  walk(lessonNode, (node, parents) => {
    if (!isJsx(node) || !node.name) return;
    const line = node.position?.start.line;
    const where = line ? `${rel}:${line}` : rel;
    const name = node.name.split(".")[0];
    if (/^[A-Z]/.test(name) && !globals.has(name) && !imported.has(name)) {
      error(where, `<${node.name}> is not a built-in lesson component and is not imported`);
    }
    if (/^[A-Z]/.test(name) && (imported.has(name) || ["DriveRoom", "NumbersOnlyDriver", "WiringBoard", "MotorBench", "FrameExplorer", "RangeProbe", "FilterScope", "ScanView", "LineSensorZoom", "GainSweep", "GainMap", "TraceCompare", "OdometryView", "BeliefBars", "ParticleView", "StateMachineView", "GridSearch", "TeachRecorder", "ArmExplorer", "GripLab", "ArcPad", "DrawPrediction", "CodeLab", "RewardLab", "OrderAndRun", "BatchRunner", "FlightRecorder", "ClipQuiz", "ExplainMoment"].includes(name))) interactives++;

    if (node.name === "Quiz") {
      questions++;
      const options = [];
      walk(node, (n) => void (isJsx(n) && n.name === "Option" && options.push(n)));
      const right = options.filter((o) => attr(o, "correct"));
      const multiple = Boolean(attr(node, "multiple"));
      if (options.length < 2) error(where, "a quiz needs at least two options");
      if (options.length > 5) warn(where, `${options.length} options is a lot. Three or four work best`);
      if (right.length === 0) error(where, "no option is marked `correct`");
      if (!multiple && right.length > 1) error(where, "more than one option is `correct`. Add `multiple` to the quiz, or fix the options");
      let explained = false;
      walk(node, (n) => void (isJsx(n) && n.name === "Explain" && (explained = true)));
      if (!explained) warn(where, "quiz has no <Explain>. Say why the right answer is right");
      const bare = options.filter((o) => !attr(o, "correct") && !attr(o, "feedback"));
      if (bare.length === options.length - right.length && options.length > 1) {
        warn(where, "no wrong option has `feedback`. Give at least the most tempting wrong answer a line that addresses the misconception");
      }
    }
    if (node.name === "Option" && !parents.some((p) => isJsx(p) && p.name === "Quiz")) error(where, "<Option> must be inside a <Quiz>");
    if (node.name === "NumericAnswer") {
      questions++;
      if (attrValue(node, "answer") === undefined) error(where, "<NumericAnswer> needs an `answer`");
      if (attrValue(node, "explain") === undefined) warn(where, "<NumericAnswer> has no `explain`");
    }
    if (node.name === "Order") {
      questions++;
      if (attrValue(node, "lines") === undefined) error(where, "<Order> needs `lines`: the lines in their correct order");
      if (attrValue(node, "explain") === undefined) warn(where, "<Order> has no `explain`");
    }
    if (node.name === "Sort") {
      questions++;
      if (attrValue(node, "buckets") === undefined || attrValue(node, "items") === undefined) error(where, "<Sort> needs `buckets` and `items`");
      const buckets = [...String(attrValue(node, "buckets") ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
      for (const m of String(attrValue(node, "items") ?? "").matchAll(/bucket:\s*"([^"]+)"/g)) {
        if (buckets.length && !buckets.includes(m[1])) error(where, `<Sort> item is in bucket "${m[1]}", which is not one of the buckets`);
      }
      if (attrValue(node, "explain") === undefined) warn(where, "<Sort> has no `explain`");
    }
    if (node.name === "PredictPanel") {
      questions++;
      if (attrValue(node, "question") === undefined) error(where, "<PredictPanel> needs a `question`");
      const opts = String(attrValue(node, "options") ?? "");
      if (!opts) {
        if (attrValue(node, "guess") === undefined && attrValue(node, "draw") === undefined) error(where, "<PredictPanel> needs `options`, a `guess` or `draw`");
      } else {
        const right = (opts.match(/correct:\s*true/g) ?? []).length;
        if (right !== 1) error(where, `<PredictPanel> needs exactly one option with \`correct: true\` (found ${right})`);
        if (/\btext:/.test(opts) && !/\blabel:/.test(opts)) error(where, "<PredictPanel> options use `label`, not `text`");
        if (!/feedback:/.test(opts)) warn(where, "no <PredictPanel> option has `feedback`. Say what would have to be true for the tempting wrong outcome to happen");
      }
      if (attrValue(node, "explain") === undefined) warn(where, "<PredictPanel> has no `explain`");
      // The outcome is shown either by a stage inside the panel or by the room the panel runs itself.
      const runsItself = attrValue(node, "scene") !== undefined;
      if (!runsItself && !node.children.some((n) => isJsx(n))) error(where, "<PredictPanel> needs a stage inside it that shows the outcome, or a `scene` and `behaviour` to run");
      if (runsItself && attrValue(node, "behaviour") === undefined) error(where, "<PredictPanel scene=…> needs a `behaviour` to run in that room");
      if (runsItself) roomScene(where, "PredictPanel", attrValue(node, "scene"));
    }
    if (node.name === "ClipQuiz") {
      questions++;
      if (attrValue(node, "question") === undefined) error(where, "<ClipQuiz> needs a `question`");
      const clip = String(attrValue(node, "replay") ?? "");
      if (!clip) error(where, "<ClipQuiz> needs a `replay`: the scene, the code and the duration of the run to show");
      else {
        for (const key of ["scene", "code", "duration"]) if (!new RegExp(`\\b${key}:`).test(clip)) error(where, `<ClipQuiz replay> needs \`${key}\``);
      }
      const opts = String(attrValue(node, "options") ?? "");
      const right = (opts.match(/correct:\s*true/g) ?? []).length;
      if (right !== 1) error(where, `<ClipQuiz> needs exactly one option with \`correct: true\` (found ${right})`);
      if ((opts.match(/feedback:/g) ?? []).length < (opts.match(/\blabel:/g) ?? []).length) warn(where, "a <ClipQuiz> option has no `feedback`. Every option says why it is or is not the cause");
      // A wrong answer sends the learner back to a lesson: the slug has to be one the course has.
      for (const m of opts.matchAll(/\blesson:\s*"([^"]+)"/g)) {
        if (![...outlineIds].some((id) => id.endsWith(`/${m[1]}`))) error(where, `<ClipQuiz> option points at the lesson "${m[1]}", which is in no course outline`);
      }
      const cause = String(attrValue(node, "cause") ?? "");
      if (!/\bt:/.test(cause) || !/\blabel:/.test(cause)) error(where, "<ClipQuiz> needs a `cause` with `t` (seconds) and a `label`");
    }
    if (node.name === "ExplainMoment") {
      if (typeof attrValue(node, "lab") !== "string") error(where, "<ExplainMoment> needs `lab`: the id of a code lab on the same page, in double quotes");
      else if (!labIds.has(attrValue(node, "lab"))) error(where, `<ExplainMoment lab="${attrValue(node, "lab")}"> names a code lab that is not in this lesson`);
    }
    if (node.name === "BatchRunner") {
      const before = /\bbefore:\s*"([^"]+)"/.exec(String(attrValue(node, "report") ?? ""))?.[1];
      if (before && !labIds.has(before)) error(where, `<BatchRunner report> compares with the code lab "${before}", which is not in this lesson`);
    }
    if (node.name === "FlightRecorder") {
      const source = String(attrValue(node, "source") ?? "");
      if (!/\b(lab|replay|clip):/.test(source)) error(where, "<FlightRecorder> needs a `source`: { lab: \"id of a code lab on the page\" }, { replay: \"a replay link\" } or { clip: { scene, code, duration } }");
      const named = /\blab:\s*"([^"]+)"/.exec(source)?.[1];
      if (named && !labIds.has(named)) error(where, `<FlightRecorder> names the code lab "${named}", which is not in this lesson`);
      const mode = attrValue(node, "mode");
      if (typeof mode === "string" && !["full", "replay"].includes(mode)) error(where, `<FlightRecorder mode="${mode}"> is not one of full, replay`);
      const pick = attrValue(node, "pickMoment");
      if (pick !== undefined && !(/\bprompt:/.test(String(pick)) && /\bwindow:/.test(String(pick)) && /\binside:/.test(String(pick)) && /\boutside:/.test(String(pick)))) {
        error(where, "<FlightRecorder pickMoment> needs `prompt`, `window: [from, to]` and `feedback: { inside, outside }`");
      }
    }
    if (node.name === "DriveRoom" || node.name === "NumbersOnlyDriver") {
      const scene = attrValue(node, "scene");
      if (scene === undefined) error(where, `<${node.name}> needs a \`scene\`: the name of a room`);
      else roomScene(where, node.name, scene);
      if (node.name === "DriveRoom") {
        const control = attrValue(node, "control");
        if (typeof control === "string" && !["jog", "auto", "none"].includes(control)) error(where, `<DriveRoom control="${control}"> is not one of jog, auto, none`);
        if (control === "auto" && attrValue(node, "behaviour") === undefined) error(where, '<DriveRoom control="auto"> needs a `behaviour`');
      }
    }
    if (node.name === "Figure") {
      const alt = attrValue(node, "alt");
      if (typeof alt !== "string" || alt.trim().length < 8) error(where, "<Figure> needs `alt` text that describes the image");
      const src = attrValue(node, "src");
      if (src === undefined) error(where, "<Figure> needs a `src`");
      checkMedia(where, src, "figure");
      if (attrValue(node, "width") === undefined || attrValue(node, "height") === undefined) {
        warn(where, "<Figure> has no width/height, so the page will jump when the image loads");
      }
    }
    if (node.name === "Video") {
      const src = attrValue(node, "src");
      if (src === undefined) error(where, "<Video> needs a `src`");
      checkMedia(where, src, "video");
      checkMedia(where, attrValue(node, "poster"), "video poster");
    }
    if (node.name === "Term") {
      let text = "";
      walk(node, (n) => void (n.type === "text" && (text += n.value)));
      const def = attrValue(node, "def");
      if (def === undefined) warn(where, `<Term>${text.trim()}</Term> has no \`def\`, so it cannot be tapped and is left out of the glossary`);
      else if (typeof def === "string" && def.length > 220) warn(where, "term definition is long. One sentence, under about 30 words");
      else if (typeof def !== "string") error(where, "`def` must be a plain string in double quotes, so the glossary can read it");
      const key = text.trim().toLowerCase();
      if (terms.has(key)) warn(where, `"${text.trim()}" is marked as a <Term> more than once (first on line ${terms.get(key)})`);
      else terms.set(key, line);
    }
  });

  if (questions === 0) warn(rel, "the lesson asks no questions. Every lesson should make the learner predict or work something out");
  if (interactives === 0) warn(rel, "the lesson has no interactive of its own (no imported component)");

  // Per step
  for (const [i, step] of stepNodes.entries()) {
    const where = `${rel}:${step.position?.start.line ?? "?"} (step ${i + 1})`;
    const words = proseWords(step);
    if (words > 170) warn(where, `${words} words of prose. Keep a step under about 120; split it or move depth into <Reveal>`);
    let q = 0;
    walk(step, (n) => void (isJsx(n) && ["Quiz", "NumericAnswer", "Order", "Sort", "PredictPanel", "ClipQuiz"].includes(n.name) && q++));
    if (q > 1) warn(where, `${q} questions in one step. One question per step keeps the lesson bar honest`);
    if (step.children.filter((n) => !(n.type === "text" && !n.value.trim())).length === 0) error(where, "empty step");
  }
  const last = stepNodes[stepNodes.length - 1];
  let recap = false;
  if (last) walk(last, (n) => void (isJsx(n) && n.name === "Recap" && (recap = true)));
  if (!recap) warn(rel, "the last step has no <Recap>");

  // Prose house rules
  walk(lessonNode, (node, parents) => {
    if (node.type !== "text" || parents.some((p) => p.type === "code" || p.type === "inlineCode")) return;
    const where = `${rel}:${node.position?.start.line ?? "?"}`;
    if (node.value.includes("—")) warn(where, "em dash in prose. Use a comma, a colon or two sentences");
    if (/!(\s|$)/.test(node.value)) warn(where, "exclamation mark in prose");
  });

  // Companion widgets
  for (const name of readdirSync(dir).filter((n) => /\.tsx?$/.test(n))) {
    const widget = readFileSync(join(dir, name), "utf8");
    const at = relative(ROOT, join(dir, name));
    const usesHooks = /\buse[A-Z]\w*\(/.test(widget) || /\bon[A-Z]\w*=\{/.test(widget);
    if (usesHooks && !/^\s*["']use client["']/.test(widget)) error(at, 'uses hooks or event handlers but does not start with "use client"');
    for (const [n, text] of widget.split("\n").entries()) {
      const code = text.replace(/\/\/.*$/, "");
      if (/#[0-9a-fA-F]{3,8}\b/.test(code) && !/&#/.test(code)) warn(`${at}:${n + 1}`, "hardcoded colour. Use a token (tone props, var(--accent), text-ink-2 ...)");
      if (/\b(?:bg|text|border|fill|stroke|ring)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/.test(code)) {
        warn(`${at}:${n + 1}`, "stock Tailwind palette class. The stock palette is removed; use the tokens");
      }
      if (/\b(?:rgba?|hsla?)\(/.test(code)) warn(`${at}:${n + 1}`, "hardcoded colour function. Use a token");
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Report

const errors = findings.filter((f) => f.level === "error");
const warnings = findings.filter((f) => f.level === "warn");
for (const f of [...errors, ...warnings]) console.log(`${f.level === "error" ? "error" : "warn "}  ${f.where}\n       ${f.text}`);
const published = [...outlineIds].filter((id) => existsSync(join(CONTENT, id, "lesson.mdx"))).length;
console.log(
  `\n${checked} lesson file(s) checked${filter ? ` under "${filter}"` : ""}; ${published} of ${outlineIds.size} lessons in the outline are written. ` +
    `${errors.length} error(s), ${warnings.length} warning(s).`,
);
process.exit(errors.length || (strict && warnings.length) ? 1 : 0);
