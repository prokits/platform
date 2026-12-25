#!/usr/bin/env node
/**
 * End-to-end test of the code lab, in a real browser, against the running dev server.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-codelab.mjs [options]
 *
 * Options:
 *   --only=text      run only the tests whose name contains this
 *   --shots          save a screenshot at the end of every test into .shots/codelab-test/
 *   --headed         show the browser
 *   --base=URL       defaults to http://localhost:3210 (or $SHOT_BASE)
 *
 * Every test opens one lab from /dev/codelab/fixtures?lab=<name> in a fresh browser context, so Python
 * starts cold each time and nothing is remembered between tests. A test fails on a wrong result, on a
 * timeout, and on any error the page logs. Some tests look elsewhere: one runs the examples written in
 * docs/authoring/codelab.md, one drives /playground, and the tests of OrderAndRun, BatchRunner and DrawPrediction
 * open /dev/codelab/widget, which holds one widget, alone or as the first step of a lesson. What to show goes into the
 * tab's storage before the page loads (`carry`), not into the address: a whole program there is too long for the dev
 * server when it refreshes the page because somebody saved a file.
 *
 * The dev server is shared. While someone else's half-saved file does not build, it answers 500 on every
 * route. The runner waits for the server to be well before each test (up to three minutes), runs a test once
 * more if the server logged a build error while it ran (and says so), and exits with 2, not 1, when the server
 * stayed down: that means "could not be tested", which is different from "broken".
 */
import { chromium } from "playwright";
import { mkdirSync, readFileSync, statSync } from "node:fs";
// The lab's own text handling, tested here without a browser. These are TypeScript sources: hence ts-hooks.
import { fillBlanks, findBlanks, readFills } from "../src/lib/python/blanks.ts";
import { runLabels } from "../src/lib/python/ghosts.ts";
import { COURSE_TOOLBOX } from "../src/lib/python/course-toolbox.ts";
import { compareLessons, resolveToolbox, toolboxImports, usesToolbox } from "../src/lib/python/toolbox.ts";
import { BATCH_LIMIT, batchCopies, enclosingCircle, endOf, lengthText, runBehaviour, summarize, verdictOf } from "../src/lib/python/batch.ts";
import { findTryLine, withCall } from "../src/lib/python/call.ts";
import { describeCheck, evaluateCheck } from "../src/lib/python/checks.ts";
import { resolveScene, resolveWorlds, roverParams } from "../src/lib/python/scenes.ts";
import { Rover } from "../src/lib/sim/rover.ts";
import { SHARE_LIMIT, readShareLink, shareLink } from "../src/lib/python/share.ts";
import { readReplayLink, unpackReplay } from "../src/lib/python/replay.ts";
// Chapter 6's programs, as the development page /dev/deciding shows them.
import * as CH6 from "../src/app/dev/deciding/programs.ts";
// Lesson 7.5's two labs, whose programs the tiles in the authoring doc run.
import * as CH7 from "../src/app/dev/where-am-i/labs.ts";
// Chapter 8's labs and programs, as the development page /dev/finding-a-way shows them.
import * as CH8 from "../src/app/dev/finding-a-way/labs.ts";
import * as CH8P from "../src/app/dev/finding-a-way/programs.ts";
// Chapter 9's, as the development page /dev/arm-lab shows them.
import * as CH9 from "../src/app/dev/arm-lab/labs.ts";
import * as CH9P from "../src/app/dev/arm-lab/programs.ts";
// The lift of lessons 5.5 and 5.6, as the development page /dev/tuning shows it.
import * as LIFT from "../src/app/dev/tuning/lift.ts";
// Chapter 11's delivery, the project that runs in buildings and says why they failed.
import * as CH11 from "../src/app/dev/delivery/labs.ts";
import * as CH11P from "../src/app/dev/delivery/programs.ts";

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const value = (name, fallback) => {
  const hit = argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const BASE = value("base", process.env.SHOT_BASE ?? "http://localhost:3210");
const ONLY = value("only", "");
const SHOTS = flag("shots");
if (SHOTS) mkdirSync(".shots/codelab-test", { recursive: true });

const browser = await chromium.launch({ headless: !flag("headed") });
const measured = {};
/** The lab the running test has open, so a failing test can still be photographed and closed. */
let current = null;

class Failure extends Error {}
/** Text as it reads: the page keeps a number and its unit on one line with a space that does not break. */
const spaced = (text) => text.replace(/\u00a0/g, " ");
function check(condition, message) {
  if (!condition) throw new Failure(message);
}

/** Puts the JSON a fixture page is to show where the page looks for it (src/app/dev/codelab/spec.ts), before every load. */
const carry = (context, json) => context.addInitScript(([key, text]) => window.sessionStorage.setItem(key, text), ["setpoint:dev-spec", json]);

/** Open one fixture and return helpers for driving it. */
async function open(name, { width = 1180, height = 900, query = "", path = `/dev/codelab/fixtures?lab=${name}${query}`, context: contextOptions = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, ...contextOptions });
  const described = /&spec=([^&#]*)/.exec(path)?.[1];
  if (described && described !== "stored") {
    await carry(context, decodeURIComponent(described));
    path = path.replace(described, "stored");
  }
  const page = await context.newPage();
  const problems = [];
  /** Everything the page said, newest last, and how many times it loaded: for explaining a failure. */
  const log = [];
  const seen = { loads: 0 };
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console.error: ${message.text()}`);
    log.push(`${message.type()}: ${message.text().replace(/\s+/g, " ").slice(0, 200)}`);
    if (log.length > 40) log.shift();
  });
  page.on("load", () => (seen.loads += 1));
  const openedAt = Date.now();
  await page.goto(BASE + path, { waitUntil: "domcontentloaded" });
  const lab = page.locator("[data-codelab], [data-codelab-problem]").first();
  await lab.waitFor({ timeout: 60_000 });

  const until = (predicate, arg, timeout = 15_000, what = "condition") =>
    page.waitForFunction(predicate, arg, { timeout, polling: 50 }).catch(() => {
      throw new Failure(`timed out after ${timeout} ms waiting for ${what}`);
    });
  const attr = (key) => lab.getAttribute(`data-${key}`);
  const editor = () => lab.locator(".cm-content:visible").first();

  return (current = {
    page,
    lab,
    problems,
    /** The state of the page, in a line or two, for the report of a failed test. */
    describe: async () => {
      const state = await page
        .evaluate(() => {
          const root = document.querySelector("[data-codelab]");
          return {
            phase: root?.dataset.phase ?? "no lab on the page",
            status: document.querySelector("[data-lab-status]")?.textContent?.trim() ?? "",
            python: window.__python?.getStatus?.() ?? "?",
          };
        })
        .catch((error) => ({ phase: `page not readable: ${error.message}` }));
      const tail = log.filter((line) => !line.includes("React DevTools")).slice(-6);
      return `page loads: ${seen.loads}, lab phase: ${state.phase}, status line: "${state.status ?? ""}", Python: ${state.python ?? "?"}\n      page log: ${tail.join(" | ") || "(empty)"}`;
    },
    openedAt,
    attr,
    close: () => context.close(),
    run: () => lab.locator("[data-lab-run]").click(),
    stop: () => lab.locator("[data-lab-stop]").click(),
    skip: () => lab.getByRole("button", { name: "Skip to the result" }).click(),
    speed: (label) => lab.getByRole("radio", { name: label, exact: true }).click(),
    phase: (phase, timeout) => until((p) => document.querySelector("[data-codelab]")?.dataset.phase === p, phase, timeout, `phase "${phase}"`),
    status: (status, timeout) => until((s) => document.querySelector("[data-codelab]")?.dataset.status === s, status, timeout, `status "${status}"`),
    until,
    clock: async () => Number(await lab.locator("[data-lab-clock]").getAttribute("data-t")),
    statusText: () => lab.locator("[data-lab-status]").innerText().then(spaced),
    consoleText: () => lab.locator("[data-lab-console]").innerText().then(spaced),
    checks: () => lab.locator("[data-check]").evaluateAll((nodes) => nodes.map((node) => node.dataset.check)),
    /** The state of each variant chip: "pass", "fail" or "pending". */
    chips: () => lab.locator("[data-variant]").evaluateAll((nodes) => nodes.map((node) => node.dataset.variant)),
    chip: (label) => lab.locator("[data-variant]").filter({ hasText: label }).first(),
    notice: () => lab.locator("[data-lab-notice]").count().then((n) => (n ? lab.locator("[data-lab-notice]").innerText() : "")),
    results: () => page.evaluate(() => window.__labResults ?? []),
    passes: () => page.evaluate(() => (window.__labPasses ?? []).length),
    editorText: () => editor().evaluate((node) => [...node.querySelectorAll(".cm-line")].map((line) => line.textContent).join("\n")),
    /** Replace everything in the visible editor, the way a paste would. */
    setCode: async (code) => {
      await editor().click();
      await page.keyboard.press("ControlOrMeta+a");
      await editor().evaluate((node, text) => {
        const data = new DataTransfer();
        data.setData("text/plain", text);
        node.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      }, code);
    },
    /** Run, jump to the end, and return the result the lab reported. A run with nothing to play back is over at once. */
    runToEnd: async function () {
      const before = (await this.results()).length;
      await this.run();
      await until(
        (count) => {
          if ((window.__labResults ?? []).length > count) return true;
          const root = document.querySelector("[data-codelab]");
          const skip = root?.querySelector('button[aria-label="Skip to the result"]:not(:disabled)');
          if (root?.dataset.phase === "live" && skip) skip.click();
          return false;
        },
        before,
        50_000,
        "the run to end",
      );
      const results = await this.results();
      check(results.length === before + 1, `expected one new onResult call, got ${results.length - before}`);
      return results[results.length - 1];
    },
  });
}

/** The JavaScript between the braces of `name={...}` in a piece of MDX, or null. Backticks and quotes may hold braces of their own. */
function attribute(mdx, name) {
  const start = mdx.indexOf(`${name}={`);
  if (start < 0) return null;
  let depth = 0;
  let quote = null;
  for (let i = start + name.length + 1; i < mdx.length; i++) {
    const ch = mdx[i];
    if (quote) {
      if (ch === "\\") i += 1;
      else if (ch === quote) quote = null;
    } else if (ch === "`" || ch === '"' || ch === "'") quote = ch;
    else if (ch === "{") depth += 1;
    else if (ch === "}" && --depth === 0) return mdx.slice(start + name.length + 2, i);
  }
  return null;
}

/** Every `<CodeLab>` example in docs/authoring/codelab.md, with its props worked out the way MDX would. */
function docExamples() {
  const doc = readFileSync(new URL("../docs/authoring/codelab.md", import.meta.url), "utf8");
  const blocks = [...doc.matchAll(/```mdx\n([\s\S]*?)```/g)].map((match) => match[1]).filter((block) => block.includes("<CodeLab"));
  return blocks.map((mdx) => {
    const text = (name) => new RegExp(`\\b${name}="([^"]*)"`).exec(mdx)?.[1];
    const js = (name) => {
      const source = attribute(mdx, name);
      return source === null ? undefined : new Function(`return (${source})`)();
    };
    const props = { id: text("id"), kind: text("kind"), scene: text("scene") ?? js("scene"), checks: js("checks"), starter: js("starter"), solution: js("solution"), maxTime: js("maxTime") };
    for (const name of ["variants", "require", "hints", "blankChoices", "recorder", "noise", "ghosts", "saves", "toolbox", "log", "notes", "project", "realism", "consoleLines", "machine", "show"]) {
      const given = js(name);
      if (given !== undefined) props[name] = given;
    }
    for (const name of ["rover", "lesson"]) {
      const given = text(name) ?? js(name);
      if (given !== undefined) props[name] = given;
    }
    for (const name of ["measure", "beside"]) {
      const given = text(name);
      if (given !== undefined) props[name] = given;
    }
    return props;
  });
}

/** Describes a lab on the spot, for `open`, which takes it out of the address again. */
const spec = (props) => `&spec=${encodeURIComponent(JSON.stringify(props))}`;

/** A lab made on the spot from a program: run it to the end and hand back the lab, its result and its console. */
async function ran(name, program, props = {}) {
  const t = await open(name, { query: spec({ kind: "rover", scene: "open-floor", maxTime: 10, ...props, starter: program }) });
  const result = await t.runToEnd();
  return { t, result, text: await t.consoleText() };
}

/** Plain equality for the logic tests, with both sides in the message. */
function same(got, wanted, what) {
  // The page joins a number to its unit with a space that does not break ("3 s"). To a reader it is a space.
  const read = spaced(JSON.stringify(got) ?? "undefined");
  check(read === (JSON.stringify(wanted) ?? "undefined"), `${what}: got ${read}, wanted ${JSON.stringify(wanted)}`);
}

/**
 * The props of the first `<Tag ...>` in a piece of MDX, worked out the way MDX would, and the text between its tags.
 * A prop is `name="text"`, `name={JavaScript}` or a bare `name`.
 */
function tagProps(mdx, tag) {
  const at = mdx.indexOf(`<${tag}`);
  if (at < 0) return null;
  const props = {};
  let i = at + tag.length + 1;
  for (;;) {
    while (/\s/.test(mdx[i])) i += 1;
    if (mdx[i] === ">" || mdx.startsWith("/>", i)) break;
    const name = /^[A-Za-z]+/.exec(mdx.slice(i))?.[0];
    if (!name) throw new Failure(`cannot read the props of <${tag}> at: ${mdx.slice(i, i + 40)}`);
    i += name.length;
    if (mdx[i] !== "=") {
      props[name] = true;
      continue;
    }
    if (mdx[i + 1] === '"') {
      const end = mdx.indexOf('"', i + 2);
      props[name] = mdx.slice(i + 2, end);
      i = end + 1;
      continue;
    }
    const source = attribute(mdx.slice(i - name.length), name);
    if (source === null) throw new Failure(`cannot read ${name} of <${tag}>`);
    props[name] = new Function(`return (${source})`)();
    i += source.length + 3;
  }
  const children = mdx[i] === ">" ? mdx.slice(i + 1, mdx.indexOf(`</${tag}>`, i)).trim() : "";
  return { props, children };
}

/** Every ```mdx block of an authoring doc that holds `<Tag`. */
function docBlocks(file, tag) {
  const doc = readFileSync(new URL(`../docs/authoring/${file}`, import.meta.url), "utf8");
  return [...doc.matchAll(/```mdx\n([\s\S]*?)```/g)].map((match) => match[1]).filter((block) => block.includes(`<${tag}`));
}

/**
 * Open /dev/codelab/widget with what `specification` describes: `order`, `batch` or `draw`, with `lab` for a code
 * lab above it, `predict` for a <PredictPanel> round it, and `step: true` to make it the first step of a lesson.
 */
async function widget(specification, { width = 1180, height = 900, phone = false, context: contextOptions = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}), ...contextOptions });
  await carry(context, JSON.stringify(specification));
  const page = await context.newPage();
  const problems = [];
  const log = [];
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console.error: ${message.text()}`);
    log.push(`${message.type()}: ${message.text().replace(/\s+/g, " ").slice(0, 200)}`);
    if (log.length > 40) log.shift();
  });
  await page.goto(`${BASE}/dev/codelab/widget?spec=stored`, { waitUntil: "domcontentloaded" });
  const selector = specification.lessonLab ? "[data-codelab]" : specification.quiz ? ".quiz" : specification.order ? "[data-order-run], [data-codelab-problem]" : specification.batch ? "[data-batch], [data-batch-problem]" : "[data-stage], .not-prose";
  const root = page.locator(selector).first();
  await root.waitFor({ timeout: 60_000 });
  const until = (predicate, arg, timeout = 15_000, what = "condition") =>
    page.waitForFunction(predicate, arg, { timeout, polling: 50 }).catch(() => {
      throw new Failure(`timed out after ${timeout} ms waiting for ${what}`);
    });
  /** The lesson bar's main button: its words, and whether it can be pressed. */
  const bar = () =>
    page.evaluate(() => {
      const button = [...document.querySelectorAll("button")].find((b) => /^(Continue|Finish lesson)$/.test(b.textContent.trim()));
      return button ? { label: button.textContent.trim(), open: !button.disabled } : null;
    });
  return (current = {
    page,
    root,
    problems,
    until,
    bar,
    /** The gate reaches the lesson bar a render after the widget itself knows: wait for Continue to open. */
    barOpens: (what = "the lesson bar to open") =>
      until(() => [...document.querySelectorAll("button")].some((b) => /^(Continue|Finish lesson)$/.test(b.textContent.trim()) && !b.disabled), null, 3_000, what),
    close: () => context.close(),
    describe: async () => {
      const state = await page
        .evaluate(() => {
          const node = document.querySelector("[data-order-run], [data-batch]");
          return `phase: ${node?.dataset.phase ?? "no widget on the page"}, message: "${document.querySelector("[data-lab-status], [data-batch-message]")?.textContent?.trim() ?? ""}", Python: ${window.__python?.getStatus?.() ?? "?"}`;
        })
        .catch((error) => `page not readable: ${error.message}`);
      return `${state}\n      page log: ${log.filter((line) => !line.includes("React DevTools")).slice(-6).join(" | ") || "(empty)"}`;
    },
    /** How much wider than the screen the page is, px. */
    overflow: () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  });
}

/** One <OrderAndRun> on the widget page. An arrangement is the list of line numbers from the top, with -1 for the "left out" row. */
async function puzzle(order, { spec: extra = {}, ...options } = {}) {
  const t = await widget({ order, ...extra }, options);
  const root = t.page.locator("[data-order-run]").first();
  const read = async () => (await root.getAttribute("data-order")).split(",").map(Number);
  const press = async (position, name) => {
    const before = await root.getAttribute("data-order");
    const now = before.split(",").map(Number);
    const divider = now.indexOf(-1);
    await root.locator("[data-order-lines] [role=listitem]").nth(position - (divider >= 0 && divider < position ? 1 : 0)).getByRole("button", { name }).click();
    await t.until((was) => document.querySelector("[data-order-run]").dataset.order !== was, before, 3_000, "the line to move");
  };
  return Object.assign(t, {
    root,
    read,
    attr: (key) => root.getAttribute(`data-${key}`),
    statusText: () => root.locator("[data-lab-status]").innerText(),
    /** Move the lines with their Move up and Move down buttons until they read `target`. */
    arrange: async (target) => {
      for (let i = 0; i < target.length; i++) {
        const from = (await read()).indexOf(target[i]);
        // The "left out" row has no buttons of its own: the lines above it step down past it.
        if (target[i] === -1) for (let k = from; k > i; k--) await press(k - 1, "Move down");
        else for (let k = from; k > i; k--) await press(k, "Move up");
      }
      same(await read(), target, "the arrangement after moving the lines");
    },
    /** Run, jump to the end, and return the result the puzzle reported. */
    runToEnd: async () => {
      const before = await t.page.evaluate(() => (window.__labResults ?? []).length);
      await root.locator("[data-lab-run]").click();
      await t.until(
        (count) => {
          if ((window.__labResults ?? []).length > count) return true;
          const node = document.querySelector("[data-order-run]");
          const skip = node?.querySelector('button[aria-label="Skip to the result"]:not(:disabled)');
          if (node?.dataset.phase === "live" && skip) skip.click();
          return false;
        },
        before,
        50_000,
        "the run to end",
      );
      return t.page.evaluate(() => window.__labResults.at(-1));
    },
  });
}

/** One <BatchRunner> on the widget page. */
async function batch(props, { spec: extra = {}, ...options } = {}) {
  const t = await widget({ batch: props, ...extra }, options);
  const root = t.page.locator("[data-batch]").first();
  return Object.assign(t, {
    root,
    attr: (key) => root.getAttribute(`data-${key}`),
    message: () => root.locator("[data-batch-message]").innerText(),
    button: () => root.locator("[data-batch-run]"),
    /** Each lane's badge, with the distance under it when that is shown. */
    lanes: () =>
      root.locator("[data-batch-lane]").evaluateAll((lanes) =>
        lanes.map((lane) => ({ label: lane.dataset.label, verdict: lane.dataset.verdict, tone: lane.dataset.tone, distance: [...lane.querySelectorAll("[data-batch-distance] span")].map((part) => part.textContent.trim()).join(" ") })),
      ),
    /** Press Run, wait for the first frame, then go to the end with the slider, the way a learner who scrubs would. */
    runToEnd: async () => {
      const clicked = Date.now();
      await root.locator("[data-batch-run]").click();
      await t.until(() => ["playing", "done"].includes(document.querySelector("[data-batch]")?.dataset.phase) || document.querySelector("[data-batch-message]")?.className.includes("text-red"), null, 60_000, "the runs to be worked out");
      const waited = Date.now() - clicked;
      if ((await root.getAttribute("data-phase")) === "playing") {
        await root.getByRole("slider").focus();
        await t.page.keyboard.press("End");
        await t.until(() => document.querySelector("[data-batch]")?.dataset.phase === "done", null, 10_000, "the batch to be done");
      }
      return waited;
    },
  });
}

/** Lesson 1.5's three corridors, each with a pad 0.30 m short of its wall. */
const WALL_LANES = [
  { label: "Wall at 1.0 m", scene: { base: "wall-corridor-near", goals: [{ id: "stop", x: -0.9, y: 0, r: 0.05 }] } },
  { label: "Wall at 1.4 m", scene: { base: "wall-corridor", goals: [{ id: "stop", x: -0.5, y: 0, r: 0.05 }] } },
  { label: "Wall at 1.8 m", scene: { base: "wall-corridor-far", goals: [{ id: "stop", x: -0.1, y: 0, r: 0.05 }] } },
];
/** Lesson 1.4's first program, as lines to put in order. Pad B is 0.75 m from the start. */
const PAD_LINES = ["speed = 0.5", "seconds = 3", "robot.wheels(speed, speed)", "sleep(seconds)", "robot.stop()"];
const PAD_PUZZLE = { kind: "rover", scene: "pad-strip", lines: PAD_LINES, checks: [{ type: "stopped-in", goal: "B" }], text: "Put these in order so the rover stops on pad B." };
const SQUARE_PROGRAM = `def forward(metres):
    robot.wheels(0.5, 0.5)
    sleep(metres / 0.25)
    robot.stop()

def turn(degrees):
    rate = robot.MAX_SPEED / robot.WHEEL_BASE
    robot.wheels(-0.5, 0.5)
    sleep(degrees * 3.1416 / 180 / rate + 0.02)
    robot.stop()

for side in range(4):
    forward(1.0)
    turn(90)
`;

/** Lesson 3.4's program: forward() and turn() by counting ticks, with what they share written once above them. */
const TICK_PROGRAM = `import math
TICK = 2 * 3.1416 * robot.WHEEL_RADIUS / robot.TICKS_PER_REV   # metres per tick

# How far the wheels have turned since start.
def ticks_moved(start):
    left, right = robot.encoders()
    return (abs(left - start[0]) + abs(right - start[1])) / 2

def forward(metres):
    start = robot.encoders()
    robot.wheels(0.5, 0.5)
    while ticks_moved(start) < metres / TICK:
        sleep(0.01)
    robot.stop()
    sleep(0.1)

COAST = 4

def turn(degrees):
    arc = robot.WHEEL_BASE / 2 * math.radians(abs(degrees))
    start = robot.encoders()
    if degrees > 0:
        robot.wheels(-0.5, 0.5)
    else:
        robot.wheels(0.5, -0.5)
    while ticks_moved(start) < arc / TICK - COAST:
        sleep(0.01)
    robot.stop()
    sleep(0.1)

forward(0.2)
`;
/** What the toolbox should hold of forward() from that program: the function, its helper and the constant, nothing else. */
const TICK_FORWARD = `TICK = 2 * 3.1416 * robot.WHEEL_RADIUS / robot.TICKS_PER_REV   # metres per tick

# How far the wheels have turned since start.
def ticks_moved(start):
    left, right = robot.encoders()
    return (abs(left - start[0]) + abs(right - start[1])) / 2

def forward(metres):
    start = robot.encoders()
    robot.wheels(0.5, 0.5)
    while ticks_moved(start) < metres / TICK:
        sleep(0.01)
    robot.stop()
    sleep(0.1)
`;
/** A forward() that says it is the learner's own. */
const MY_FORWARD = `def forward(metres):
    print("my forward", metres)
    robot.wheels(0.5, 0.5)
    sleep(metres / 0.25)
    robot.stop()
`;
/** A browser whose toolbox already holds these: { forward: { "3.2": "def forward..." } }. */
const withToolbox = (functions) => ({
  storageState: {
    cookies: [],
    origins: [
      {
        origin: new URL(BASE).origin,
        localStorage: [{ name: "setpoint:toolbox", value: JSON.stringify(Object.fromEntries(Object.entries(functions).map(([name, versions]) => [name, Object.fromEntries(Object.entries(versions).map(([lesson, source]) => [lesson, { source, lab: "seeded" }]))]))) }],
      },
    ],
  },
});
/** Put another lab on the page a test already has open, keeping what the browser has stored. */
async function reopen(t, props) {
  await carry(t.page.context(), JSON.stringify(props));
  await t.page.goto(`${BASE}/dev/codelab/fixtures?lab=tool&spec=stored`, { waitUntil: "domcontentloaded" });
  await t.lab.waitFor({ timeout: 60_000 });
}
/** The toolbox drawer of the lab on the page: open it and say what it lists. */
async function drawer(t) {
  await t.lab.locator("[data-lab-file=toolbox]").click();
  return t.lab.locator("[data-toolbox-function]").evaluateAll((nodes) => nodes.map((node) => `${node.dataset.toolboxFunction} ${node.dataset.own === "true" ? "own" : "course"} ${node.dataset.lesson}: ${node.querySelector("[data-toolbox-origin]").textContent.trim()}`));
}
const stored = (t) => t.page.evaluate(() => JSON.parse(window.localStorage.getItem("setpoint:toolbox") ?? "null"));

/** What a check is told about a run in which the rover's centre went through these points, a hundred a second. */
function drawnFacts(points, { heading = 0, shape } = {}) {
  const t = points.map((_, i) => i * 0.01);
  const last = points[points.length - 1];
  const series = { x: points.map((p) => p[0]), y: points.map((p) => p[1]), heading: points.map(() => heading) };
  return {
    kind: "rover",
    programTime: t[t.length - 1],
    status: "ok",
    maxTime: 60,
    console: [],
    trace: (signal) => (series[signal] ? { t, v: series[signal] } : null),
    rover: { pose: { x: last[0], y: last[1], theta: heading }, commandedStop: true, distance: 0, hits: [], reached: [], goals: [{ id: "A", x: 0.5, y: 0, r: 0.05, label: "A" }] },
    shape,
  };
}
/** Points along straight lines through these corners, 2 mm apart. */
function along(corners) {
  const out = [corners[0]];
  for (let i = 1; i < corners.length; i++) {
    const [ax, ay] = corners[i - 1];
    const [bx, by] = corners[i];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.002));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  return out;
}
/** An arc of a circle, from the angle `from` round by `sweep` radians, a point every 2 mm. */
function arc(cx, cy, r, from, sweep) {
  const n = Math.ceil((Math.abs(sweep) * r) / 0.002);
  return Array.from({ length: n + 1 }, (_, k) => [cx + r * Math.cos(from + (sweep * k) / n), cy + r * Math.sin(from + (sweep * k) / n)]);
}
/** Lesson 3.1's outline: a 0.5 m circle round the post, a corner every 10°. */
const POST_CIRCLE = Array.from({ length: 36 }, (_, k) => [Number((0.5 * Math.cos((k * Math.PI) / 18)).toFixed(4)), Number((0.5 * Math.sin((k * Math.PI) / 18)).toFixed(4))]);
const UNIT_SQUARE = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

const WALLS = [
  { label: "Wall at 1.0 m", scene: "wall-corridor-near" },
  { label: "Wall at 1.4 m", scene: "wall-corridor" },
  { label: "Wall at 1.8 m", scene: "wall-corridor-far" },
];

/** A program that is known to be right: playback advances, every check passes, onPass fires once. */
function passes(name, { minTime = 0.3 } = {}) {
  return async () => {
    const t = await open(name);
    await t.run();
    await t.phase("live", 30_000);
    await t.until(() => Number(document.querySelector("[data-lab-clock]")?.dataset.t) > 0.15, null, 5_000, "playback to start moving");
    const a = await t.clock();
    await t.page.waitForTimeout(350);
    const b = await t.clock();
    check(b > a + 0.15, `playback did not advance in real time (${a} s then ${b} s)`);
    await t.skip();
    await t.phase("ended");
    const [result] = await t.results();
    const states = await t.checks();
    check(result, "onResult was not called");
    check(result.status === "ok", `status was ${result.status}: ${result.error?.title ?? ""} ${result.error?.message ?? ""}`);
    check(states.length > 0 && states.every((s) => s === "pass"), `checks: ${states.join(", ")} / ${result.checks.map((c) => `${c.label}: ${c.message}`).join(" | ")}`);
    check(result.passed === true, "result.passed was false");
    check(result.time >= minTime, `the program only ran for ${result.time} s`);
    check((await t.passes()) === 1, "onPass was not called exactly once");
    check((await t.attr("passed")) === "true", "data-passed was not set");
    check((await t.lab.locator("[data-lab-checks]").getAttribute("data-passed")) === "true", "the checks panel does not show success");
    measured[`compute ${name}`] = `${result.time.toFixed(1)} s simulated`;
    return t;
  };
}

const tests = {
  "rover: stop before the wall (P controller) plays to the end and passes": async () => {
    const t = await open("wall-stop");
    const clicked = Date.now();
    await t.run();
    await t.phase("live", 30_000);
    measured["first run: click to running (Python cold)"] = `${Date.now() - clicked} ms`;
    measured["Python cold start (worker created to ready)"] = `${await t.page.evaluate(() => window.__python?.coldStartMs)} ms`;
    const mid = await t.checks();
    check(mid.every((s) => s === "pending"), `checks were decided before the run was over: ${mid.join(", ")}`);
    await t.speed("4×");
    // No skipping here: playback has to reach the end by itself.
    await t.phase("ended", 12_000);
    const [result] = await t.results();
    check(result.passed && result.status === "ok", `expected a pass, got ${JSON.stringify(result.checks)}`);
    check(/Stopped 0\.30\d? m from the wall/.test(await t.consoleText()), `console: ${await t.consoleText()}`);
    check(/Passed in/.test(await t.statusText()), `status: ${await t.statusText()}`);
    check((await t.passes()) === 1, "onPass was not called exactly once");
    // The plot() series is there, in its own tab.
    await t.lab.getByRole("tab", { name: /Plot/ }).click();
    await t.lab.getByText("error", { exact: true }).first().waitFor({ timeout: 3_000 });
    // Replay: pressing play at the end starts again from zero.
    await t.lab.getByRole("button", { name: "Replay" }).click();
    await t.until(() => {
      const now = Number(document.querySelector("[data-lab-clock]")?.dataset.t);
      return now > 0.1 && now < 3;
    }, null, 4_000, "the replay to start from the beginning");
    check((await t.results()).length === 1, "replaying must not report a second result");
    // A warm run: Python is loaded, so this is the wait a learner feels on every run after the first.
    const again = Date.now();
    await t.run();
    await t.until(() => Number(document.querySelector("[data-lab-clock]")?.dataset.t) > 0.02 && document.querySelector("[data-codelab]")?.dataset.phase === "live", null, 5_000, "the second run to start");
    measured["warm run: click to first movement"] = `${Date.now() - again} ms`;
    measured["warm run: Python compute for 6 s of simulation"] = `${await t.attr("compute-ms")} ms`;
    return t;
  },
  "rover: drive a square passes": passes("drive-square", { minTime: 10 }),
  "rover: follow a line passes": passes("follow-line", { minTime: 20 }),
  "rover: inline custom scene passes": passes("custom"),
  "arm: waypoint sequence passes": passes("arm-waypoints", { minTime: 1 }),
  "arm: pick and place passes (with an expr check)": passes("arm-place", { minTime: 1 }),
  "motor: PID against a load passes": passes("motor-pid", { minTime: 3 }),
  "motor: position step passes": passes("motor-step", { minTime: 2 }),
  "motor: speed step passes": passes("speed", { minTime: 2 }),

  "checks: a wrong program fails with specific messages, and nothing moves on the page": async () => {
    const t = await open("collide");
    const before = await t.lab.boundingBox();
    const result = await t.runToEnd();
    check(result.passed === false && result.status === "ok", `expected a clean fail, got ${result.status}`);
    const states = await t.checks();
    check(states.join() === "fail,fail", `checks: ${states.join()}`);
    const text = await t.lab.locator("[data-lab-checks]").innerText();
    check(/0 of 2 passed/.test(text) && /hit something at/.test(text), `checks panel: ${text}`);
    check((await t.passes()) === 0, "onPass fired for a failing run");
    check((await t.attr("failed-runs")) === "1", "the failed run was not counted");
    const after = await t.lab.boundingBox();
    check(Math.abs(after.height - before.height) < 1 && Math.abs(after.y - before.y) < 1, `the lab changed size: ${before.height} to ${after.height}`);
    return t;
  },

  "errors: a syntax error is explained and its line is marked": async () => {
    const t = await open("syntax-error");
    const before = await t.lab.boundingBox();
    await t.run();
    await t.status("error", 30_000);
    const [result] = await t.results();
    check(result.error?.type === "SyntaxError" && result.error.line === 2, `error: ${JSON.stringify(result.error)}`);
    check((await t.statusText()).includes("SyntaxError on line 2"), `status: ${await t.statusText()}`);
    check((await t.consoleText()).includes("The ( on line 2 is never closed. Add the matching )."), `console: ${await t.consoleText()}`);
    const marked = await t.lab.locator(".cm-lab-error-line").innerText();
    check(marked.includes('print("hello"'), `marked line: ${marked}`);
    check(result.passed === false && result.checks.length === 0, "a run with an error must not pass");
    const after = await t.lab.boundingBox();
    check(Math.abs(after.height - before.height) < 1, `the lab changed size: ${before.height} to ${after.height}`);
    // Typing clears the mark: it described the old text.
    await t.lab.locator(".cm-content").click();
    await t.page.keyboard.type("#");
    check((await t.lab.locator(".cm-lab-error-line").count()) === 0, "the error mark stayed after an edit");
    return t;
  },

  "errors: a runtime error shows the learner's own lines and a plain message": async () => {
    const t = await open("runtime-error");
    const result = await t.runToEnd();
    check(result.status === "error" && result.error?.type === "NameError", `result: ${JSON.stringify(result.error)}`);
    check(result.error.line === 2, `line: ${result.error.line}`);
    check(result.error.message === "Python does not know the name 'distnce'. Did you mean 'distance'?", `message: ${result.error.message}`);
    check(result.error.trace?.map((frame) => frame.line).join() === "7,2", `trace: ${JSON.stringify(result.error.trace)}`);
    check(result.time > 0.9 && result.time < 1.1, `the error should come after 1 s of driving, got ${result.time}`);
    check((await t.statusText()).includes("NameError on line 2"), `status: ${await t.statusText()}`);
    check((await t.lab.locator(".cm-lab-error-line").innerText()).includes("distnce"), "line 2 is not marked");
    check(!/pyodide|_run|site-packages/.test(await t.consoleText()), "the console shows runtime internals");
    return t;
  },

  "limits: a loop that never sleeps is caught, explained, and Python comes back": async () => {
    // A `while` loop is stopped from inside: the program ends with an error on the loop's line, and Python lives on.
    let t = await open("infinite-loop");
    await t.run();
    await t.phase("live", 30_000);
    let started = Date.now();
    await t.status("error", 12_000);
    measured["a while loop without sleep() ended after"] = `${Date.now() - started} ms`;
    let [result] = await t.results();
    check(result.error?.type === "Stuck" && result.error.line === 3, `error: ${JSON.stringify(result.error)}`);
    check((await t.consoleText()).includes("Your program was still running after 4 s, going round the loop on line 3."), `console: ${await t.consoleText()}`);
    check((await t.clock()) > 0.4, "the half second before the loop was lost");
    await t.setCode('print("alive")\n');
    let again = Date.now();
    await t.run();
    await t.until(() => document.querySelector("[data-lab-console]")?.textContent.includes("alive"), null, 10_000, "the next run to print");
    measured["after a stuck loop: next run printed in"] = `${Date.now() - again} ms`;
    await t.close();

    // Any other endless piece of Python is ended from outside, with the worker it ran in, and a spare one takes the next run.
    t = await open("endless-for", { query: spec({ kind: "rover", scene: "open-floor", maxTime: 10, starter: "from itertools import count\nrobot.wheels(0.3, 0.3)\nsleep(0.5)\nfor i in count():\n    pass\n" }) });
    await t.run();
    await t.phase("live", 30_000);
    started = Date.now();
    await t.status("killed", 14_000);
    measured["watchdog: spinning program ended after"] = `${Date.now() - started} ms`;
    [result] = await t.results();
    check(result.error?.type === "Watchdog", `error: ${JSON.stringify(result.error)}`);
    check((await t.consoleText()).includes("without calling sleep()"), `console: ${await t.consoleText()}`);
    check((await t.clock()) > 0.4, "the half second before the loop was lost");
    await t.setCode('print("alive")\n');
    again = Date.now();
    await t.run();
    await t.until(() => document.querySelector("[data-lab-console]")?.textContent.includes("alive"), null, 10_000, "the next run to print");
    measured["after a kill: next run printed in"] = `${Date.now() - again} ms`;
    return t;
  },

  "limits: a busy loop that calls the robot is stopped at once with its line": async () => {
    const t = await open("busy-loop");
    await t.run();
    await t.status("error", 30_000);
    const [result] = await t.results();
    check(result.error?.type === "NoSleep", `error: ${JSON.stringify(result.error)}`);
    check(result.error.line === 2 || result.error.line === 3, `line: ${result.error.line}`);
    check(/sleep\(/.test(result.error.message), `message: ${result.error.message}`);
    return t;
  },

  "limits: the simulated-time cap ends the run with a clear message": async () => {
    const t = await open("time-cap");
    const result = await t.runToEnd();
    check(result.status === "time-limit", `status: ${result.status}`);
    check(Math.abs(result.time - 3) < 0.02, `time: ${result.time}`);
    check((await t.consoleText()).includes("The run reached its 3 s time limit and was stopped."), `console: ${await t.consoleText()}`);
    check((await t.statusText()).includes("Stopped at the 3 s time limit"), `status: ${await t.statusText()}`);
    return t;
  },

  "stop: mid-run it stops where it is, and the next run starts clean": async () => {
    const t = await open("long-run");
    await t.run();
    await t.phase("live", 30_000);
    await t.until(() => Number(document.querySelector("[data-lab-clock]")?.dataset.t) > 1.2, null, 6_000, "1.2 s of playback");
    await t.stop();
    await t.status("stopped", 2_000);
    const at = await t.clock();
    check(at > 1.2 && at < 2.5, `stopped at ${at} s`);
    await t.page.waitForTimeout(300);
    check((await t.clock()) === at, "the clock kept moving after Stop");
    const [result] = await t.results();
    check(result.status === "stopped" && result.passed === false && result.checks.length === 0, `result: ${JSON.stringify(result)}`);
    const text = await t.consoleText();
    check(text.includes("second 1") && !text.includes("second 3") && text.includes("Stopped at"), `console: ${text}`);
    check(await t.lab.locator("[data-lab-stop]").isDisabled(), "Stop is still enabled");
    check((await t.attr("failed-runs")) === "0", "a run stopped by hand counted as a failed run");
    const second = await t.runToEnd();
    check(second.status === "ok" && second.passed, `second run: ${second.status}`);
    return t;
  },

  "stop: a spinning program stops at once and a spare worker takes the next run": async () => {
    const t = await open("infinite-loop");
    await t.run();
    await t.phase("live", 30_000);
    await t.page.waitForTimeout(900);
    const pressed = Date.now();
    await t.stop();
    await t.status("stopped", 1_500);
    measured["stop: spinning program stopped in"] = `${Date.now() - pressed} ms`;
    await t.setCode('print("alive")\n');
    const again = Date.now();
    await t.run();
    await t.until(() => document.querySelector("[data-lab-console]")?.textContent.includes("alive"), null, 10_000, "the next run to print");
    measured["after Stop: next run printed in"] = `${Date.now() - again} ms`;
    return t;
  },

  "hardware: the same program drives the mock robot in real time": async () => {
    const t = await open("hardware");
    await t.lab.getByRole("radio", { name: "Robot" }).click();
    check((await t.attr("target")) === "hardware", "the Robot switch did not take");
    const started = Date.now();
    await t.run();
    await t.status("ok", 30_000);
    const took = Date.now() - started;
    const [result] = await t.results();
    check(result.target === "hardware" && result.passed === false, `result: ${JSON.stringify(result)}`);
    check(result.time > 0.95 && result.time < 1.6, `sleep(1) on hardware took ${result.time} s`);
    check(took > 1000, `the run finished in ${took} ms: sleep() did not really wait`);
    const text = await t.consoleText();
    check(/encoders \(\d+, \d+\)/.test(text), `console: ${text}`);
    check(text.includes("pose: A real robot does not know where it is. robot.pose() only works in the simulator."), `console: ${text}`);
    const log = await t.page.evaluate(() => window.__mockRobot.log.map((entry) => `${entry.op}(${entry.args.join(",")})`));
    check(log.includes("led(0,1,0)") && log.includes("wheels(0.5,0.5)") && log[log.length - 1] === "wheels(0,0)", `robot log: ${log.join(" ")}`);
    measured["hardware: sleep(1) took"] = `${result.time.toFixed(2)} s`;
    return t;
  },

  "hardware: a program that spins is ended and the robot is stopped": async () => {
    const t = await open("hardware-spin");
    await t.lab.getByRole("radio", { name: "Robot" }).click();
    await t.run();
    await t.status("killed", 30_000);
    const log = await t.page.evaluate(() => window.__mockRobot.log.map((entry) => `${entry.op}(${entry.args.join(",")})`));
    check(log[0] === "wheels(0.5,0.5)" && log[log.length - 1] === "wheels(0,0)", `robot log: ${log.join(" ")}`);
    return t;
  },

  "editor: code is saved, survives a reload, and can be restored": async () => {
    const t = await open("edit");
    await t.until(() => document.querySelector(".cm-content"), null, 10_000, "the editor");
    await t.setCode('print("mine")\n');
    await t.lab.locator(".cm-content").press("ControlOrMeta+Enter");
    await t.until(() => document.querySelector("[data-lab-console]")?.textContent.includes("mine"), null, 30_000, "Cmd/Ctrl+Enter to run the code");
    await t.page.waitForTimeout(600);
    await t.page.reload({ waitUntil: "domcontentloaded" });
    await t.until(() => document.querySelector(".cm-content")?.textContent.includes('print("mine")'), null, 15_000, "the saved code after a reload");
    await t.lab.getByRole("button", { name: "Restore starter code" }).click();
    await t.page.getByRole("dialog").getByRole("button", { name: "Restore starter code" }).click();
    await t.until(() => document.querySelector(".cm-content")?.textContent.includes('print("starter")'), null, 3_000, "the starter code to come back");
    await t.page.waitForTimeout(600);
    const saved = await t.page.evaluate(() => JSON.parse(localStorage.getItem("setpoint:codelab:fixture-edit") ?? "{}"));
    check(saved.code === undefined, `restoring should drop the saved code, found ${JSON.stringify(saved)}`);
    // Restoring is an edit like any other: undo brings the learner's code back.
    await t.lab.locator(".cm-content").press("ControlOrMeta+z");
    check((await t.editorText()).includes('print("mine")'), "undo did not bring the code back after a restore");
    return t;
  },

  "editor: completion and hover docs for the setpoint API": async () => {
    const t = await open("edit");
    await t.until(() => document.querySelector(".cm-content"), null, 10_000, "the editor");
    await t.setCode("robot.range()\n");
    await t.page.keyboard.press("ControlOrMeta+End");
    await t.page.keyboard.type("robot.");
    const list = t.page.locator(".cm-tooltip-autocomplete");
    await list.waitFor({ timeout: 4_000 });
    const options = await list.innerText();
    for (const name of ["wheels", "drive", "range", "encoders", "pose", "MAX_SPEED"]) check(options.includes(name), `completion is missing robot.${name}`);
    await t.page.keyboard.type("wh");
    // CodeMirror ignores Enter for the first 75 ms after a list appears, so that a list popping up under your
    // fingers is not accepted by accident. A script is fast enough to trip that; a person is not.
    await t.page.waitForTimeout(200);
    await t.page.keyboard.press("Enter");
    check((await t.editorText()).includes("robot.wheels(left, right)"), `after accepting: ${await t.editorText()}`);
    await t.page.keyboard.press("Escape");
    await t.lab.locator(".cm-line").first().locator("span", { hasText: "range" }).hover();
    const card = t.page.locator(".cm-tooltip-hover .cm-lab-doc");
    await card.waitFor({ timeout: 4_000 });
    check((await card.innerText()).includes("Distance to whatever is straight ahead"), `hover card: ${await card.innerText()}`);
    return t;
  },

  "solution: unlocks after three runs that do not pass, and running it passes": async () => {
    const t = await open("failing");
    const button = t.lab.locator("[data-lab-solution]");
    for (let i = 1; i <= 3; i++) {
      check((await button.getAttribute("data-lab-solution")) === "locked", `the solution was unlocked after ${i - 1} failed runs`);
      const result = await t.runToEnd();
      check(result.passed === false && result.failedRuns === i, `run ${i}: ${JSON.stringify(result)}`);
    }
    check((await button.getAttribute("data-lab-solution")) === "unlocked", "the solution did not unlock after three failed runs");
    await button.click();
    check((await t.lab.getByRole("tab", { name: "solution.py" }).getAttribute("aria-selected")) === "true", "the solution tab is not showing");
    const result = await t.runToEnd();
    check(result.passed === true && result.usedSolution === true, `solution run: ${JSON.stringify(result)}`);
    await t.page.waitForTimeout(100);
    await t.page.reload({ waitUntil: "domcontentloaded" });
    await t.until(() => document.querySelector("[data-lab-solution]")?.dataset.labSolution === "unlocked", null, 10_000, "the solution to stay unlocked after a reload");
    return t;
  },

  "logic: blanks are found, filled and read back": async () => {
    const code = 'speed = 0.5\nseconds = ___      # how long ___\nname = "___"\n__init__ = a___b\nrobot.wheels(____, ___)\n';
    same(findBlanks(code).map((b) => [b.index, b.line, b.column, code.slice(b.from, b.to)]), [[0, 2, 11, "___"], [1, 5, 14, "____"], [2, 5, 20, "___"]], "blanks");
    const filled = fillBlanks(code, ["3", "", " 0.5 "]).split("\n");
    same(filled[1], "seconds = 3      # how long ___", "a filled blank");
    same(filled[4], "robot.wheels(____, 0.5)", "an empty fill leaves its blank");
    same(readFills(code, fillBlanks(code, ["3", "", "0.5"])), ["3", "", "0.5"], "fills read back");
    same(readFills(code, code.replace("speed", "pace")), null, "a rewritten program is not the starter filled in");
    same(readFills("print(1)\n", "print(1)\n"), [], "a starter without blanks");
  },

  "logic: a variant's call replaces the lines after the Try it comment": async () => {
    const program = "def go(s):\n    sleep(s)\n\n# Try it (each check run replaces the lines below with its own test):\ngo(1)\ngo(5)\n";
    same(findTryLine(program), 4, "the comment's line");
    same(withCall(program, "go(2)"), "def go(s):\n    sleep(s)\n\n# Try it (each check run replaces the lines below with its own test):\ngo(2)\n", "with the comment");
    same(withCall("def go(s):\n    sleep(s)\ngo(1)\n\n", " go(2) "), "def go(s):\n    sleep(s)\ngo(1)\ngo(2)\n", "without the comment the call is added");
    same(withCall(program, undefined), program, "no call, no change");
  },

  "logic: a share link carries the lab and its code, and nothing else reads as one": async () => {
    const code = 'print("héllo ✓")\nseconds = 3\n';
    const link = shareLink("https://example.test/learn/a/b?step=3#old", "first-program-b", code);
    check(link.startsWith("https://example.test/learn/a/b?step=3#lab=first-program-b&code="), `link: ${link}`);
    same(readShareLink(new URL(link).hash), { lab: "first-program-b", code }, "round trip");
    same(readShareLink("#step-3"), null, "another fragment");
    same(readShareLink("#lab=x&code=%%%"), null, "a code that is not one");
    same(shareLink("https://example.test/", "x", "a".repeat(SHARE_LIMIT + 1)), null, "a program too long for a link");
  },

  "logic: variants become worlds, and an author's mistakes are named": async () => {
    const base = resolveScene("rover", "wall-corridor");
    const worlds = resolveWorlds("rover", base, [{ label: "Near", scene: "wall-corridor-near" }, { label: "Loaded", payload: true, seed: 3, noise: { range: 0.02 } }, { call: "go(2)" }], { wheelSlip: 0.1 });
    same(worlds.map((world) => world.label), ["Near", "Loaded", "go(2)"], "labels");
    check(worlds[0].scene.world.obstacles[0].x < base.world.obstacles[0].x, "the near wall is not nearer");
    check(worlds[1].scene.payload === true && worlds[1].seed === 3 && worlds[1].scene.world === base.world, "payload, seed and the lab's own world");
    same(worlds[1].noise, { wheelSlip: 0.1, range: 0.02 }, "noise is the lab's with the variant's on top");
    same(worlds[2].call, "go(2)", "call");
    same(resolveWorlds("rover", base, undefined).map((world) => world.label), [""], "a lab without variants is one unnamed world");
    const refused = (kind, scene, variants, said) => {
      let message = "";
      try {
        resolveWorlds(kind, scene, variants);
      } catch (error) {
        message = error.message;
      }
      check(message.includes(said), `expected a message with "${said}", got "${message}"`);
    };
    refused("rover", base, [{ scene: "wall-corridor" }], "needs a label");
    refused("rover", base, [{ label: "A" }, { label: "A" }], 'both called "A"');
    refused("rover", base, [{ label: "A", scene: "position-step" }], "is a motor scene");
    refused("motor", resolveScene("motor", "position-step"), [{ label: "Heavy", payload: true }], "Only rover labs have those");
  },

  "variants: one run covers every case, chips show each result, and choosing one replays it": async () => {
    const t = await open("walls-timed");
    same(await t.chips(), ["pending", "pending", "pending"], "chips before a run");
    const before = await t.lab.boundingBox();
    // Before a run a chip shows its world.
    await t.chip("Wall at 1.8 m").click();
    check((await t.chip("Wall at 1.8 m").getAttribute("aria-pressed")) === "true", "choosing a chip before a run did not take");
    await t.chip("Wall at 1.0 m").click();
    await t.run();
    await t.phase("live", 30_000);
    check((await t.chips()).every((chip) => chip === "pending"), "chips were decided before the run had been watched");
    await t.skip();
    await t.phase("ended");
    const [result] = await t.results();
    same(await t.chips(), ["fail", "pass", "fail"], "chips");
    same(result.variants?.map((one) => [one.label, one.passed, one.status]), [["Wall at 1.0 m", false, "ok"], ["Wall at 1.4 m", true, "ok"], ["Wall at 1.8 m", false, "ok"]], "result.variants");
    check(result.passed === false && result.checks.some((one) => !one.pass), "the result should be that of the first case that did not pass");
    check((await t.statusText()).includes("1 of 3 cases passed."), `status: ${await t.statusText()}`);
    check((await t.attr("failed-runs")) === "1" && (await t.passes()) === 0, "one run, one failed run, no pass");
    const panel = t.lab.locator("[data-lab-checks]");
    same(await panel.locator("[data-lab-case]").innerText(), "Wall at 1.0 m", "the case the checks describe");
    same(await t.checks(), ["fail", "fail"], "checks of the first case");
    check((await t.chip("Wall at 1.0 m").getAttribute("title"))?.includes("should be at least 0.25"), "a failed chip does not say why");
    // Choosing a chip replays that case from the start.
    await t.chip("Wall at 1.4 m").click();
    await t.until(() => {
      const now = Number(document.querySelector("[data-lab-clock]")?.dataset.t);
      return now > 0.05 && now < 3;
    }, null, 4_000, "the chosen case to replay from the start");
    same(await panel.locator("[data-lab-case]").innerText(), "Wall at 1.4 m", "the case the checks describe");
    same(await t.checks(), ["pass", "pass"], "checks of the chosen case");
    check((await t.results()).length === 1 && (await t.attr("phase")) === "ended", "replaying a case must not be a new run");
    const after = await t.lab.boundingBox();
    check(Math.abs(after.height - before.height) < 1 && Math.abs(after.y - before.y) < 1, `the lab changed size: ${before.height} to ${after.height}`);
    measured["variants: Python compute for three cases of 4.4 s"] = `${await t.attr("compute-ms")} ms`;
    return t;
  },

  "variants: a program that reads the sensor passes everywhere, and require lowers the bar": async () => {
    let t = await open("walls");
    const result = await t.runToEnd();
    same(await t.chips(), ["pass", "pass", "pass"], "chips");
    check(result.passed && result.variants.every((one) => one.passed) && (await t.passes()) === 1, `result: ${JSON.stringify(result.variants)}`);
    check((await t.statusText()).includes("Passed in all 3 cases"), `status: ${await t.statusText()}`);
    check((await t.lab.locator("[data-lab-checks]").innerText()).includes("Passed in all 3 cases"), "the checks panel does not say so");
    check(result.variants[0].time < result.variants[1].time && result.variants[1].time < result.variants[2].time, "a farther wall should take longer to reach");
    await t.close();

    // The timed program suits one wall only. Asked for one case out of three, that is a pass.
    const timed = { kind: "rover", scene: "wall-corridor", variants: WALLS, maxTime: 15, checks: [{ type: "trace", signal: "range", stat: "final", min: 0.25, max: 0.35, label: "Stop near the wall" }], starter: "robot.wheels(0.5, 0.5)\nsleep(4.4)\nrobot.stop()\n" };
    t = await open("require", { query: spec({ ...timed, require: 1 }) });
    const lenient = await t.runToEnd();
    check(lenient.passed === true && lenient.variants.filter((one) => one.passed).length === 1, `result: ${JSON.stringify(lenient.variants)}`);
    check(lenient.checks.every((one) => one.pass), "a passing result should carry the checks of a case that passed");
    check((await t.statusText()).includes("Passed in 1 of 3 cases"), `status: ${await t.statusText()}`);
    await t.close();

    t = await open("require-bad", { query: spec({ ...timed, require: 4 }) });
    check((await t.lab.innerText()).includes("require is 4, but this lab has 3 variants"), `text: ${await t.lab.innerText()}`);
    return t;
  },

  "api: robot.heading() reads 0 when the program starts, whichever way the rover faces": async () => {
    const program = "import math\nprint('start', round(robot.heading(), 3), round(robot.pose()[2], 3))\nrobot.wheels(-0.5, 0.5)\nsleep(0.5)\nrobot.stop()\nsleep(0.3)\nprint('turned', round(robot.heading() - (robot.pose()[2] - 1.2), 3), robot.heading() > 0.5)\n";
    const { t, result, text } = await ran("heading", program, { scene: { base: "open-floor", start: { x: 0, y: 0, theta: 1.2 } } });
    // The gyro counts from the start; the pose stays in the room's coordinates, and the two move together.
    check(result.status === "ok" && text.includes("start 0.0 1.2") && text.includes("turned 0.0 True"), `the console: ${text}`);
    return t;
  },

  "variants: a case's seed seeds Python's random, the same on every run": async () => {
    const program = "import random\nprint('roll', random.randint(1, 1000000))\nsleep(2)\n";
    const t = await open("seeds", { query: spec({ kind: "rover", scene: "open-floor", variants: [{ label: "First", seed: 1 }, { label: "Second", seed: 2 }, { label: "Third", seed: 1 }], starter: program }) });
    const rolls = async () => {
      await t.runToEnd();
      const seen = [];
      for (const label of ["First", "Second", "Third"]) {
        await t.chip(label).click();
        await t.skip();
        seen.push(/roll (\d+)/.exec(await t.consoleText())?.[1]);
      }
      return seen;
    };
    const first = await rolls();
    const second = await rolls();
    check(first.every(Boolean), `the console did not show a roll in every case: ${first}`);
    same(second, first, "the same seeds on a second run");
    check(first[0] === first[2] && first[0] !== first[1], `seed 1, seed 2, seed 1 gave ${first.join(", ")}`);
    return t;
  },

  "variants: a case with a call runs the learner's function its own way": async () => {
    const program = 'def go(seconds):\n    print("go", seconds)\n    robot.wheels(0.5, 0.5)\n    sleep(seconds)\n    robot.stop()\n\n# Try it (each check run replaces the lines below with its own test):\ngo(4)\n';
    const variants = [{ label: "One second", call: "go(1)" }, { call: "go(2)" }, { label: "As written" }];
    const t = await open("calls", { query: spec({ kind: "rover", scene: "open-floor", maxTime: 20, variants, checks: [{ type: "distance", max: 0.6 }], starter: program }) });
    const result = await t.runToEnd();
    same(result.variants.map((one) => [one.label, Math.round(one.time), one.passed]), [["One second", 1, true], ["go(2)", 2, true], ["As written", 4, false]], "cases");
    check((await t.chip("One second").innerText()).includes("go(1)"), "a chip with a label does not show its call");
    await t.chip("go(2)").click();
    await t.skip();
    check((await t.consoleText()).includes("go 2"), `console of the second case: ${await t.consoleText()}`);
    return t;
  },

  "hints: they open one at a time, stay open, cost nothing, and are remembered": async () => {
    const t = await open("walls");
    const hints = t.lab.locator("[data-lab-hint]");
    const button = t.lab.locator("[data-lab-hint-button]");
    check((await hints.count()) === 0 && (await button.innerText()).trim() === "Hint", "no hint should be open at first");
    await button.click();
    check((await hints.count()) === 1 && (await button.innerText()).trim() === "Another hint", "the first hint did not open");
    await button.click();
    await button.click();
    check((await hints.count()) === 3 && (await button.count()) === 0, "all three hints should be open and the button gone");
    check((await t.lab.locator("[data-lab-hints]").innerText()).includes("That is the last hint."), "the lab does not say that was the last hint");
    // Code in a hint is set as code, without the backticks it was written with.
    const second = await hints.nth(1).innerText();
    check(second.includes("A while line repeats") && !second.includes("`"), `second hint: ${second}`);
    same(await hints.nth(1).locator(".font-mono").first().innerText(), "while", "the code in the second hint");
    const result = await t.runToEnd();
    check(result.hints === 3 && result.passed && result.failedRuns === 0, `hints must not cost anything: ${JSON.stringify({ hints: result.hints, passed: result.passed, failedRuns: result.failedRuns })}`);
    await t.page.waitForTimeout(100);
    await t.page.reload({ waitUntil: "domcontentloaded" });
    await t.until(() => document.querySelectorAll("[data-lab-hint]").length === 3, null, 10_000, "the open hints to come back after a reload");
    return t;
  },

  "blanks: a blank is marked, Run asks for it instead of running, and filling it runs": async () => {
    const t = await open("blank");
    await t.until(() => document.querySelector(".cm-lab-blank"), null, 10_000, "the blank to be marked in the editor");
    same(await t.lab.locator(".cm-lab-blank").innerText(), "___", "the marked text");
    await t.run();
    await t.until(() => document.querySelector("[data-lab-notice]"), null, 3_000, "the lab to ask for the blank");
    same((await t.statusText()).trim(), "Fill in the blank on line 2 first.", "the notice");
    check((await t.attr("phase")) === "idle" && (await t.results()).length === 0 && (await t.attr("failed-runs")) === "0", "a program with a blank must not run or count as a failed run");
    // The blank is selected, so typing replaces it.
    await t.page.waitForTimeout(150);
    await t.page.keyboard.type("3");
    check((await t.editorText()).includes("seconds = 3 "), `after typing: ${await t.editorText()}`);
    same(await t.notice(), "", "the notice after the edit");
    const result = await t.runToEnd();
    check(result.passed && result.code.includes("seconds = 3"), `result: ${JSON.stringify(result.checks)}`);
    return t;
  },

  "messages: beginner mistakes get a plain line in the console": async () => {
    const loop = (condition) => `while ${condition}:\n    robot.wheels(0.5, 0.5)\n    sleep(0.05)\nrobot.stop()\n`;
    const cases = [
      { name: "stop without brackets", program: "robot.wheels(0.5, 0.5)\nsleep(1)\nrobot.stop\n", status: "ok", says: "Line 3 names robot.stop but does not run it. Add brackets to run it: robot.stop()." },
      { name: "wheels out of range", program: "robot.wheels(50, 50)\nsleep(0.5)\nrobot.wheels(50, 50)\nsleep(0.5)\nrobot.stop()\n", status: "ok", says: "Line 1: Wheel commands go from -1 to 1, so 50 was treated as 1 (full speed).", once: "Wheel commands go from" },
      { name: "sleep in milliseconds", program: "robot.wheels(0.5, 0.5)\nsleep(2400)\nrobot.stop()\n", status: "time-limit", says: "Line 2: sleep(2400) waits 2,400 seconds, which is 40 minutes. sleep() takes seconds: did you mean sleep(2.4)?" },
      { name: "no time passes", program: "robot.wheels(0.5, 0.5)\nrobot.stop()\n", status: "ok", says: "No time passed while the wheels were on. Time only passes inside sleep()." },
      { name: "condition backwards", scene: "wall-corridor", program: loop("robot.range() < 0.3"), status: "ok", says: "Line 1: Your loop's condition was false the first time it was checked, so its body never ran." },
      { name: "centimetres", scene: "wall-corridor", program: loop("robot.range() > 30"), status: "ok", says: "so its body never ran. robot.range() is in metres." },
      { name: "a clean program", scene: "wall-corridor", program: loop("robot.range() > 0.3"), status: "ok", quiet: true },
    ];
    let last = null;
    for (const one of cases) {
      if (last) {
        check(last.problems.length === 0, `the page logged errors: ${last.problems.join(" | ")}`);
        await last.close();
      }
      const { t, result, text } = await ran(`note-${cases.indexOf(one)}`, one.program, one.scene ? { scene: one.scene } : {});
      last = t;
      check(result.status === one.status, `${one.name}: status ${result.status}, ${result.error?.message ?? ""}`);
      if (one.quiet) check(!/Line \d|No time passed/.test(text), `${one.name}: the lab had something to say: ${text}`);
      else check(text.includes(one.says), `${one.name}: console: ${text}`);
      if (one.once) check(text.split(one.once).length === 2, `${one.name}: said more than once: ${text}`);
    }
    return last;
  },

  "messages: indentation that empties a loop, or leaves sleep outside it, is explained": async () => {
    const first = await ran("indent-empty", "while True:\nrobot.wheels(0.5, 0.5)\nsleep(0.05)\n");
    check(first.result.error?.type === "IndentationError" && first.result.error.line === 2, `error: ${JSON.stringify(first.result.error)}`);
    same(first.result.error.message, "Line 2 should be indented under the `while` on line 1, so it repeats.", "an empty loop");
    check(first.text.includes("Line 2 should be indented under the while on line 1, so it repeats."), `console: ${first.text}`);
    await first.t.close();

    const second = await ran("indent-sleep", "while robot.range() > 0.3:\n    robot.wheels(0.5, 0.5)\nsleep(0.05)\nrobot.stop()\n", { scene: "wall-corridor" });
    const message = second.result.error?.message ?? "";
    check(second.result.error?.type === "NoSleep", `error: ${JSON.stringify(second.result.error)}`);
    // The detector's own message stays word for word (lessons quote it); the reason comes after it.
    check(message.startsWith("Your program made 300,000 robot calls in a row without calling sleep(), so time stood still. Time only moves forward inside sleep(). Add sleep(0.02) inside the loop around line"), `message: ${message}`);
    check(message.endsWith("Your sleep() on line 3 comes after the loop. Line 3 should be indented under the `while` on line 1, so it repeats."), `message: ${message}`);
    return second.t;
  },

  "prediction: inside a PredictPanel, Run waits for the prediction and reports back": async () => {
    let t = await open("predict");
    const run = t.lab.locator("[data-lab-run]");
    await t.lab.locator(".cm-content").first().waitFor({ timeout: 30_000 });
    check(await run.isDisabled(), "Run should be disabled until the prediction is made");
    same(await t.lab.getByRole("button", { name: "Make your prediction first" }).count(), 1, "buttons with the locked button's name");
    check((await run.innerText()).includes("Make your prediction first"), `the locked button reads: ${await run.innerText()}`);
    check((await t.statusText()).includes("The code runs once you have made your prediction."), `status: ${await t.statusText()}`);
    // The keyboard shortcut is locked too.
    await t.lab.locator(".cm-content").press("ControlOrMeta+Enter");
    await t.page.waitForTimeout(300);
    check((await t.attr("phase")) === "idle", "Cmd/Ctrl+Enter ran the code before the prediction");
    const panel = t.page.locator("[data-predict]");
    await panel.getByRole("radio", { name: /It does not move at all/ }).click();
    await panel.getByRole("button", { name: "Lock it in" }).click();
    await t.until(() => document.querySelector("[data-predict]")?.dataset.predict === "ready", null, 3_000, "the prediction to lock in");
    check(await run.isEnabled(), "Run did not unlock after the prediction");
    check((await panel.innerText()).includes("Locked in. Now run it and watch.") && !(await panel.innerText()).includes("You predicted it"), "the panel gave the answer away before the run");
    await t.runToEnd();
    await t.until(() => document.querySelector("[data-predict]")?.dataset.predict === "done", null, 3_000, "the panel to hear that the run is over");
    check((await panel.innerText()).includes("You predicted it."), `panel: ${await panel.innerText()}`);
    check((await t.consoleText()).includes("No time passed while the wheels were on."), `console: ${await t.consoleText()}`);
    await t.close();

    // A guess on a slider, judged against a number the run measures.
    t = await open("predict-guess");
    const guess = t.page.locator("[data-predict]");
    await guess.getByRole("slider").focus();
    for (let i = 0; i < 10; i++) await t.page.keyboard.press("ArrowRight");
    await guess.getByRole("button", { name: "Lock it in" }).click();
    await t.runToEnd();
    await t.until(() => document.querySelector("[data-predict]")?.dataset.predict === "done", null, 3_000, "the panel to hear that the run is over");
    const said = await guess.innerText();
    check(/Measured: 0\.(49|50) m/.test(said) && said.includes("Your guess: 0.50 m"), `panel: ${said}`);
    return t;
  },

  "prediction: a stopped run, or an edit that ends in an error, does not give the answer away": async () => {
    const t = await open("predict");
    const panel = t.page.locator("[data-predict]");
    await t.lab.locator(".cm-content").first().waitFor({ timeout: 30_000 });
    await panel.getByRole("radio", { name: /It drives forever/ }).click();
    await panel.getByRole("button", { name: "Lock it in" }).click();
    await t.setCode("robot.wheels(0.5, 0.5\n");
    await t.run();
    await t.status("error", 30_000);
    await t.page.waitForTimeout(200);
    check((await panel.getAttribute("data-predict")) !== "done", "a typo revealed the answer");
    await t.setCode("robot.wheels(0.5, 0.5)\nsleep(8)\n");
    await t.run();
    await t.phase("live", 10_000);
    await t.until(() => Number(document.querySelector("[data-lab-clock]")?.dataset.t) > 0.3, null, 5_000, "playback to start");
    await t.stop();
    await t.status("stopped", 2_000);
    check((await panel.getAttribute("data-predict")) !== "done", "a stopped run revealed the answer");
    await t.runToEnd();
    await t.until(() => document.querySelector("[data-predict]")?.dataset.predict === "done", null, 3_000, "a run that finishes to reveal the answer");
    return t;
  },

  "phone: the code is to read and run, a blank is a field, and a link carries the code to a laptop": async () => {
    const phone = { width: 390, height: 844, context: { hasTouch: true, isMobile: true, permissions: ["clipboard-read", "clipboard-write"] } };
    let t = await open("blank", phone);
    await t.until(() => document.querySelector("[data-codelab]")?.dataset.phone === "true", null, 10_000, "the phone view");
    check((await t.lab.locator(".cm-content").count()) === 0, "there should be no editor on a phone");
    const code = t.lab.locator("[data-lab-static-code]");
    check((await code.innerText()).includes("robot.wheels(speed, speed)"), `the code is not shown: ${await code.innerText()}`);
    const overflow = await t.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(overflow <= 0, `the page scrolls sideways by ${overflow} px`);
    const strip = t.lab.locator("[data-lab-laptop]");
    check((await strip.isVisible()) && (await strip.innerText()).includes("Continue this lab on a laptop"), "the laptop strip is not showing");
    const field = t.lab.locator('input[data-blank="0"]');
    const size = await field.boundingBox();
    check(size.height >= 44, `the blank's field is ${size.height} px tall: too small to tap`);
    // Run with the blank empty: the lab asks for it and puts the cursor there.
    const before = await t.lab.boundingBox();
    await t.run();
    await t.until(() => document.querySelector("[data-lab-notice]")?.textContent.includes("Fill in the blank on line 2 first."), null, 3_000, "the lab to ask for the blank");
    await t.until(() => document.activeElement?.matches("[data-blank]"), null, 3_000, "the blank's field to take focus");
    await field.fill("3");
    await t.run();
    await t.lab.locator("[data-lab-viewport]").waitFor({ state: "visible", timeout: 30_000 });
    await t.skip();
    await t.phase("ended");
    const [result] = await t.results();
    check(result.passed && result.code.includes("seconds = 3 "), `result: ${JSON.stringify(result.checks)} ${result.code}`);
    const after = await t.lab.boundingBox();
    check(Math.abs(after.height - before.height) < 1, `the lab changed height: ${before.height} to ${after.height}`);
    // What was filled in is still there after a reload.
    await t.page.waitForTimeout(500);
    await t.page.reload({ waitUntil: "domcontentloaded" });
    await t.until(() => document.querySelector('input[data-blank="0"]')?.value === "3", null, 10_000, "the filled blank after a reload");
    // Send me a link. This browser has no share sheet, so the link is copied.
    await t.page.evaluate(() => {
      Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    });
    await strip.locator("[data-lab-send]").click();
    await t.until(() => document.querySelector("[data-lab-sent]")?.dataset.labSent === "copied", null, 5_000, "the link to be copied");
    const link = await t.page.evaluate(() => navigator.clipboard.readText());
    check(link.includes("#lab=fixture-blank&code="), `link: ${link}`);
    // Editing on the phone after all.
    await strip.locator("[data-lab-edit-here]").click();
    await t.until(() => document.querySelector(".cm-content")?.textContent.includes("seconds = 3"), null, 10_000, "the editor, with the code as it stands");
    check(t.problems.length === 0, `the page logged errors: ${t.problems.join(" | ")}`);
    await t.close();

    // The same link on a laptop: the code is in the editor, the lab says where it came from, and the address is clean again.
    t = await open("blank", { path: new URL(link).pathname + new URL(link).search + new URL(link).hash });
    await t.until(() => document.querySelector(".cm-content")?.textContent.includes("seconds = 3"), null, 15_000, "the code from the link");
    same((await t.statusText()).trim(), "This is the code from your link.", "the notice");
    same(new URL(t.page.url()).hash, "", "the address after the code was taken out of it");
    check((await t.lab.locator("[data-lab-laptop]").isVisible()) === false, "the laptop strip shows on a laptop");
    const onLaptop = await t.runToEnd();
    check(onLaptop.passed, "the code from the link did not pass");
    return t;
  },

  "phone: blanks with choices are lists to pick from, and the lab fits the screen": async () => {
    const t = await open("box", { width: 390, height: 844, context: { hasTouch: true, isMobile: true } });
    await t.until(() => document.querySelector("[data-codelab]")?.dataset.phone === "true", null, 10_000, "the phone view");
    const picks = t.lab.locator("select[data-blank]");
    same(await picks.count(), 3, "lists to pick from");
    check((await t.lab.innerText()).includes("Fill in the blanks"), "the code pane does not say what to do");
    const inside = await t.lab.evaluate((node) => {
      const frame = node.getBoundingClientRect();
      return [...node.querySelectorAll("button, [role=radio], [data-lab-status]")].filter((el) => el.offsetParent && el.getBoundingClientRect().right > frame.right + 0.5).length;
    });
    check(inside === 0, `${inside} controls stick out of the lab`);
    const overflow = await t.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(overflow <= 0, `the page scrolls sideways by ${overflow} px`);
    await picks.nth(0).selectOption("0.3");
    await picks.nth(1).selectOption("-0.5");
    await picks.nth(2).selectOption("-0.5");
    const result = await t.runToEnd();
    check(result.code.includes("if robot.range() < 0.3:") && result.code.includes("robot.wheels(-0.5, -0.5)"), `code: ${result.code}`);
    check(result.passed && result.variants.length === 3, `result: ${JSON.stringify(result.variants.map((one) => [one.label, one.passed, one.checks.filter((c) => !c.pass).map((c) => c.message)]))}`);
    check(await t.lab.locator("[data-lab-variants]").isVisible(), "the chips are not showing beside the picture");
    return t;
  },

  "recorder: the strip shows wheel commands in step with playback, and a press on it seeks": async () => {
    let t = await open("drive-square");
    const strip = t.lab.locator("[data-lab-recorder]");
    same(await strip.locator("[data-lane]").evaluateAll((nodes) => nodes.map((node) => node.dataset.lane)), ["wheels"], "a rover lab's lanes when it does not say");
    const before = await t.lab.boundingBox();
    const result = await t.runToEnd();
    const lane = strip.locator('[data-lane="wheels"]');
    same((await lane.locator("[data-lane-value]").innerText()).replace(/\s+/g, " ").trim(), "L 0.00 R 0.00", "the commands when the program has ended");
    // Press the lane a third of the way along: playback goes there and the readout follows.
    const track = await lane.locator("canvas").boundingBox();
    await t.page.mouse.click(track.x + track.width / 3, track.y + track.height / 2);
    const at = await t.clock();
    check(Math.abs(at - result.time / 3) < 0.6, `pressed a third of the way into ${result.time.toFixed(1)} s, playback went to ${at} s`);
    check(/L 0\.\d\d R -?0\.\d\d/.test((await lane.locator("[data-lane-value]").innerText()).replace(/\s+/g, " ")), "the readout did not follow");
    const after = await t.lab.boundingBox();
    check(Math.abs(after.height - before.height) < 1, `the lab changed height: ${before.height} to ${after.height}`);
    await t.close();

    // Asked for, in order. A lane the lab does not know is left out; an empty list hides the strip. The state lane
    // is there from the start, empty until the program plots a state, so the strip does not change height.
    const program = "robot.wheels(1, 1)\nwhile robot.range() > 0.4:\n    plot('gap', robot.range())\n    sleep(0.02)\nrobot.stop()\n";
    t = await open("lanes", { query: spec({ kind: "rover", scene: "wall-stop", recorder: ["wheels", "speed", "range", "bumper", "plot:gap", "state", "tides"], starter: program }) });
    await t.runToEnd();
    same(await t.lab.locator("[data-lane]").evaluateAll((nodes) => nodes.map((node) => node.dataset.lane)), ["wheels", "speed", "range", "bumper", "plot:gap", "state"], "lanes");
    same(await t.lab.locator('[data-lane="state"] [data-lane-legend] > span').count(), 0, "the legend of a state lane with no states");
    await t.close();
    t = await open("no-lanes", { query: spec({ kind: "rover", scene: "wall-stop", recorder: [], starter: program }) });
    check((await t.lab.locator("[data-lab-recorder]").count()) === 0, "an empty recorder list should hide the strip");
    await t.close();
    t = await open("motor-step");
    check((await t.lab.locator("[data-lab-recorder]").count()) === 0, "a motor lab has no strip unless it asks for plot lanes");
    return t;
  },

  "phone: a lab at 390 px keeps its controls inside and its height through a run": async () => {
    const t = await open("wall-stop", { width: 390, height: 844, context: { hasTouch: true, isMobile: true } });
    await t.until(() => document.querySelector("[data-codelab]")?.dataset.phone === "true", null, 10_000, "the phone view");
    const overflow = await t.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(overflow <= 0, `the page scrolls sideways by ${overflow} px`);
    const inside = await t.lab.evaluate((node) => {
      const frame = node.getBoundingClientRect();
      return [...node.querySelectorAll("button, [role=radio], [data-lab-status]")].filter((el) => el.offsetParent && el.getBoundingClientRect().right > frame.right + 0.5).length;
    });
    check(inside === 0, `${inside} controls stick out of the lab`);
    check(await t.lab.locator("[data-lab-static-code]").isVisible(), "the code is not showing");
    const before = await t.lab.boundingBox();
    await t.run();
    await t.lab.locator("[data-lab-viewport]").waitFor({ state: "visible", timeout: 30_000 });
    await t.skip();
    await t.phase("ended");
    const after = await t.lab.boundingBox();
    check(Math.abs(after.height - before.height) < 1, `the lab changed height: ${before.height} to ${after.height}`);
    check((await t.results())[0].passed, "the run did not pass");
    return t;
  },

  "phone: after a miss the checks offer the way back to the code, and nothing moves when they do": async () => {
    const miss = "robot.wheels(0.5, 0.5)\nsleep(1)\nrobot.stop()\n";
    const lab = { kind: "rover", scene: "pad-strip", maxTime: 10, starter: miss, checks: [{ type: "stopped-in", goal: "B" }] };
    const toEnd = async (t) => {
      await t.run();
      await t.lab.locator("[data-lab-viewport]").waitFor({ state: "visible", timeout: 30_000 });
      await t.skip();
      await t.phase("ended");
    };
    let t = await open("to-code", { width: 390, height: 844, context: { hasTouch: true, isMobile: true }, query: spec(lab) });
    await t.until(() => document.querySelector("[data-codelab]")?.dataset.phone === "true", null, 10_000, "the phone view");
    const offer = t.lab.locator("[data-lab-to-code]");
    same(await offer.count(), 0, "the button before anything has run");
    const before = await t.lab.boundingBox();
    await toEnd(t);
    // The lab stays on the picture, where the miss can be seen, and the checks say what to do about it.
    check(await t.lab.locator("[data-lab-viewport]").isVisible(), "the picture should still be showing after the miss");
    same((await offer.innerText()).trim(), "See the code", "the button on a phone, where the code is to read");
    const checks = (await t.lab.locator("[data-lab-checks]").innerText()).replace(/\s+/g, " ");
    check(checks.includes("0 of 1 passed.") && !checks.includes("Change the code"), `the checks' words beside the button: ${checks}`);
    check(checks.includes("from the centre of pad B"), `the miss should be explained: ${checks}`);
    const after = await t.lab.boundingBox();
    check(Math.abs(after.height - before.height) < 1, `the lab changed height when the button came: ${before.height} to ${after.height}`);
    const inside = await t.lab.evaluate((node) => node.getBoundingClientRect().right - node.querySelector("[data-lab-to-code]").getBoundingClientRect().right);
    check(inside >= 0, `the button sticks out of the lab by ${-inside} px`);
    await offer.click();
    await t.lab.locator("[data-lab-static-code]").waitFor({ state: "visible", timeout: 5_000 });
    check(!(await t.lab.locator("[data-lab-viewport]").isVisible()), "the picture should have made way for the code");
    same(await offer.count(), 0, "the button once the code is showing");
    same(await t.lab.getByRole("radio", { name: "Code", exact: true }).getAttribute("aria-checked"), "true", "the Code tab");
    await t.until(() => { const top = document.querySelector("[data-lab-code-pane]").getBoundingClientRect().top; return top >= 0 && top < window.innerHeight - 100; }, null, 5_000, "the code to be in sight");
    await t.close();

    // A narrow lab on a wide screen has an editor, so the button says so, and a pass needs no button.
    t = await open("to-code", { width: 900, height: 800, query: `&w=340${spec(lab)}` });
    await toEnd(t);
    same((await t.lab.locator("[data-lab-to-code]").innerText()).trim(), "Edit the code", "the button where the code can be edited");
    await t.lab.locator("[data-lab-to-code]").click();
    await t.lab.locator(".cm-content").first().waitFor({ state: "visible", timeout: 5_000 });
    await t.setCode("robot.wheels(1, 1)\nsleep(1.5)\nrobot.stop()\n");
    await toEnd(t);
    check((await t.results()).at(-1).passed, `the second run should pass: ${(await t.results()).at(-1).checks[0]?.message}`);
    same(await t.lab.locator("[data-lab-to-code]").count(), 0, "the button after a pass");
    await t.close();

    // Side by side, the code is already there: the words stay and no button shows.
    t = await open("to-code", { width: 1180, height: 800, query: spec(lab) });
    await t.runToEnd();
    check(!(await t.lab.locator("[data-lab-to-code]").isVisible().catch(() => false)), "a wide lab should not show the button");
    check((await t.lab.locator("[data-lab-checks]").innerText()).includes("Change the code and run it again."), "a wide lab keeps the advice in words");
    return t;
  },

  "phone: a read-only program gets a pane as tall as its code": async () => {
    const short = "robot.wheels(0.5, 0.5)\nsleep(1)\nrobot.stop()";
    const long = Array.from({ length: 30 }, (_, i) => `print(${i})`).join("\n");
    const pane = (t) => t.lab.locator("[data-lab-code-pane]").evaluate((node) => ({ height: Math.round(node.getBoundingClientRect().height), scrolls: node.querySelector(".cm-scroller").scrollHeight - node.querySelector(".cm-scroller").clientHeight }));
    const phone = { width: 390, height: 844, context: { hasTouch: true, isMobile: true } };
    let t = await open("short-code", { ...phone, query: spec({ kind: "rover", scene: "pad-strip", maxTime: 10, readOnly: true, starter: short }) });
    await t.lab.locator(".cm-content").first().waitFor({ state: "visible", timeout: 20_000 });
    let got = await pane(t);
    // The 40 px bar, 24 px of padding, the three lines and the empty one the editor keeps after them at 23 px each, and a little room for a scrollbar.
    check(got.height >= 135 && got.height <= 170, `three read-only lines should make a short pane: ${got.height} px`);
    check(got.scrolls <= 0, `three lines should not scroll: ${got.scrolls} px hidden`);
    await t.close();
    // A long program stops at the usual pane and scrolls inside it.
    t = await open("short-code", { ...phone, query: spec({ kind: "rover", scene: "pad-strip", maxTime: 10, readOnly: true, starter: long }) });
    await t.lab.locator(".cm-content").first().waitFor({ state: "visible", timeout: 20_000 });
    got = await pane(t);
    check(got.height >= 340 && got.height <= 420 && got.scrolls > 100, `thirty read-only lines: ${JSON.stringify(got)}`);
    await t.close();
    // A program the learner edits keeps the full pane however short it starts, and so does a wide lab.
    t = await open("short-code", { width: 900, height: 800, query: `&w=340${spec({ kind: "rover", scene: "pad-strip", maxTime: 10, starter: short })}` });
    await t.lab.locator(".cm-content").first().waitFor({ state: "visible", timeout: 20_000 });
    check((await pane(t)).height >= 340, `an editor to write in should keep its height: ${(await pane(t)).height} px`);
    await t.close();
    t = await open("short-code", { width: 1180, height: 800, query: spec({ kind: "rover", scene: "pad-strip", maxTime: 10, readOnly: true, starter: short }) });
    await t.lab.locator(".cm-content").first().waitFor({ state: "visible", timeout: 20_000 });
    check((await pane(t)).height >= 480, `side by side, the code pane is as tall as the picture: ${(await pane(t)).height} px`);
    return t;
  },

  "layout: 340 px wide, no sideways scroll, and the simulation takes over on Run": async () => {
    // A narrow lab on a wide screen (a lab kept in the text column). A narrow screen is the phone view, tested below.
    const t = await open("wall-stop", { width: 900, height: 800, query: "&w=340" });
    const box = await t.lab.boundingBox();
    check(Math.abs(box.width - 340) <= 1, `the lab is ${box.width} px wide`);
    check((await t.attr("phone")) === "false", "a narrow lab on a wide screen is not the phone view");
    const overflow = await t.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(overflow <= 0, `the page scrolls sideways by ${overflow} px`);
    const inside = await t.lab.evaluate((node) => {
      const frame = node.getBoundingClientRect();
      return [...node.querySelectorAll("button, [role=radio], [data-lab-status]")].filter((el) => el.offsetParent && el.getBoundingClientRect().right > frame.right + 0.5).length;
    });
    check(inside === 0, `${inside} controls stick out of the lab`);
    check(await t.lab.locator(".cm-content").isVisible(), "the editor is not showing");
    check(!(await t.lab.locator("[data-lab-viewport]").isVisible()), "the simulation should be behind its tab");
    const before = await t.lab.boundingBox();
    await t.run();
    await t.lab.locator("[data-lab-viewport]").waitFor({ state: "visible", timeout: 30_000 });
    check(!(await t.lab.locator(".cm-content").isVisible()), "the editor should have made way for the simulation");
    await t.skip();
    await t.phase("ended");
    const after = await t.lab.boundingBox();
    check(Math.abs(after.height - before.height) < 1, `the lab changed height: ${before.height} to ${after.height}`);
    check((await t.results())[0].passed, "the run did not pass");
    return t;
  },

  "layout: 1200 px wide, side by side, same height before and after a run": async () => {
    const t = await open("wall-stop", { width: 1280, height: 900 });
    const box = await t.lab.boundingBox();
    check(Math.abs(box.width - 1200) <= 1, `the lab is ${box.width} px wide`);
    const editor = await t.lab.locator(".cm-editor").boundingBox();
    const viewport = await t.lab.locator("[data-lab-viewport]").boundingBox();
    check(editor.x + editor.width <= viewport.x + 2 && Math.abs(editor.y - viewport.y) < 60, "the editor and the simulation are not side by side");
    await t.runToEnd();
    const after = await t.lab.boundingBox();
    check(Math.abs(after.height - box.height) < 1, `the lab changed height: ${box.height} to ${after.height}`);
    return t;
  },

  "docs: every <CodeLab> example in docs/authoring/codelab.md runs, and its solution passes": async () => {
    const examples = docExamples();
    check(examples.length >= 10, `expected the complete examples, the custom scene and one for each feature, found ${examples.length}`);
    let t = null;
    for (const example of examples) {
      const { id, solution, ...props } = example;
      check(id && props.kind && props.starter !== undefined, `could not read the example "${id}" out of the docs`);
      const withStarter = (starter) => spec({ ...props, starter });
      if (t) await t.close();
      t = await open(`doc-${id}`, { query: withStarter(props.starter) });
      if (findBlanks(props.starter).length > 0) {
        // A starter with a gap in it is not meant to run: the lab has to say so.
        await t.run();
        await t.until(() => document.querySelector("[data-lab-notice]")?.textContent.includes("Fill in the blank"), null, 5_000, `${id}: the lab to ask for its blank`);
        check(solution !== undefined, `${id}: an example with a blank needs a solution`);
      } else {
        // The starter is where the learner begins: it has to run, though it need not pass.
        const first = await t.runToEnd();
        const failure = first.error ?? first.variants?.find((one) => one.error)?.error;
        check(!failure, `${id}: the starter ended with ${failure?.title}: ${failure?.message}`);
        check(solution === undefined ? first.passed : true, `${id}: the example has no solution, so its starter should pass: ${JSON.stringify(first.checks)}`);
      }
      if (solution === undefined) continue;
      check(t.problems.length === 0, `${id}: the page logged errors: ${t.problems.join(" | ")}`);
      await t.close();
      t = await open(`doc-${id}-solution`, { query: withStarter(solution) });
      const result = await t.runToEnd();
      check(result.passed, `${id}: the solution did not pass: ${result.error?.title ?? ""} ${JSON.stringify(result.checks.filter((c) => !c.pass))}`);
    }
    return t;
  },

  "playground: examples and scenes swap in, run, and the choice survives a reload": async () => {
    const t = await open(null, { path: "/playground", width: 1280 });
    const id = (wanted) => t.until((w) => document.querySelector("[data-codelab]")?.dataset.codelab === w, wanted, 10_000, `the lab "${wanted}"`);
    const scene = (wanted) => t.until((w) => document.querySelector("[data-playground-scene]")?.dataset.playgroundScene === w, wanted, 10_000, `the scene "${wanted}"`);
    await id("playground-own-rover");
    // The page arrives as HTML and only then comes alive. The editor is the last thing to mount, so once it is
    // there the buttons above it are listening too.
    await t.lab.locator(".cm-content").first().waitFor({ timeout: 30_000 });

    // An example brings its scene, its code and its checks.
    await t.page.getByRole("radio", { name: /Follow a line/ }).click();
    await id("playground-follow-line");
    await scene("line-loop");
    check((await t.editorText()).includes("robot.line()"), "the example's code is not in the editor");
    await t.run();
    await t.phase("live", 30_000);
    await t.skip();
    await t.phase("ended");
    check((await t.attr("passed")) === "true", `the line follower did not pass: ${await t.statusText()}`);
    check(new URL(t.page.url()).search === "?example=follow-line", `address: ${t.page.url()}`);

    // Another scene keeps the code, clears the run, and drops checks that no longer make sense.
    await t.page.getByRole("combobox", { name: "Scene" }).click();
    await t.page.getByRole("option", { name: /Line S-curve/ }).click();
    await scene("line-s-curve");
    await t.phase("idle");
    check((await t.checks()).length === 0, "the example's checks were kept in a scene they do not belong to");
    check((await t.editorText()).includes("robot.line()"), "changing the scene lost the code");
    check(new URL(t.page.url()).search === "?scene=line-s-curve", `address: ${t.page.url()}`);

    // Another robot is another program.
    await t.page.getByRole("radio", { name: "Motor", exact: true }).click();
    await id("playground-own-motor");
    await scene("position-step");
    await t.run();
    await t.phase("live", 30_000);
    await t.skip();
    await t.phase("ended");
    check((await t.attr("status")) === "ok", `the motor program ended as ${await t.attr("status")}: ${await t.statusText()}`);

    await t.page.goto(`${BASE}/playground`, { waitUntil: "domcontentloaded" });
    await t.lab.locator(".cm-content").first().waitFor({ timeout: 30_000 });
    await id("playground-own-motor");
    check((await t.attr("kind")) === "motor", "the playground forgot which robot was open");
    return t;
  },

  "authoring: a scene of the wrong kind says so instead of breaking": async () => {
    const t = await open("bad-scene");
    const text = await t.lab.innerText();
    check(text.includes('The scene "position-step" is a motor scene, but this lab\'s kind is "rover".'), `text: ${text}`);
    return t;
  },

  /* ---------------------------------------------------------------------- */
  /*  Ghosts of earlier runs                                                 */
  /* ---------------------------------------------------------------------- */

  "ghosts logic: an earlier run is called by the one number that changed": () => {
    const pd = (kp, kd = 0) => `TARGET = 5.0\nKP = ${kp}  # try others\nKD = ${kd}\nwhile clock() < 3:\n    motor.set(KP * (TARGET - motor.angle()) - KD * motor.speed())\n    sleep(0.01)\n`;
    same(runLabels([pd(3), pd(30)], pd(10)), { earlier: ["KP 3", "KP 30"], current: "KP 10" }, "one gain tried at three values");
    same(runLabels([pd(3), pd(3, 0.25)], pd(3, 0.5)), { earlier: ["KD 0", "KD 0.25"], current: "KD 0.5" }, "the other gain");
    // Two different numbers changed across the earlier runs: each is named, the current run is not.
    same(runLabels([pd(3, 0.1), pd(5, 0.5)], pd(3, 0.5)), { earlier: ["KD 0.1", "KP 5"], current: null }, "two numbers");
    // Two numbers at once, or anything that is not a number, gets no name.
    same(runLabels([pd(4, 0.1), pd(3, 0.5).replace("clock() < 3", "True")], pd(3, 0.5)), { earlier: [null, null], current: null }, "more than one change");
    const drive = (seconds, right = 0.5) => `robot.wheels(0.5, ${right})\nsleep(${seconds})  # how long\nrobot.stop()\n`;
    same(runLabels([drive(2), drive(2.4), drive(3, 0.3)], drive(3)).earlier, ["sleep(2)", "sleep(2.4)", "robot.wheels(0.5, 0.3)"], "a number in a call, and one with no name");
    same(runLabels(["motor.set(gain=-3)\n", "KP = -3\n"], "motor.set(gain=-4)\n"), { earlier: ["gain -3", null], current: "gain -4" }, "a keyword argument and a minus sign");
    // A number inside a string or a comment is not a number of the program; white space is not a change.
    same(runLabels(['print("step 3")\nKP = 2\n', "KP = 2  # was 3\n", "KP   =   2\n"], 'print("step 4")\nKP = 2\n').earlier, [null, null, null], "strings, comments and spacing");
    same(runLabels(["KP = 3\n"], "KP = 3\n"), { earlier: [null], current: null }, "the same program");
    // A typo in the current program does not take the earlier runs' names away: they keep them among themselves.
    same(runLabels([pd(3), pd(30), pd(10)], pd(10).replace("KP = 10", "KP = oops")), { earlier: ["KP 3", "KP 30", "KP 10"], current: null }, "the current program has a typo");
  },

  "ghosts: earlier runs of a motor lab stay on the chart, named by the gain that changed": async () => {
    const t = await open("ghosts-motor");
    const row = t.lab.locator("[data-lab-ghosts]");
    const names = () => row.locator("[data-ghost]").evaluateAll((chips) => chips.map((chip) => chip.dataset.ghost));
    const lines = () => t.lab.locator("[data-lab-ghost-lines]").getAttribute("data-lab-ghost-lines");
    const edit = async (from, to) => t.setCode((await t.editorText()).replace(from, to));
    // The row is there before the first run and says what it is for, so the lab never changes height.
    same(await row.getAttribute("data-lab-ghosts"), "0", "ghosts before the first run");
    same((await row.innerText()).trim(), "Earlier runs stay in the picture, faint.", "the empty row");
    const before = await t.lab.boundingBox();
    await t.runToEnd();
    same([await names(), await lines()], [[], "0"], "after one run there is nothing earlier to show");
    // The same program again is not a second picture of itself.
    await t.runToEnd();
    same(await names(), [], "after the same program twice");
    await edit("KP = 2", "KP = 6");
    await t.runToEnd();
    same([await names(), await row.locator("[data-ghost-current]").innerText(), await lines()], [["KP 2"], "KP 6", "1"], "after a second value");
    await edit("KP = 6", "KP = 20");
    await t.runToEnd();
    await edit("KP = 20", "KP = 60");
    await t.runToEnd();
    same([await names(), await row.locator("[data-ghost-current]").innerText(), await lines()], [["KP 2", "KP 6", "KP 20"], "KP 60", "3"], "after four values");
    // The lab asked for three: a fifth value pushes the oldest out.
    await edit("KP = 60", "KP = 40");
    await t.runToEnd();
    same(await names(), ["KP 6", "KP 20", "KP 60"], "after five values, with three kept");
    // Going back to a value that is already a ghost takes that ghost away: it would only hide under the new run.
    await edit("KP = 40", "KP = 20");
    await t.runToEnd();
    same([await names(), await row.locator("[data-ghost-current]").innerText()], [["KP 6", "KP 60", "KP 40"], "KP 20"], "after going back to an earlier value");
    // A run that ends in an error is not kept, and takes nothing away.
    await edit("KP = 20", "KP = oops");
    const broken = await t.runToEnd();
    same([broken.status, await names(), await row.locator("[data-ghost-current]").innerText()], ["error", ["KP 60", "KP 40", "KP 20"], "This run"], "after a run that ended in an error");
    await edit("KP = oops", "KP = 8");
    await t.runToEnd();
    same(await names(), ["KP 60", "KP 40", "KP 20"], "the run with the error was not kept");
    // The values the program plotted are there too, in the Plot tab, under this run's.
    await t.lab.getByRole("tab", { name: /Plot/ }).click();
    const plotted = await t.lab.locator("[data-lab-plots]").getAttribute("data-lab-plot-ghosts");
    same(plotted, "3", "ghost lines in the Plot tab");
    // Pressing a name picks that run out; pressing it again lets go.
    const chip = row.locator("[data-ghost]").first();
    await chip.click();
    same(await chip.getAttribute("aria-pressed"), "true", "the chip once pressed");
    await chip.click();
    same(await chip.getAttribute("aria-pressed"), "false", "the chip pressed again");
    const after = await t.lab.boundingBox();
    check(Math.abs(after.height - before.height) < 1, `the lab changed height: ${before.height} to ${after.height}`);
    await row.locator("[data-ghost-clear]").click();
    same([await row.getAttribute("data-lab-ghosts"), await lines()], ["0", "0"], "after clearing");
    return t;
  },

  "ghosts: a rover's earlier trails stay on the floor, and a lab that did not ask has none": async () => {
    let t = await open("ghosts-rover");
    const row = t.lab.locator("[data-lab-ghosts]");
    await t.runToEnd();
    await t.setCode((await t.editorText()).replace("0.5, 0.3", "0.5, 0.4"));
    await t.runToEnd();
    await t.setCode((await t.editorText()).replace("sleep(2)", "sleep(3)"));
    await t.runToEnd();
    // Two changes back is more than one number away from now, so that run goes by its number.
    same(await row.locator("[data-ghost]").evaluateAll((chips) => chips.map((chip) => chip.dataset.ghost)), ["Run 1", "sleep(2)"], "the names");
    same(await row.locator("[data-ghost-current]").innerText(), "sleep(3)", "the current run");
    const trails = await t.lab.locator("[data-lab-ghost] path").evaluateAll((paths) => paths.map((path) => path.getTotalLength()));
    check(trails.length === 2 && trails.every((length) => length > 20), `the earlier trails on the floor: ${JSON.stringify(trails)}`);
    await t.close();

    t = await open("edit");
    same(await t.lab.locator("[data-lab-ghosts]").count(), 0, "the ghost row in a lab without ghosts");
    return t;
  },

  /* ---------------------------------------------------------------------- */
  /*  The toolbox                                                            */
  /* ---------------------------------------------------------------------- */

  "toolbox logic: a lab gets the newest version from before its lesson, the learner's own when there is one": () => {
    const course = [
      { name: "forward", lesson: "3.2", source: "def forward(m): pass\n" },
      { name: "forward", lesson: "3.4", source: "def forward(m): pass\n" },
      { name: "turn", lesson: "3.2", source: "def turn(d): pass\n" },
      { name: "go_to", lesson: "8.5", source: "from toolbox import forward, turn\n\ndef go_to(x, y):\n    forward(1)\n" },
    ];
    const pick = (names, lesson, saved = {}) => resolveToolbox(names, lesson, saved, course).entries.map((entry) => `${entry.name}@${entry.lesson}:${entry.own ? "own" : "course"}`).join(" ");
    same(pick(["forward"], "3.3"), "forward@3.2:course", "lesson 3.3");
    // Lesson 3.4 opens with the timed forward() failing, so it gets 3.2's, even after its own lab has saved another.
    same(pick(["forward"], "3.4"), "forward@3.2:course", "lesson 3.4");
    same(pick(["forward"], "3.4", { forward: { "3.4": { source: "mine" } } }), "forward@3.2:course", "lesson 3.4, after its own lab");
    same(pick(["forward"], "3.5"), "forward@3.4:course", "lesson 3.5");
    same(pick(["forward"], "3.10"), "forward@3.4:course", "lesson 3.10 comes after 3.4");
    same(pick(["forward"], "3.2"), "forward@3.2:course", "the lesson that writes it, with nothing earlier");
    same(pick(["forward"], "1.1"), "forward@3.2:course", "a lesson before any version");
    same(pick(["forward@3.2"], "3.6"), "forward@3.2:course", "a version asked for by lesson");
    same(pick(["forward"], null), "forward@3.4:course", "outside a lesson");
    const mine = { forward: { 3.2: { source: "def forward(m): pass\n", lab: "a" } } };
    same(pick(["forward", "turn"], "3.3", mine), "forward@3.2:own turn@3.2:course", "the learner's own in 3.3");
    // They passed 3.2's lab and skipped 3.4's: lesson 3.5 needs the tick-counting one, so the course's stands in.
    same(pick(["forward"], "3.5", mine), "forward@3.4:course", "the learner's own is from an older lesson");
    same(pick(["forward"], null, mine), "forward@3.2:own", "outside a lesson, the learner's newest");
    same(pick(["go_to"], "9.1"), "go_to@8.5:course forward@3.4:course turn@3.2:course", "a function brings what it imports");
    same(resolveToolbox(["bfs", "forward"], "9.1", {}, course).missing, ["bfs"], "a name nobody has written");
    same(toolboxImports("from toolbox import forward, turn as spin\nfrom toolbox import (\n    a,\n    b,\n)\nimport math\n# from toolbox import nope\n"), ["forward", "turn", "a", "b"], "the names a program imports");
    same([usesToolbox("import toolbox\n"), usesToolbox("x = 1  # from toolbox import y\n"), usesToolbox("    from toolbox import forward\n")], [true, false, true], "whether a program uses the toolbox");
    same([compareLessons("3.4", "3.10") < 0, compareLessons("3.4", "3.4"), compareLessons("10.1", "9.9") > 0, compareLessons("", "1.1") < 0], [true, 0, true, true], "lesson order");
    for (const one of COURSE_TOOLBOX) check(new RegExp(`^def ${one.name}\\(`, "m").test(one.source), `the course's ${one.name} from ${one.lesson} does not define ${one.name}()`);
    check(new Set(COURSE_TOOLBOX.map((one) => `${one.name}@${one.lesson}`)).size === COURSE_TOOLBOX.length, "the course's toolbox has two versions of one function for the same lesson");
  },

  "toolbox: a passing lab saves its functions, with the helpers and constants they use": async () => {
    const lab = { kind: "rover", scene: "pad-strip", maxTime: 20, lesson: "3.4", saves: ["forward", "turn"], checks: [{ type: "stopped-in", goal: "A" }], starter: TICK_PROGRAM };
    const t = await open("tool", { query: spec(lab) });
    // A run that does not pass saves nothing.
    let result = await t.runToEnd();
    same([result.passed, await stored(t), await t.lab.locator("[data-lab-status]").getAttribute("data-lab-saved")], [false, null, null], "after a run that stops short");
    await t.setCode(TICK_PROGRAM.replace("forward(0.2)", "forward(0.5)"));
    result = await t.runToEnd();
    check(result.passed, `the lab did not pass: ${JSON.stringify(result.checks)}`);
    same(result.saved.forward, TICK_FORWARD, "what is saved of forward()");
    check(result.saved.turn.startsWith("import math\nTICK = ") && result.saved.turn.includes("\nCOAST = 4\n\ndef turn(degrees):") && result.saved.turn.includes("def ticks_moved(start):"), `what is saved of turn():\n${result.saved.turn}`);
    check(!result.saved.turn.includes("def forward") && !result.saved.turn.includes("forward(0.5)"), "turn() was saved with code it does not use");
    same(await t.statusText(), "Passed. forward() and turn() are in your toolbox now.", "the status line");
    const kept = await stored(t);
    same([kept.forward["3.4"].source, kept.forward["3.4"].lab, Object.keys(kept).sort()], [TICK_FORWARD, "fixture-tool", ["forward", "turn"]], "what the browser keeps");

    // A lab that asks for a function the program does not have passes, and says what it could not save.
    await reopen(t, { ...lab, saves: ["forward", "spin"], starter: TICK_PROGRAM.replace("forward(0.2)", "forward(0.5)") });
    result = await t.runToEnd();
    same([result.passed, await t.notice()], [true, "Passed, but your program has no function called spin to save to your toolbox."], "a function that is not there");

    // The solution's functions are not the learner's own: running it saves nothing.
    await t.page.evaluate(() => window.localStorage.clear());
    await reopen(t, { ...lab, starter: "# Write forward() and turn().\n", solution: TICK_PROGRAM.replace("forward(0.2)", "forward(0.5)") });
    for (let i = 0; i < 3; i++) await t.runToEnd();
    await t.lab.locator("[data-lab-solution=unlocked]").click();
    result = await t.runToEnd();
    same([result.passed, result.usedSolution, await stored(t)], [true, true, null], "after running the solution");
    return t;
  },

  "toolbox: a later lab imports the learner's function, and the course's where they have none": async () => {
    const lab = { kind: "rover", scene: "open-floor", maxTime: 20, toolbox: ["forward", "turn"], starter: "from toolbox import forward, turn\nforward(0.5)\nturn(90)\n" };
    const t = await open("tool", { query: spec({ ...lab, lesson: "3.3" }), context: withToolbox({ forward: { 3.2: MY_FORWARD } }) });
    same(await drawer(t), ["forward own 3.2: Written in 3.2.", "turn course 3.2: Using the course's turn(). Yours from 3.2 isn't finished yet."], "the drawer in lesson 3.3");
    check((await t.lab.locator("[data-toolbox-function=forward] [data-code-lines]").innerText()).includes('print("my forward", metres)'), "the drawer does not show the learner's own text");
    let result = await t.runToEnd();
    let text = await t.consoleText();
    same(result.status, "ok", "the run");
    check(text.includes("my forward 0.5"), `the learner's own forward() did not run: ${text}`);
    check(text.includes("Using the course's turn(). Yours from 3.2 isn't finished yet.") && !text.includes("course's forward()"), `the console on whose functions ran: ${text}`);

    // Two lessons on, forward() has been rewritten. They did not pass that lab, so the course's newer one stands in.
    await reopen(t, { ...lab, lesson: "3.5" });
    same(await drawer(t), ["forward course 3.4: Using the course's forward(). Yours from 3.4 isn't finished yet.", "turn course 3.4: Using the course's turn(). Yours from 3.4 isn't finished yet."], "the drawer in lesson 3.5");
    result = await t.runToEnd();
    text = await t.consoleText();
    check(result.status === "ok" && !text.includes("my forward"), `lesson 3.5 ran the old forward(): ${text}`);

    // The whole module, and a program that only uses one of the two: nothing is said about the other.
    await reopen(t, { ...lab, lesson: "3.3", starter: "import toolbox\ntoolbox.forward(0.2)\nprint(sorted(name for name in dir(toolbox) if not name.startswith('_')))\n" });
    await t.runToEnd();
    text = await t.consoleText();
    check(text.includes("['forward', 'turn']") && text.includes("my forward 0.2"), `import toolbox: ${text}`);
    await reopen(t, { ...lab, lesson: "3.3", starter: "from toolbox import forward\nforward(0.2)\n" });
    await t.runToEnd();
    check(!(await t.consoleText()).includes("course's"), "the console names a function the program did not import");
    return t;
  },

  "toolbox: a saved function that imports another brings it along": async () => {
    const t = await open("tool", { query: spec({ kind: "rover", scene: "open-floor", maxTime: 20, lesson: "8.5", toolbox: ["forward"], saves: ["hop"], starter: "from toolbox import forward\n\ndef hop(times):\n    for i in range(times):\n        forward(0.1)\n\nhop(2)\n" }) });
    const result = await t.runToEnd();
    same([result.passed, result.saved.hop], [true, "from toolbox import forward\n\ndef hop(times):\n    for i in range(times):\n        forward(0.1)\n"], "what is saved of hop()");
    // The next lab lists only hop(). The forward() it calls comes with it.
    await reopen(t, { kind: "rover", scene: "open-floor", maxTime: 20, lesson: "9.1", toolbox: ["hop"], starter: "from toolbox import hop\nhop(3)\nsleep(0.5)\nprint(round(robot.pose()[0] + 1, 1))\n" });
    same((await drawer(t)).map((line) => line.split(":")[0]), ["hop own 8.5", "forward course 3.4"], "the drawer");
    const later = await t.runToEnd();
    same(later.status, "ok", `the run: ${later.error?.message ?? ""}`);
    return t;
  },

  "toolbox: an error inside a toolbox function names it and its line": async () => {
    const broken = "def forward(metres):\n    robot.wheels(0.5, 0.5)\n    sleep(metres / speeed)\n    robot.stop()\n";
    const lab = { kind: "rover", scene: "open-floor", maxTime: 20, lesson: "3.3", toolbox: ["forward", "turn"] };
    const t = await open("tool", { query: spec({ ...lab, starter: "from toolbox import forward\n\nforward(0.5)\n" }), context: withToolbox({ forward: { 3.2: broken }, turn: { 3.2: "def turn(degrees)\n    robot.stop()\n" } }) });
    let { error } = await t.runToEnd();
    same([error.title, error.line, error.toolbox], ["NameError in forward()", 3, { name: "forward", line: 3 }], "where the error is");
    same(error.message, "In `forward()` from your toolbox (written in 3.2), line 3: Python does not know the name 'speeed'. Check the spelling, or give it a value before line 3.", "the message");
    // The drawer marks the line, counted in the function's own text.
    await t.lab.locator("[data-lab-file=toolbox]").click();
    same(await t.lab.locator("[data-toolbox-function=forward] [data-code-lines] .bg-red-soft").innerText(), "3\n    sleep(metres / speeed)", "the marked line");

    // One that cannot even be read says so when it is imported, and the others still load.
    await reopen(t, { ...lab, starter: "from toolbox import forward\nfrom toolbox import turn\n" });
    ({ error } = await t.runToEnd());
    same([error.line, error.message], [2, "`turn()` from your toolbox (written in 3.2) could not be loaded. Line 1 needs a colon at the end. Lines that open a block (if, else, while, for, def) end with a colon. Open the toolbox to fix it."], "a function with a syntax error");

    // The course's own, called with something it cannot use.
    await t.page.evaluate(() => window.localStorage.clear());
    await reopen(t, { ...lab, starter: "from toolbox import forward\nforward('far')\n" });
    ({ error } = await t.runToEnd());
    check(error.message.startsWith("In the course's `forward()` (from lesson 3.2), line 4: "), `an error in the course's function: ${error.message}`);
    return t;
  },

  "toolbox: importing what the lab does not have is said in plain words": async () => {
    let { t, result } = await ran("tool", "from toolbox import forward\nforward(1)\n");
    same([result.error.line, result.error.message], [1, "This lab has no toolbox, so there is nothing to import from it. Write the function in this program."], "a lab without a toolbox");
    same(await t.lab.locator("[data-lab-file=toolbox]").count(), 0, "the Toolbox tab in a lab without one");
    await t.close();
    ({ t, result } = await ran("tool", "from toolbox import forward, tern\n", { toolbox: ["forward", "turn"], lesson: "3.3" }));
    same(result.error.message, "Your toolbox in this lab holds `forward()` and `turn()`. There is no `tern` in it. Did you mean `turn`?", "a misspelt name");
    await t.close();
    // A name no lab has saved and the course does not have: the drawer says so too.
    ({ t, result } = await ran("tool", "from toolbox import rrt\n", { toolbox: ["forward", "rrt"], lesson: "3.3" }));
    same(result.error.message, "Your toolbox in this lab holds `forward()`. There is no `rrt` in it.", "a function nobody has written");
    await t.lab.locator("[data-lab-file=toolbox]").click();
    same(await t.lab.locator("[data-toolbox-missing]").innerText(), "rrt() has not been written yet, so this lab cannot import it.", "the drawer on a missing function");
    return t;
  },

  "toolbox: a function edited in the drawer is the one later runs use, and the edit can be undone": async () => {
    const lab = { kind: "rover", scene: "open-floor", maxTime: 20, lesson: "3.3", toolbox: ["forward"], starter: "from toolbox import forward\nforward(0.3)\n" };
    const t = await open("tool", { query: spec(lab) });
    const mine = t.lab.locator("[data-toolbox-function=forward]");
    same(await drawer(t), ["forward course 3.2: Using the course's forward(). Yours from 3.2 isn't finished yet."], "before any edit");
    await mine.locator("[data-toolbox-edit]").click();
    // Other labs import it by name: a version without the function cannot be saved.
    await t.setCode("def backward(metres):\n    robot.stop()\n");
    await mine.locator("[data-toolbox-save]").click();
    same([await mine.getByRole("alert").innerText(), await stored(t)], ["Keep a function called forward in here. Labs import it by that name.", null], "saving without the function");
    await t.setCode('def forward(metres):\n    print("edited", metres)\n    robot.wheels(0.5, 0.5)\n    sleep(metres / 0.25)\n    robot.stop()\n');
    await mine.locator("[data-toolbox-save]").click();
    same(await drawer(t), ["forward own 3.2: The course's version from 3.2, with your changes."], "after the edit");
    await t.runToEnd();
    let text = await t.consoleText();
    check(text.includes("edited 0.3") && !text.includes("course's"), `the edited function did not run: ${text}`);
    // The edit is kept: another lab, opened afresh, has it.
    await reopen(t, { ...lab, starter: "from toolbox import forward\nforward(0.1)\n" });
    await t.runToEnd();
    check((await t.consoleText()).includes("edited 0.1"), "the edit did not last to the next lab");
    await t.lab.locator("[data-lab-file=toolbox]").click();
    await mine.locator("[data-toolbox-edit]").click();
    await mine.locator("[data-toolbox-undo]").click();
    same([await drawer(t), await stored(t)], [["forward course 3.2: Using the course's forward(). Yours from 3.2 isn't finished yet."], null], "after undoing the edit");
    await t.close();

    // On a phone the functions can be read, not changed.
    const phone = await open("tool", { query: spec(lab), width: 390, height: 844, context: { hasTouch: true, isMobile: true } });
    same((await drawer(phone)).length, 1, "the drawer on a phone");
    same(await phone.lab.locator("[data-toolbox-edit]").count(), 0, "Edit buttons on a phone");
    check((await phone.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, "the drawer makes the page wider than the phone");
    return phone;
  },

  "toolbox: which forward() a batch gets depends on its lesson (lesson 3.4 opens with the timed one)": async () => {
    const props = { scene: "pad-strip", program: { type: "python", code: "from toolbox import forward\nforward(0.5)" }, variants: [{ label: "Empty" }, { label: "Loaded", payload: true }], show: { ruler: true, distances: true } };
    const metres = async (t) => (await t.lanes()).map((lane) => Number(lane.distance.replace(/[^0-9.]/g, "")));
    let t = await batch(props, { spec: { lesson: "3.4" } });
    await t.runToEnd();
    let [empty, loaded] = await metres(t);
    // The chapter's own numbers: by the clock the empty rover reaches the pad and the loaded one stops 9 cm short.
    check(Math.abs(empty - 0.5) <= 0.011 && Math.abs(loaded - 0.41) <= 0.011, `by the clock: empty ${empty} m, loaded ${loaded} m`);
    measured["toolbox: the course's timed forward(0.5), empty and loaded"] = `${empty} m and ${loaded} m`;
    await t.close();
    t = await batch(props, { spec: { lesson: "3.5" } });
    await t.runToEnd();
    [empty, loaded] = await metres(t);
    check(Math.abs(empty - 0.5) <= 0.011 && Math.abs(loaded - 0.5) <= 0.011, `by counting ticks: empty ${empty} m, loaded ${loaded} m`);
    measured["toolbox: the course's tick-counting forward(0.5), empty and loaded"] = `${empty} m and ${loaded} m`;
    return t;
  },

  /* ---------------------------------------------------------------------- */
  /*  Drawing a shape: the pen and the trail-near check                      */
  /* ---------------------------------------------------------------------- */

  "trail-near logic: the line has to cover the outline, stay on it and close": () => {
    const circle = { type: "trail-near", shape: POST_CIRCLE, closed: true, tolerance: 0.08 };
    const judge = (spec, facts) => evaluateCheck(spec, 0, facts, resolveScene("rover", "open-floor"));
    same(describeCheck(circle).label, "Draw the outline, within 8 cm", "the label");
    // Once round the post from (0, -0.5), the way lesson 3.1's rover goes.
    let got = judge(circle, drawnFacts(arc(0, 0, 0.5, -Math.PI / 2, 2 * Math.PI)));
    same([got.pass, got.message, got.outline.closed, got.outline.points.length], [true, "Within 2 mm of the outline all the way, and it ended where it started.", true, 36], "the whole circle");
    // 0.5 / 0.25 the wrong way round: a tight circle beside the start that never goes round the post.
    const tight = drawnFacts(arc(0, -0.375, 0.125, -Math.PI / 2, 2 * Math.PI));
    got = judge(circle, tight);
    same([got.pass, got.message], [false, "Part of the outline was never drawn. Your line stayed 0.75 m away from it."], "a tight circle");
    got = judge({ ...circle, messages: { missed: "Your line never went round the post: the far side of the circle was {distance} from it." } }, tight);
    same(got.message, "Your line never went round the post: the far side of the circle was 0.75 m from it.", "the lesson's own sentence");
    // The right circle, stopped before it closes: only the ending is wrong.
    got = judge(circle, drawnFacts(arc(0, 0, 0.5, -Math.PI / 2, 2 * Math.PI - 0.28)));
    same([got.pass, got.message], [false, "It ended 0.14 m from where it started."], "a circle that stops short");
    // Without `closed` there is no ending to miss: the same line covers the open outline to within the tolerance.
    same(judge({ ...circle, closed: false }, drawnFacts(arc(0, 0, 0.5, -Math.PI / 2, 2 * Math.PI - 0.28))).pass, true, "the same line against an outline that is not closed");
    // Sitting still, and half the shape.
    got = judge(circle, drawnFacts([[0, -0.5], [0, -0.5], [0, -0.5]]));
    same([got.pass, got.message], [false, "Part of the outline was never drawn. Your line stayed 1.00 m away from it."], "sitting still");
    const square = { type: "trail-near", shape: UNIT_SQUARE, closed: true, tolerance: 0.05 };
    got = judge(square, drawnFacts(along([UNIT_SQUARE[0], UNIT_SQUARE[1], UNIT_SQUARE[2]])));
    same([got.pass, got.message], [false, "Part of the outline was never drawn. Your line stayed 1.00 m away from it."], "two sides of a square");
    same(judge(square, drawnFacts(along([...UNIT_SQUARE, UNIT_SQUARE[0]]))).pass, true, "the whole square");
    // One corner cut wide: the line leaves the outline, and the check says how far and when.
    const wide = along([UNIT_SQUARE[0], UNIT_SQUARE[1], [0.7, 0], UNIT_SQUARE[2], UNIT_SQUARE[3], UNIT_SQUARE[0]]);
    got = judge(square, drawnFacts(wide));
    const worst = wide.findIndex((p) => p[0] === 0.7 && p[1] === 0) * 0.01;
    same([got.pass, got.message], [false, `Your line is 0.20 m from the outline at ${worst.toFixed(1)} s.`], "a corner cut wide");
    check(got.at > 5 && got.at < worst, `the check should be decided when the line first leaves the outline, not at ${got.at} s`);
    // One sentence of the lesson's for every way of failing.
    same(judge({ ...square, fail: "That is not the square." }, drawnFacts(wide)).message, "That is not the square.", "a check's own fail text");

    // The learner's own corners are measured from where the rover starts, along the way it faces.
    const yours = { type: "trail-near", shape: { variable: "corners" }, closed: true, tolerance: 0.1 };
    const turned = (p) => [-1.2 + p[0] * Math.cos(0.5) - p[1] * Math.sin(0.5), -1.2 + p[0] * Math.sin(0.5) + p[1] * Math.cos(0.5)];
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const shape = () => ({ points: corners });
    got = judge(yours, drawnFacts(along([...corners, corners[0]].map(turned)), { heading: 0.5, shape }));
    same([got.pass, describeCheck(yours).label], [true, "Draw your outline, within 10 cm"], "the learner's square, from a turned start");
    check(got.outline.points.every((p, i) => Math.hypot(p[0] - turned(corners[i])[0], p[1] - turned(corners[i])[1]) < 1e-9), "the outline handed to the picture is not in the room's coordinates");
    same(judge({ ...yours, frame: "world" }, drawnFacts(along([...corners, corners[0]].map(turned)), { heading: 0.5, shape })).pass, false, "the same corners read as room coordinates");
    got = judge(yours, drawnFacts(along([[0, 0], [1, 0], [1.4, 0.8], [0, 1], [0, 0]].map(turned)), { heading: 0.5, shape }));
    check(!got.pass && /^Your line is 0\.\d\d m from your outline at \d+\.\d s\.$/.test(got.message), `a line off the learner's outline: ${got.message}`);
    // A list that is missing or malformed is the learner's to fix, in the words Python gave.
    got = judge({ ...yours, fail: "Not your shape." }, drawnFacts(along(corners), { shape: () => ({ error: "Your program has no list called `corners`." }) }));
    same([got.pass, got.message], [false, "Your program has no list called `corners`."], "a missing list");
  },

  "checks: stopped-in says pad, measures centre to centre, and carries a lesson's own words": () => {
    const strip = resolveScene("rover", "pad-strip");
    const at = (x, changes = {}) => {
      const facts = drawnFacts([[0, 0], [x, 0]]);
      return { ...facts, rover: { ...facts.rover, ...changes } };
    };
    const judge = (spec, facts) => evaluateCheck(spec, 0, facts, strip);
    const spot = { type: "stopped-in", goal: "A" };
    same(describeCheck(spot, strip).label, "Stop on pad A", "the label");
    // Pad A is 0.5 m ahead and 5 cm in radius. A stop 0.25 m short is 25 cm from it, not "20 cm outside".
    same(judge(spot, at(0.25)).message, "The rover ended 25 cm from the centre of pad A. It has to end within 5 cm.", "a miss");
    // A near miss does not read as no miss at all.
    same(judge(spot, at(0.553)).message, "The rover ended 5.3 cm from the centre of pad A. It has to end within 5 cm.", "a near miss");
    same(judge(spot, at(0.7, { reached: [{ id: "A", t: 1 }] })).message, "The rover drove over pad A and ended 20 cm from its centre. The limit is 5 cm.", "an overshoot");
    same(judge(spot, at(0.51, { commandedStop: false })).message, "The rover was on pad A but still driving when the program ended. Finish with robot.stop().", "still driving");
    const hit = judge(spot, at(0.52));
    same([hit.pass, hit.message], [true, "Stopped 2 cm from the centre of pad A."], "a hit");
    // A lesson's own words replace the failure text, and only the failure text.
    const worded = { ...spot, fail: "Not on the pad yet. Change the number in `sleep()`." };
    same(judge(worded, at(0.25)).message, worded.fail, "the lesson's words on a miss");
    same(judge(worded, at(0.52)).message, "Stopped 2 cm from the centre of pad A.", "the lesson's words on a hit");
    // A pad with a word on it.
    const dock = resolveScene("rover", "dock-wall");
    const docking = { ...at(0), rover: { ...at(0).rover, goals: dock.world.goals } };
    same(describeCheck({ type: "stopped-in", goal: "dock" }, dock).label, "Stop on the “Dock” pad", "a named pad's label");
    // Under that label the message can say "the pad", which keeps it to one line.
    same(evaluateCheck({ type: "stopped-in", goal: "dock" }, 0, docking, dock).message, "The rover ended 21 cm from the centre of the pad. It has to end within 5 cm.", "a named pad's miss");
  },

  "trail-near: the lab draws the pen line and the outline, and lesson 3.1's circle comes out as the chapter says": async () => {
    const room = { title: "Circle round a post", bounds: { minX: -1.2, maxX: 1.2, minY: -1.2, maxY: 1.2 }, walled: true, obstacles: [{ kind: "circle", x: 0, y: 0, r: 0.05 }], start: { x: 0, y: -0.5, theta: 0 }, pen: true };
    const checks = [
      { type: "trail-near", shape: POST_CIRCLE, closed: true, tolerance: 0.08, messages: { missed: "Your line never went round the post: the far side of the circle was {distance} from it." } },
      { type: "no-collisions" },
    ];
    const lap = (rate, seconds) => `robot.drive(0.25, ${rate})\nsleep(${seconds})\nrobot.stop()\n`;
    const t = await open("pen", { query: spec({ kind: "rover", scene: room, maxTime: 15, checks, starter: lap(0.5, 12.6) }) });
    same([await t.lab.locator("[data-lab-outline]").count(), await t.lab.locator("[data-lab-pen]").count()], [0, 0], "before a run there is no outline and no line");
    let result = await t.runToEnd();
    check(result.passed, `the reference circle did not pass: ${JSON.stringify(result.checks)}`);
    // A line this close is said in millimetres: "Within 0 cm" told the learner nothing.
    const said = /^Within (\d+) (mm|cm) of the outline all the way, and it ended (?:(\d+) (mm|cm) from )?where it started\.$/.exec(result.checks[0].message);
    check(said && (said[3] === undefined || Number(said[3]) * (said[4] === "cm" ? 10 : 1) <= 20) && !result.checks[0].message.includes(" 0 "), `the reference should end about 1 cm from its start: ${result.checks[0].message}`);
    measured["trail-near: lesson 3.1's reference circle"] = result.checks[0].message;
    // The outline is paint on the floor in the colour of plans; the pen line is ink, and as long as the lap.
    same(await t.lab.locator("[data-lab-outline]").getAttribute("data-lab-outline"), "36", "the outline in the picture");
    const ink = await t.lab.locator("[data-lab-pen] path").evaluate((path) => ({ length: path.getTotalLength(), stroke: path.getAttribute("stroke"), dash: path.getAttribute("stroke-dasharray") }));
    const paint = await t.lab.locator("[data-lab-outline] path").evaluate((path) => ({ length: path.getTotalLength(), stroke: path.getAttribute("stroke"), dash: path.getAttribute("stroke-dasharray") }));
    check(Math.abs(ink.length - paint.length) / paint.length < 0.03, `the pen line is ${ink.length.toFixed(0)} px long and the outline ${paint.length.toFixed(0)} px`);
    same([ink.stroke, paint.stroke, ink.dash, paint.dash], ["var(--ink)", "var(--violet)", null, null], "how the two lines are drawn");

    await t.setCode(lap(2, 12.6));
    result = await t.runToEnd();
    same([result.passed, result.checks[0].message], [false, "Your line never went round the post: the far side of the circle was 0.75 m from it."], "dividing the wrong way round");
    await t.setCode(lap(0.5, 12));
    result = await t.runToEnd();
    // 12 s at 0.5 rad/s is 6.0 rad, 0.28 rad short of a lap: 0.14 m by the arithmetic, a little more with the motors' lag.
    check(!result.passed && /^It ended 0\.1[45] m from where it started\.$/.test(result.checks[0].message), `stopping short of a full lap: ${result.checks[0].message}`);
    measured["trail-near: lesson 3.1's circle with sleep(12)"] = result.checks[0].message;
    same(await t.lab.locator("[data-check-message]").first().innerText(), result.checks[0].message, "the check's row");
    return t;
  },

  "trail-near: the learner's own corners are the outline, and a list that is not there is said plainly": async () => {
    const floor = { title: "Drawing floor", bounds: { minX: -1.5, maxX: 1.5, minY: -1.5, maxY: 1.5 }, walled: true, start: { x: -1.2, y: -1.2, theta: 0 } };
    const program = (corners) => `from toolbox import forward, turn\n\n${corners}\nfor side in range(4):\n    forward(1.0)\n    turn(90)\n`;
    const lab = { kind: "rover", scene: floor, pen: true, maxTime: 60, lesson: "3.6", toolbox: ["forward", "turn"], checks: [{ type: "trail-near", shape: { variable: "corners" }, closed: true, tolerance: 0.15 }] };
    const t = await open("pen", { query: spec({ ...lab, starter: program("corners = [(0, 0), (1.0, 0), (1.0, 1.0), (0, 1.0)]") }) });
    let result = await t.runToEnd();
    check(result.passed, `the square did not pass: ${result.checks[0]?.message}`);
    measured["trail-near: a 1 m square with the course's tick-counting forward() and turn()"] = result.checks[0].message;
    // The outline is drawn where the learner's numbers put it: from the rover's start, 1 m each way.
    const box = await t.lab.locator("[data-lab-outline] path").evaluate((path) => {
      const b = path.getBBox();
      return b.width / b.height;
    });
    check(Math.abs(box - 1) < 0.02, `the outline in the picture is not square: ${box}`);
    await t.setCode(program("corners = [(0, 0), (1.0, 0), (1.0, 0.5), (0, 0.5)]"));
    result = await t.runToEnd();
    check(!result.passed && /^Your line is 0\.[45]\d m from your outline at \d+\.\d s\.$/.test(result.checks[0].message), `a square driven round a flatter outline: ${result.checks[0].message}`);
    await t.setCode(program("points = [(0, 0), (1.0, 0), (1.0, 1.0), (0, 1.0)]"));
    result = await t.runToEnd();
    same(result.checks[0].message, "Your program has no list called `corners`. Write your corners as `corners = [(0, 0), (1, 0), (1, 1)]`.", "a list under another name");
    await t.setCode(program("corners = [0, 0, 1, 0, 1, 1]"));
    result = await t.runToEnd();
    same(result.checks[0].message, "`corners` should be a list of (x, y) pairs, like `[(0, 0), (1, 0), (1, 1)]`.", "numbers that are not pairs");
    return t;
  },

  /* ---------------------------------------------------------------------- */
  /*  Chapter 4's rooms, and the sensor in the picture                       */
  /* ---------------------------------------------------------------------- */

  "course scenes: chapter 4's rooms measure what the chapter says": () => {
    /** The rover of a scene, standing at its start with no noise. */
    const quiet = (name, changes = {}) => {
      const scene = resolveScene("rover", name);
      return { scene, rover: new Rover(scene.world, { ...roverParams(scene), rangeOutliers: undefined, ...changes }) };
    };
    const reads = (name, changes) => quiet(name, changes).rover.range();
    const close = (got, wanted, what, tolerance = 0.006) => check(Math.abs(got - wanted) <= tolerance, `${what}: ${got.toFixed(3)} m, wanted ${wanted} m`);
    for (const name of ["wall-1m", "outlier-corridor", "scan-room", "glass-door", "one-box", "dock-wall", "moving-box", "angled-wall"]) {
      const params = roverParams(resolveScene("rover", name));
      same([params.rangeModel, params.rangeRate], ["sonar", 20], `${name}: the distance sensor`);
    }
    close(reads("wall-1m"), 1.0, "wall-1m, front to wall");
    close(reads("outlier-corridor"), 1.5, "outlier-corridor, front to wall");
    close(reads("dock-wall"), 1.31, "dock-wall, front to wall");
    close(reads("moving-box"), 1.0, "moving-box, front to box");
    close(reads("glass-door"), 0.8, "glass-door, the sonar off the glass");
    // Sound glances off a wall met at a slant, so the sonar reads its maximum. One ray down the middle would not.
    close(reads("angled-wall"), 2.0, "angled-wall, the sonar");
    close(reads("angled-wall", { rangeModel: "ray" }), 1.11, "angled-wall, along the rover's path", 0.02);
    same(roverParams(resolveScene("rover", "outlier-corridor")).rangeOutliers, { short: 0.03, dropout: 0.03 }, "outlier-corridor's glitches");
    same(roverParams(resolveScene("rover", "encoder-corridor")).rangeModel, undefined, "encoder-corridor has the plain sensor until a lesson asks for sonar");

    // The scan room: the doorway is to the rover's right, where the readings are long between short ones.
    let scan = quiet("scan-room").rover.scan();
    same(scan.length, 36, "scan-room: readings in a scan");
    for (const i of [26, 27, 28]) close(scan[i], 1.5, `scan-room: scan[${i}], through the doorway`, 0.03);
    for (const i of [25, 29]) close(scan[i], 0.93, `scan-room: scan[${i}], the wall beside the doorway`, 0.03);
    // Glass: the scanner's light goes through to the far wall, 1.5 m away, while the sonar above read 0.80 m.
    close(quiet("glass-door").rover.scan()[0], 1.5, "glass-door: scan[0]", 0.02);
    // One box fills three readings: its bearing and 10° either side.
    for (const [name, bearing] of [["one-box", 40], ["one-box-160", 160], ["one-box-290", 290]]) {
      const { scene, rover } = quiet(name);
      scan = rover.scan();
      const short = scan.map((d, i) => (d < 0.55 ? i : -1)).filter((i) => i >= 0);
      same(short, [bearing / 10 - 1, bearing / 10, bearing / 10 + 1], `${name}: the readings the box fills`);
      close(scan[bearing / 10], 0.45, `${name}: the box's near face`, 0.01);
      const [safe] = scene.world.goals;
      close(Math.hypot(safe.x, safe.y), 0.5, `${name}: the safe spot`, 0.01);
      check(safe.x * Math.cos((bearing * Math.PI) / 180) + safe.y * Math.sin((bearing * Math.PI) / 180) < -0.49, `${name}: the safe spot is not on the far side from the box`);
    }

    // The long corridor: driving straight ahead, the 1% fast right wheel takes the rover into the left wall after 2.9 m.
    const { scene: corridor, rover } = quiet("encoder-corridor");
    const drifting = new Rover(corridor.world, roverParams(corridor), corridor.noise);
    drifting.setWheels(0.5, 0.5);
    let steps = 0;
    while (!drifting.bumper && steps < 3000) {
      drifting.step(0.01);
      steps += 1;
    }
    close(drifting.pose.x - corridor.world.start.x, 2.9, "encoder-corridor: how far along it touches the wall", 0.08);
    check(drifting.pose.y > 0.25, `encoder-corridor: it should drift left, and is at y = ${drifting.pose.y.toFixed(2)}`);
    measured["encoder-corridor: forward at half speed touches the left wall after"] = `${(drifting.pose.x - corridor.world.start.x).toFixed(2)} m`;
    same(rover.pose.theta, 0, "encoder-corridor: the start heading");
    const down = resolveScene("rover", "facing-down");
    same([down.world.start.theta, down.world.goals[0].x < 0], [-Math.PI / 2, true], "facing-down: the start and the pad");
  },

  "sensor in the picture: the beam and Range show only for a program that reads the sensor": async () => {
    const quiet = "robot.wheels(0.5, 0.5)\nsleep(1)\nrobot.stop()\n";
    const looks = "while robot.range() > 0.3:\n    robot.wheels(0.5, 0.5)\n    sleep(0.05)\nrobot.stop()\n";
    const picture = async (t) => ({
      beam: await t.lab.locator("[data-lab-beam]").count(),
      cone: await t.lab.locator("[data-lab-cone]").count(),
      values: await t.lab.locator("[data-lab-values]").innerText(),
    });
    // Lesson 1.4's kind of program: nothing reads a sensor, so nothing about sensors is drawn.
    let t = await open("sensors", { query: spec({ kind: "rover", scene: "pad-strip", maxTime: 10, starter: quiet }) });
    same(await picture(t), { beam: 0, cone: 0, values: "" }, "a program that reads nothing");
    await t.runToEnd();
    same(await picture(t), { beam: 0, cone: 0, values: "" }, "after it has run");
    // Typing the call is enough: the picture answers before the run.
    await t.setCode(looks);
    await t.until(() => document.querySelector("[data-lab-beam]"), null, 5_000, "the beam to appear for a program that reads the range");
    let now = await picture(t);
    check(now.beam === 1 && /^Range\s*max$/.test(now.values.trim()), `once the program reads the range: ${JSON.stringify(now)}`);
    same(await t.lab.locator("[data-lab-beam] [stroke-dasharray], [data-lab-beam][stroke-dasharray]").count(), 0, "broken lines in the beam");
    // Heading is a number only a program that asks for it needs to see. It counts from the start, like the gyro.
    await t.setCode(`${quiet}print(robot.heading())\n`);
    await t.until(() => document.querySelector("[data-lab-values]")?.textContent.includes("Heading"), null, 5_000, "the Heading readout");
    check(/^Heading\s*0\.00\s*rad$/.test((await picture(t)).values.trim()), `the readouts of a program that reads the gyro: ${(await picture(t)).values}`);
    // A call the lab cannot see in the text still counts once the program has made it.
    await t.setCode(`eyes = getattr(robot, "ran" + "ge")\nprint(eyes())\n${quiet}`);
    same((await picture(t)).beam, 0, "a hidden call, before the run");
    await t.runToEnd();
    now = await picture(t);
    check(now.beam === 1 && /^Range/.test(now.values.trim()), `a hidden call, after the run: ${JSON.stringify(now)}`);
    await t.close();

    // A lesson can settle it either way.
    t = await open("sensors", { query: spec({ kind: "rover", scene: "pad-strip", maxTime: 10, starter: quiet, show: { range: true, heading: true } }) });
    now = await picture(t);
    check(now.beam === 1 && now.values.includes("Heading") && now.values.includes("Range"), `a lab that asks for both: ${JSON.stringify(now)}`);
    await t.close();
    t = await open("sensors", { query: spec({ kind: "rover", scene: "pad-strip", maxTime: 10, starter: looks, show: { range: false } }) });
    same(await picture(t), { beam: 0, cone: 0, values: "" }, "a lab that hides the sensor");
    return t;
  },

  "sensor in the picture: a sonar is drawn as its cone, and the glitchy corridor glitches": async () => {
    const stop = "while robot.range() > 0.3:\n    robot.wheels(0.5, 0.5)\n    sleep(0.05)\nrobot.stop()\n";
    let t = await open("sonar", { query: spec({ kind: "rover", scene: "wall-1m", maxTime: 10, starter: "for i in range(5):\n    print(round(robot.range(), 2))\n    sleep(0.05)\n" }) });
    // Before the run: the cone from where the rover stands, an echo coming back off the wall.
    same([await t.lab.locator("[data-lab-cone]").getAttribute("data-lab-cone"), await t.lab.locator("[data-lab-beam]").count()], ["echo", 0], "a sonar's picture");
    const size = (node) => {
      const box = node.getBBox();
      return { width: Math.round(box.width), height: Math.round(box.height) };
    };
    const cone = await t.lab.locator("[data-lab-cone]").first().evaluate(size);
    const room = await t.lab.locator("[data-lab-viewport] svg").first().evaluate(size);
    check(cone.width > room.width * 0.4 && cone.height > 10, `the cone should reach the wall a metre off: ${JSON.stringify(cone)}`);
    await t.runToEnd();
    const readings = (await t.consoleText()).split("\n").filter((line) => /^[01]\.\d+$/.test(line.trim()) && Number(line) > 0.5).map(Number);
    check(readings.length === 5 && readings.every((reading) => Math.abs(reading - 1) <= 0.05) && new Set(readings).size > 1, `five noisy readings of a wall 1 m off: ${JSON.stringify(readings)}`);
    await t.close();

    // The slanted wall sends nothing back: the cone is there, with no echo line in it, and the readout says max.
    t = await open("sonar", { query: spec({ kind: "rover", scene: "angled-wall", maxTime: 10, starter: stop }) });
    same(await t.lab.locator("[data-lab-cone]").getAttribute("data-lab-cone"), "silent", "the cone facing a slanted wall");
    check(/Range\s*max/.test(await t.lab.locator("[data-lab-values]").innerText()), "the readout facing a slanted wall");
    await t.close();

    // The 1.5 stop loop in the glitchy corridor: with glitches off every seed stops by the wall; with them on, most stop early.
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const start = resolveScene("rover", "outlier-corridor").world.start.x;
    const corridor = (rover) =>
      spec({
        kind: "rover",
        scene: "outlier-corridor",
        maxTime: 12,
        starter: stop,
        variants: seeds.map((seed) => ({ label: `Seed ${seed}`, seed, ...(rover ? { rover } : {}) })),
        checks: [{ type: "trace", signal: "x", stat: "final", min: start + 1 }],
      });
    /** How far the rover's front is from the wall when each case is over. Its front starts 1.5 m away. */
    const gaps = async (query) => {
      const lab = await open("sonar", { query });
      await lab.runToEnd(120_000);
      const messages = await lab.page.evaluate(() => window.__labResults.at(-1).variants.map((one) => one.checks[0]?.message ?? one.status));
      const where = (message) => Number((/ is ([-−]?\d+(?:\.\d+)?)/.exec(message)?.[1] ?? message).replace("−", "-"));
      return { lab, gaps: messages.map((message) => Number((1.5 - (where(message) - start)).toFixed(2))) };
    };
    let run = await gaps(corridor({ rangeOutliers: { short: 0, dropout: 0 } }));
    const steady = run.gaps;
    check(steady.every((gap) => gap > 0.2 && gap < 0.32), `without glitches every seed should stop just inside 0.3 m: ${JSON.stringify(steady)}`);
    await run.lab.close();
    run = await gaps(corridor());
    const early = run.gaps.filter((gap) => gap > 0.6).length;
    check(early >= 8, `with glitches on, most seeds should stop well short of the wall: ${JSON.stringify(run.gaps)}`);
    measured["outlier-corridor: m from the wall at the stop, seeds 1 to 10, glitches off"] = steady.join(" ");
    measured["outlier-corridor: m from the wall at the stop, seeds 1 to 10, glitches on"] = run.gaps.join(" ");
    return run.lab;
  },

  /* ---------------------------------------------------------------------- */
  /*  Many runs of one program: the arithmetic, without a browser            */
  /* ---------------------------------------------------------------------- */

  "batch logic: the copies are the same every time, and each is a little different": () => {
    const floor = resolveScene("rover", "open-floor");
    const options = { count: 20, vary: { wheelBias: 0.01, maxWheelSpeed: 0.05, start: [0.01, 0.02] }, seed: 7 };
    const copies = batchCopies(floor, options);
    same(JSON.stringify(copies), JSON.stringify(batchCopies(floor, options)), "the same options twice");
    same(copies.map((copy) => copy.seed), Array.from({ length: 20 }, (_, i) => 7 + i), "seeds");
    same(copies.slice(0, 2).map((copy) => copy.label), ["Rover 1", "Rover 2"], "labels");
    const biases = copies.map((copy) => copy.noise.wheelBias);
    check(new Set(biases).size === 20, "two copies drew the same wheel bias");
    check(biases.every((bias) => Math.abs(bias) <= 0.02 + 1e-12), `a wheel bias is more than two standard deviations out: ${Math.max(...biases.map(Math.abs))}`);
    check(biases.some((bias) => bias > 0) && biases.some((bias) => bias < 0), "every wheel bias has the same sign");
    const starts = copies.map((copy) => copy.scene.world.start);
    check(starts.every((start) => Math.abs(start.x - floor.world.start.x) <= 0.02 + 1e-12 && Math.abs(start.theta - floor.world.start.theta) <= 0.04 + 1e-12), "a start pose is more than two standard deviations out");
    check(new Set(copies.map((copy) => copy.scene.rover.maxWheelSpeed)).size === 20, "the top speeds are not all different");
    check(JSON.stringify(batchCopies(floor, { ...options, seed: 8 })[0]) !== JSON.stringify(copies[0]), "another seed gave the same first copy");
    // Without vary, a copy is the scene itself.
    same(batchCopies(floor, { count: 2 }).map((copy) => [copy.seed, copy.scene === floor]), [[1, true], [2, true]], "plain copies");

    const pads = batchCopies(resolveScene("rover", "pad-strip"), { variants: [{ label: "Empty" }, { label: "Loaded", payload: true }, { label: "Again", seed: 40 }] });
    same(pads.map((copy) => [copy.label, copy.seed, copy.scene.payload === true]), [["Empty", 1, false], ["Loaded", 2, true], ["Again", 40, false]], "variants");
    for (const count of [0, 1.5, BATCH_LIMIT + 1]) {
      let said = "";
      try {
        batchCopies(floor, { count });
      } catch (error) {
        said = error.message;
      }
      check(said.includes(`Give a whole number from 1 to ${BATCH_LIMIT}`), `count ${count} was accepted, or refused with: "${said}"`);
    }
  },

  "batch logic: a timed program ends where the lessons say it does": () => {
    const half = { type: "timed", steps: [[0.5, 0.5, 2]] };
    // Lesson 2.1: the same two seconds, empty and with the package on board.
    const strip = resolveScene("rover", "pad-strip");
    const [empty, loaded] = runBehaviour(batchCopies(strip, { variants: [{ label: "Empty" }, { label: "Loaded", payload: true }] }), half);
    same(verdictOf(empty), { tone: "green", text: "On the pad", at: empty.duration }, "the empty rover");
    same([verdictOf(loaded).text, verdictOf(loaded, "cm").text, verdictOf(loaded).tone], ["0.10 m short", "10 cm short", "ink"], "the loaded rover");
    check(Math.abs(empty.distance - 0.5) < 0.01 && Math.abs(loaded.distance - 0.4) < 0.01, `distances: ${empty.distance}, ${loaded.distance}`);
    check(empty.duration > 2 && empty.duration < 2.5, `the run should end when the rover has come to rest, and lasted ${empty.duration} s`);
    // Lesson 1.5: half speed for four seconds in three corridors, with a pad 0.30 m short of each wall.
    const walls = runBehaviour(batchCopies(resolveScene("rover", "wall-corridor"), { variants: WALL_LANES }), { type: "timed", steps: [[0.5, 0.5, 4]] });
    same(walls.map((track) => verdictOf(track).text), ["0.30 m past", "0.10 m short", "0.50 m short"], "three walls");
    const total = summarize(walls, null);
    same([total.count, total.onPad, total.contact, total.errors, Number.isNaN(total.worstMiss)], [3, 0, 0, 0, true], "the three walls added up");
    // Full speed into the near wall: contact, at the moment it happens.
    const [crash] = runBehaviour(batchCopies(resolveScene("rover", "wall-corridor-near")), { type: "timed", steps: [[1, 1, 4]] });
    same([verdictOf(crash).text, verdictOf(crash).tone], ["Contact", "red"], "driving into the wall");
    check(verdictOf(crash).at > 1.5 && verdictOf(crash).at < 3, `contact was at ${verdictOf(crash).at} s`);
    // A sideways miss is "off", not short or past: the right distance, pointed 0.3 rad to one side.
    const [aside] = runBehaviour(batchCopies(resolveScene("rover", { base: "pad-strip", start: { ...strip.world.start, theta: 0.3 } })), half);
    same(verdictOf(aside).text, "0.15 m off", "driving the right distance to one side of the pad");
  },

  "batch logic: spread, the circle round the end points, and lengths": () => {
    same(enclosingCircle([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 0.2 }]), { x: 1, y: 0, r: 1 }, "the circle round four points");
    same(enclosingCircle([{ x: 3, y: 4 }]), { x: 3, y: 4, r: 0 }, "the circle round one point");
    same([lengthText(0.2, "m"), lengthText(0.2, "cm"), lengthText(0.337, "cm")], ["0.20 m", "20 cm", "34 cm"], "lengths");
    const floor = resolveScene("rover", "open-floor");
    const tracks = runBehaviour(batchCopies(floor, { count: 12, vary: { wheelBias: 0.01, start: [0.01, 0.02] }, seed: 3 }), { type: "timed", steps: [[0.6, 0.6, 3]] });
    const start = floor.world.start;
    const total = summarize(tracks, { x: start.x, y: start.y });
    check(total.spread > 0.02 && total.spread < 0.5, `twelve rovers a little different ended ${total.spread} m apart`);
    check(Math.abs(total.circle.r * 2 - total.spread) < total.spread * 0.2, `the circle (r ${total.circle.r}) does not fit the spread (${total.spread})`);
    for (const end of total.ends) check(Math.hypot(end.x - total.circle.x, end.y - total.circle.y) <= total.circle.r + 1e-9, "an end point is outside the circle");
    check(total.worstMiss >= total.averageMiss && total.averageMiss > 0.8, `misses from the start: worst ${total.worstMiss}, average ${total.averageMiss}`);
    same(tracks.map((track) => endOf(track).x), runBehaviour(batchCopies(floor, { count: 12, vary: { wheelBias: 0.01, start: [0.01, 0.02] }, seed: 3 }), { type: "timed", steps: [[0.6, 0.6, 3]] }).map((track) => endOf(track).x), "the same batch twice");
    // Without differences between the copies, and without noise in the room, every run is the same run.
    check(summarize(runBehaviour(batchCopies(floor, { count: 5 }), { type: "timed", steps: [[0.6, 0.6, 3]] }), null).spread < 1e-9, "identical rovers ended in different places");
  },

  /* ---------------------------------------------------------------------- */
  /*  OrderAndRun                                                            */
  /* ---------------------------------------------------------------------- */

  "order and run: holds a lesson step until the program works, then opens it": async () => {
    const t = await puzzle(PAD_PUZZLE, { spec: { step: true } });
    same(await t.bar(), { label: "Continue", open: false }, "the lesson bar before anything ran");
    const first = await t.read();
    check(first.join() !== "0,1,2,3,4", "the lines started out in order");
    same([...first].sort(), [0, 1, 2, 3, 4], "the lines on show");
    // Wheels before the numbers they read: Python stops on line 1, and that tile is the one marked.
    await t.arrange([2, 3, 4, 0, 1]);
    let result = await t.runToEnd();
    same([result.status, result.error?.line], ["error", 1], "the run of a wrong order");
    same([await t.attr("solved"), await t.attr("misses")], ["false", "1"], "after a wrong order");
    check(/NameError on line 1/.test(await t.statusText()), `status: ${await t.statusText()}`);
    const marked = await t.root.locator("[data-order-lines] [role=listitem]").evaluateAll((tiles) => tiles.map((tile) => tile.className.includes("border-red")));
    same(marked, [true, false, false, false, false], "which tile is marked wrong");
    check(await t.root.locator("[data-order-error]").isVisible(), "the error is not explained under the picture");
    same((await t.bar()).open, false, "the lesson bar after a wrong order");
    // Moving a line takes the marks away: they were about the old arrangement.
    await t.arrange([0, 1, 2, 3, 4]);
    same(await t.root.locator("[data-order-lines] [role=listitem].border-red").count(), 0, "tiles still marked after moving");
    result = await t.runToEnd();
    same([result.status, result.passed], ["ok", true], "the run of the right order");
    same([await t.attr("solved"), await t.attr("misses")], ["true", "1"], "after the right order");
    check(/^Correct\. Finished in 3\.\d\d s\.$/.test((await t.statusText()).trim()), `status: ${await t.statusText()}`);
    await t.barOpens("the lesson bar to open once the puzzle is solved");
    await t.page.getByRole("button", { name: "Continue", exact: true }).click();
    await t.page.locator("[data-next-step]").waitFor({ timeout: 3_000 });
    return t;
  },

  "order and run: another order that passes the checks counts too": async () => {
    const t = await puzzle(PAD_PUZZLE, { spec: { step: true } });
    await t.arrange([1, 0, 2, 3, 4]);
    const result = await t.runToEnd();
    same([result.passed, await t.attr("solved")], [true, "true"], "the two numbers swapped");
    check((await t.statusText()).includes("That order works too"), `status: ${await t.statusText()}`);
    await t.barOpens();
    return t;
  },

  "order and run: without checks only the order as written opens the step": async () => {
    const t = await puzzle({ ...PAD_PUZZLE, checks: undefined }, { spec: { step: true } });
    await t.arrange([1, 0, 2, 3, 4]);
    let result = await t.runToEnd();
    same([result.status, await t.attr("solved"), await t.attr("misses")], ["ok", "false", "1"], "a program that runs, in another order");
    check((await t.statusText()).includes("Not yet"), `status: ${await t.statusText()}`);
    same((await t.bar()).open, false, "the lesson bar");
    await t.arrange([0, 1, 2, 3, 4]);
    result = await t.runToEnd();
    same([result.status, await t.attr("solved")], ["ok", "true"], "the order as written");
    await t.barOpens("the lesson bar to open once the puzzle is solved");
    return t;
  },

  "order and run: lines that do not belong go under the row, and three misses offer the order": async () => {
    const t = await puzzle({ ...PAD_PUZZLE, distractors: ["robot.wheels(-speed, -speed)", "sleep(1)"] });
    const first = await t.read();
    same([first.length, first.at(-1)], [8, -1], "every line starts above the row");
    check((await t.root.innerText()).includes("Lines below here are left out"), "the row is not named");
    check((await t.root.locator("[data-order-show]").count()) === 0, "Show the order was there from the start");
    for (let miss = 1; miss <= 3; miss++) {
      const result = await t.runToEnd();
      check(!result.passed, `the shuffled lines, extras included, passed: ${JSON.stringify(first)}`);
      same(await t.attr("misses"), String(miss), "misses");
    }
    await t.root.locator("[data-order-show]").click();
    same(await t.read(), [0, 1, 2, 3, 4, -1, 5, 6], "the order that was shown");
    same(await t.attr("solved"), "false", "showing the order must not solve the puzzle");
    const result = await t.runToEnd();
    same([result.passed, await t.attr("solved")], [true, "true"], "running the order that was shown");
    check(!result.code.includes("-speed") && result.code.split("\n").filter(Boolean).length === 5, `the lines under the row ran too:\n${result.code}`);
    check((await t.root.locator("[data-order-show]").count()) === 0, "Show the order stayed after the puzzle was solved");
    return t;
  },

  "order and run: fixed lines run before and after the tiles (the turn function of lesson 3.4)": async () => {
    const t = await puzzle({
      kind: "rover",
      scene: "open-floor",
      before: "rate = robot.MAX_SPEED / robot.WHEEL_BASE",
      lines: ["def turn(degrees):", "    robot.wheels(-0.5, 0.5)", "    sleep(degrees * 3.1416 / 180 / rate + 0.02)", "    robot.stop()"],
      after: "turn(90)",
      checks: [{ type: "final-heading", angle: 1.571, tolerance: 0.05 }],
      recorder: ["wheels", "heading"],
    });
    same(await t.root.locator("[data-order-fixed]").allInnerTexts().then((texts) => texts.map((text) => text.replace(/^\d+\s*/, "").trim())), ["rate = robot.MAX_SPEED / robot.WHEEL_BASE", "turn(90)"], "the fixed lines");
    // The body before the def line: the error is on the program's line 2, which is the first tile.
    await t.arrange([1, 0, 2, 3]);
    let result = await t.runToEnd();
    same([result.status, result.error?.line], ["error", 2], "an indented line with nothing above it");
    same(await t.root.locator("[data-order-lines] [role=listitem]").evaluateAll((tiles) => tiles.map((tile) => tile.className.includes("border-red"))), [true, false, false, false], "which tile is marked");
    await t.arrange([0, 1, 2, 3]);
    result = await t.runToEnd();
    same([result.passed, await t.attr("solved")], [true, "true"], "the function in order");
    same(result.code.trim().split("\n").length, 6, "lines in the program that ran");
    return t;
  },

  "order and run: on a phone the lines sit above the picture and nothing spills sideways": async () => {
    // The first line is longer than a tile on a phone is wide.
    const t = await puzzle({ ...PAD_PUZZLE, lines: ["speed = 0.5  # half of robot.MAX_SPEED, which is 0.25 m/s", ...PAD_LINES.slice(1)] }, { width: 390, height: 844, phone: true, spec: { step: true } });
    check((await t.overflow()) <= 0, `the page is ${await t.overflow()} px wider than the phone`);
    const lines = await t.root.locator("[data-order-lines]").boundingBox();
    const picture = await t.root.locator("[data-lab-viewport]").boundingBox();
    check(lines.y + lines.height <= picture.y + 1, "the picture is not below the lines");
    check(picture.width > 300 && picture.height > 120, `the picture is ${picture.width} by ${picture.height} px`);
    const handle = await t.root.locator("[data-order-lines] [role=listitem] button").first().boundingBox();
    check(handle.width >= 44 && handle.height >= 44, `a line's handle is ${handle.width} by ${handle.height} px`);
    const tile = await t.root.locator("[data-order-lines] [role=listitem]").first().boundingBox();
    check(tile.width <= 390 && tile.x >= 0, "a line is wider than the screen");
    // A line too long for its tile wraps inside it: none is cut off or has to be scrolled sideways.
    const cut = await t.root.locator("[data-order-lines] [role=listitem] > span:first-of-type").evaluateAll((spans) => spans.filter((span) => span.scrollWidth > span.clientWidth + 1).map((span) => span.textContent));
    same(cut, [], "lines cut off inside their tiles");
    await t.arrange([0, 1, 2, 3, 4]);
    await t.root.locator("[data-lab-run]").click();
    await t.until(() => document.querySelector("[data-order-run]").dataset.phase === "live", null, 40_000, "the run to start");
    // Pressing Run brings the picture into view, above the lesson bar.
    await t.until(
      () => {
        const box = document.querySelector("[data-lab-viewport]").getBoundingClientRect();
        return box.top >= 0 && box.bottom <= window.innerHeight;
      },
      null,
      3_000,
      "the picture to scroll into view",
    );
    await t.root.getByRole("button", { name: "Skip to the result" }).click();
    await t.until(() => document.querySelector("[data-order-run]").dataset.solved === "true", null, 10_000, "the puzzle to be solved");
    await t.barOpens();
    check((await t.overflow()) <= 0, `after the run the page is ${await t.overflow()} px wider than the phone`);
    return t;
  },

  "order and run: the example in the authoring doc is solved by the order it gives": async () => {
    const blocks = docBlocks("codelab.md", "OrderAndRun");
    check(blocks.length >= 1, "docs/authoring/codelab.md has no <OrderAndRun> example");
    let t;
    for (const [index, mdx] of blocks.entries()) {
      const { props, children } = tagProps(mdx, "OrderAndRun");
      check(children.length > 0, `example ${index + 1} has no question`);
      t = await puzzle({ ...props, text: children });
      const extras = (props.distractors ?? []).map((_, i) => props.lines.length + i);
      await t.arrange(extras.length ? [...props.lines.keys(), -1, ...extras] : [...props.lines.keys()]);
      const result = await t.runToEnd();
      check(result.passed && (await t.attr("solved")) === "true", `example ${index + 1} is not solved by its own order: ${await t.statusText()}`);
      check(!props.explain || (await t.root.innerText()).includes(props.explain), `example ${index + 1} does not show its explanation once solved`);
      if (index < blocks.length - 1) await t.close();
    }
    return t;
  },

  "order and run: a scene of the wrong kind says so instead of breaking": async () => {
    const t = await widget({ order: { kind: "rover", scene: "position-step", lines: ["sleep(1)", "robot.stop()"] } });
    const text = await t.root.innerText();
    check(text.includes("This puzzle is set up wrong") && text.includes('"position-step" is a motor scene'), `text: ${text}`);
    return t;
  },

  "lesson lab: gate=\"ran\" holds the step until a program has run to its end": async () => {
    const drive = "robot.wheels(0.5, 0.5)\nsleep(1)\nrobot.stop()\n";
    /** Press Run and wait until playback is over. */
    const runs = async (t) => {
      await t.page.evaluate(() => (window.__sawRun = false));
      await t.root.locator("[data-lab-run]").click();
      await t.until(
        () => {
          const lab = document.querySelector("[data-codelab]");
          if (lab.dataset.phase !== "ended") window.__sawRun = true;
          const skip = lab.querySelector('button[aria-label="Skip to the result"]:not(:disabled)');
          if (lab.dataset.phase === "live" && skip) skip.click();
          return window.__sawRun && lab.dataset.phase === "ended";
        },
        null,
        30_000,
        "the run to end",
      );
    };
    const type = async (t, code) => {
      await t.root.locator(".cm-content").click();
      await t.page.keyboard.press("ControlOrMeta+a");
      await t.root.locator(".cm-content").evaluate((node, text) => {
        const data = new DataTransfer();
        data.setData("text/plain", text);
        node.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      }, code);
    };
    // A lab to watch: read-only, no checks. By itself it would not hold the step.
    let t = await widget({ lessonLab: { id: "ran-gate", kind: "rover", scene: "pad-strip", readOnly: true, maxTime: 10, starter: drive, gate: "ran" }, step: true });
    same(await t.bar(), { label: "Continue", open: false }, "the lesson bar before the run");
    check((await t.page.locator("body").innerText()).includes("Run the program to continue."), "the lesson bar should say what it is waiting for");
    await runs(t);
    await t.barOpens("the bar to open once the program has run");
    await t.close();

    // A lab to try: a miss opens the step, an error does not.
    t = await widget({
      lessonLab: { id: "ran-gate-try", kind: "rover", scene: "pad-strip", maxTime: 10, starter: "robot.wheels(0.5, 0.5)\nsleep(1)\nrobot.stopp()\n", gate: "ran", hint: "Try it once to continue.", checks: [{ type: "stopped-in", goal: "B" }] },
      step: true,
    });
    check((await t.page.locator("body").innerText()).includes("Try it once to continue."), "the lesson bar should carry the lab's own hint");
    await runs(t);
    same((await t.bar()).open, false, "the lesson bar after a run that ended in an error");
    check((await t.root.innerText()).includes("AttributeError"), "the error should be on the page");
    // The program runs and misses pad B: that is a try, and the step opens.
    await type(t, drive);
    await runs(t);
    const said = await t.root.locator("[data-check-message]").first().innerText();
    check(said.includes("from the centre of pad B"), `the miss should be explained: ${said}`);
    await t.barOpens("the bar to open after a run that missed");
    return t;
  },

  /* ---------------------------------------------------------------------- */
  /*  BatchRunner                                                            */
  /* ---------------------------------------------------------------------- */

  "batch runner: three walls in lanes, and the lesson step waits for the runs (lesson 1.5)": async () => {
    const t = await batch({ scene: "wall-corridor", program: { type: "timed", steps: [[0.5, 0.5, 4]] }, variants: WALL_LANES, gate: "ran" }, { spec: { step: true } });
    same([await t.attr("batch"), await t.attr("phase"), await t.attr("runs")], ["lanes", "idle", "3"], "before the run");
    same(await t.lanes(), WALL_LANES.map((lane) => ({ label: lane.label, verdict: "", tone: "", distance: "" })), "the lanes before the run");
    same(await t.bar(), { label: "Continue", open: false }, "the lesson bar before the run");
    await t.button().click();
    await t.until(() => document.querySelector("[data-batch]").dataset.phase === "playing", null, 5_000, "playback to start");
    // Playback runs in real time by itself, and the step stays held while it does.
    await t.until(() => parseFloat(document.querySelector("[data-batch-clock]").textContent) > 0.3, null, 3_000, "the clock to move");
    same((await t.bar()).open, false, "the lesson bar while the runs play");
    check((await t.lanes()).every((lane) => lane.verdict === ""), "a lane showed how it ended before it ended");
    await t.root.getByRole("slider").focus();
    await t.page.keyboard.press("End");
    await t.until(() => document.querySelector("[data-batch]").dataset.phase === "done", null, 5_000, "the batch to be done");
    same((await t.lanes()).map((lane) => [lane.verdict, lane.tone]), [["0.30 m past", "ink"], ["0.10 m short", "ink"], ["0.50 m short", "ink"]], "how each lane ended");
    same(await t.message(), "0 of 3 ended on the pad.", "the sentence under the button");
    await t.barOpens("the lesson bar to open after the runs");
    check((await t.button().innerText()).includes("Run again"), `the button reads: ${await t.button().innerText()}`);
    // Scrubbing back takes the badges away again; the step stays open.
    await t.page.keyboard.press("Home");
    await t.until(() => [...document.querySelectorAll("[data-batch-lane]")].every((lane) => lane.dataset.verdict === ""), null, 3_000, "the badges to go when scrubbed back to the start");
    same((await t.bar()).open, true, "the lesson bar after scrubbing back");
    return t;
  },

  "batch runner: empty against loaded, with a ruler and distances (lesson 2.1)": async () => {
    const t = await batch({ scene: "pad-strip", program: { type: "timed", steps: [[0.5, 0.5, 2]] }, variants: [{ label: "Empty" }, { label: "Loaded", payload: true }], show: { ruler: true, distances: true } });
    same((await t.lanes()).map((lane) => lane.distance), ["Distance 0.00 m", "Distance 0.00 m"], "distances before the run");
    await t.runToEnd();
    same(await t.lanes(), [
      { label: "Empty", verdict: "On the pad", tone: "green", distance: "Distance 0.50 m" },
      { label: "Loaded", verdict: "0.10 m short", tone: "ink", distance: "Distance 0.40 m" },
    ], "the two lanes");
    same(await t.message(), "1 of 2 ended on the pad.", "the sentence under the button");
    const marks = await t.root.locator("[data-batch-lane]").first().locator("svg text").allTextContents();
    check(marks.includes("0") && marks.includes("0.5 m"), `the ruler's numbers: ${marks.join(", ")}`);
    // Each lane names itself and its result in the strip above its picture, not on the artwork.
    const strip = await t.root.locator("[data-batch-lane]").first().locator("[data-stage]").innerText();
    check(strip.includes("Empty") && strip.includes("On the pad"), `the first lane's stage reads: ${strip}`);
    return t;
  },

  "batch runner: runs the program of a code lab on the page, as it stands (lesson 1.4)": async () => {
    const t = await batch(
      { scene: "pad-strip", program: { lab: "pads" }, variants: [{ label: "Empty" }, { label: "Loaded", payload: true }], show: { distances: true } },
      { spec: { lab: { id: "pads", kind: "rover", scene: "pad-strip", starter: "robot.wheels(0.5, 0.5)\nsleep(2)\nrobot.stop()\n" }, probe: "pads" } },
    );
    same(await t.message(), "Runs the program from the code lab as it stands now.", "the sentence before the run");
    const probe = t.page.locator("[data-probe]");
    same([await probe.getAttribute("data-found"), await probe.getAttribute("data-code"), await probe.getAttribute("data-run-status")], ["true", "robot.wheels(0.5, 0.5)\nsleep(2)\nrobot.stop()\n", ""], "what another widget can read of the lab");
    measured["batch from a code lab: click to first frame (Python cold)"] = `${await t.runToEnd()} ms`;
    same((await t.lanes()).map((lane) => [lane.verdict, lane.distance]), [["On the pad", "Distance 0.50 m"], ["0.10 m short", "Distance 0.40 m"]], "the lab's program in two lanes");
    // The batch ran out of sight: the lab itself has not run, and has nothing recorded.
    same([await t.page.locator("[data-codelab]").getAttribute("data-phase"), await probe.getAttribute("data-run-status")], ["idle", ""], "the lab after the batch ran its program");

    // The learner edits the program: the next batch runs the new one, without the lab being run first.
    const editor = t.page.locator("[data-codelab] .cm-content:visible").first();
    await editor.click();
    await t.page.keyboard.press("ControlOrMeta+a");
    await editor.evaluate((node, text) => {
      const data = new DataTransfer();
      data.setData("text/plain", text);
      node.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    }, "robot.wheels(0.5, 0.5)\nsleep(3)\nrobot.stop()\n");
    await t.until(() => document.querySelector("[data-probe]").dataset.code.includes("sleep(3)"), null, 3_000, "the edit to reach other widgets");
    const warm = await t.runToEnd();
    measured["batch from a code lab: click to first frame (Python warm)"] = `${warm} ms`;
    const edited = await t.lanes();
    same(edited[0], { label: "Empty", verdict: "On the pad", tone: "green", distance: "Distance 0.75 m" }, "the empty rover with the edited program");
    // Three seconds with the package on board come to 0.6 m, which is where pad C is.
    check(edited[1].verdict === "On the pad" && /^Distance 0\.6[01] m$/.test(edited[1].distance), `the loaded rover with the edited program: ${JSON.stringify(edited[1])}`);

    // And the lab's own last run is there for other widgets once the lab has played it to the end.
    await t.page.locator("[data-codelab] [data-lab-run]").click();
    await t.until(
      () => {
        const lab = document.querySelector("[data-codelab]");
        const skip = lab.querySelector('button[aria-label="Skip to the result"]:not(:disabled)');
        if (lab.dataset.phase === "live" && skip) skip.click();
        return lab.dataset.phase === "ended";
      },
      null,
      30_000,
      "the lab's own run to end",
    );
    await t.until(() => document.querySelector("[data-probe]").dataset.runStatus === "ok", null, 3_000, "the lab's run to reach other widgets");
    same([await probe.getAttribute("data-run-takes"), (await probe.getAttribute("data-run-code")).includes("sleep(3)")], ["1", true], "the recorded run");
    check(Number(await probe.getAttribute("data-run-frames")) > 300 && Math.abs(Number(await probe.getAttribute("data-run-seconds")) - 3) < 0.2, `the recorded run: ${await probe.getAttribute("data-run-frames")} frames, ${await probe.getAttribute("data-run-seconds")} s`);
    return t;
  },

  "batch runner: a program with an error says so in every lane, in the lab's own words": async () => {
    const t = await batch(
      { scene: "pad-strip", program: { lab: "broken" }, variants: [{ label: "Empty" }, { label: "Loaded", payload: true }] },
      { spec: { lab: { id: "broken", kind: "rover", scene: "pad-strip", starter: "robot.wheels(0.5, 0.5)\nsleep(1)\nprint(distnce)\n" } } },
    );
    await t.runToEnd();
    same((await t.lanes()).map((lane) => [lane.verdict, lane.tone]), [["Stopped with an error", "red"], ["Stopped with an error", "red"]], "the lanes");
    same(await t.message(), "The program stopped with an error.", "the sentence under the button");
    const card = await t.root.locator("[data-batch-error]").innerText();
    check(/NameError/.test(card) && /line 3/.test(card) && /distnce/.test(card), `the error card: ${card}`);
    return t;
  },

  "batch runner: a lab that is not on the page, and too many lanes, are said in words": async () => {
    let t = await batch({ scene: "pad-strip", program: { lab: "nowhere" }, variants: [{ label: "One" }] });
    await t.until(() => document.querySelector("[data-batch-message]").textContent.includes("There is no code lab called"), null, 5_000, "the missing lab to be reported");
    same(await t.message(), 'There is no code lab called "nowhere" on this page.', "the sentence");
    check(await t.button().isDisabled(), "Run can be pressed with no program to run");
    await t.close();

    t = await widget({ batch: { scene: "pad-strip", program: { type: "timed", steps: [[0.5, 0.5, 1]] }, variants: ["A", "B", "C", "D", "E"].map((label) => ({ label })) } });
    const text = await t.root.innerText();
    check(text.includes("This batch of runs is set up wrong") && text.includes('Lanes show up to 4 runs side by side, and this asks for 5. Use layout="overlay"'), `text: ${text}`);
    return t;
  },

  "batch runner: twenty rovers overlaid, the same every time": async () => {
    const props = { layout: "overlay", scene: "open-floor", program: { type: "timed", steps: [[0.6, 0.6, 3]] }, count: 20, vary: { wheelBias: 0.01, start: [0.01, 0.02] }, show: { spread: true }, seed: 7, unit: "cm", miss: "start", title: "Twenty rovers" };
    const t = await batch(props, { spec: { step: true } });
    same([await t.attr("batch"), await t.attr("runs"), await t.attr("spread")], ["overlay", "20", ""], "before the run");
    // Without gate="ran" the widget does not hold the step.
    same((await t.bar()).open, true, "the lesson bar, with no gate asked for");
    const stage = t.root.locator("[data-stage]");
    same(await stage.count(), 1, "stages in an overlay");
    let text = (await stage.innerText()).replace(/\s+/g, " ");
    check(text.includes("Twenty rovers") && /Worst miss –\s*cm/.test(text) && /End points up to –\s*cm apart/.test(text), `the stage before the run: ${text}`);
    await t.runToEnd();
    const spread = Number(await t.attr("spread"));
    const worst = Number(await t.attr("worst-miss"));
    check(spread > 0.03 && spread < 0.6, `twenty rovers ended ${spread} m apart`);
    // A command of 0.6 is 0.3 m/s: three seconds of it end 0.9 m from the start.
    check(worst > 0.85 && worst < 1, `the worst miss from the start after 0.9 m of driving was ${worst} m`);
    text = (await stage.innerText()).replace(/\s+/g, " ");
    const shown = { spread: Number(/End points up to (\d+)\s*cm apart/.exec(text)?.[1]), worst: Number(/Worst miss (\d+)\s*cm/.exec(text)?.[1]) };
    check(Math.abs(shown.spread - spread * 100) <= 0.51 && Math.abs(shown.worst - worst * 100) <= 0.51, `the readouts: ${text} (spread ${spread} m, worst miss ${worst} m)`);
    // One thin trail and one end point for each run, and the circle round the end points.
    const drawn = await stage.locator("svg").first().evaluate((svg) => ({ trails: svg.querySelectorAll("[data-batch-trail]").length, ends: svg.querySelectorAll("[data-batch-end]").length, circle: svg.querySelectorAll("[data-batch-circle]").length }));
    same(drawn, { trails: 20, ends: 20, circle: 1 }, "what is drawn");
    await t.button().click();
    await t.until(() => document.querySelector("[data-batch]").dataset.phase === "playing", null, 5_000, "the second batch to start");
    await t.root.getByRole("slider").focus();
    await t.page.keyboard.press("End");
    await t.until(() => document.querySelector("[data-batch]").dataset.phase === "done", null, 5_000, "the second batch to be done");
    same(Number(await t.attr("spread")), spread, "the spread of the same batch run again");
    return t;
  },

  "batch runner: twenty squares from a code lab's program, overlaid (lesson 3.5)": async () => {
    const t = await batch(
      { layout: "overlay", scene: "square-course", program: { lab: "square" }, count: 20, vary: { wheelBias: 0.005, wheelSlip: 0.02 }, show: { spread: true }, seed: 7, unit: "cm", miss: "start" },
      { spec: { lab: { id: "square", kind: "rover", scene: "square-course", readOnly: true, starter: SQUARE_PROGRAM } } },
    );
    await t.until(() => window.__python?.getStatus?.() === "ready", null, 60_000, "Python to be ready");
    const waited = await t.runToEnd();
    measured["batch: 20 Python runs of an 18 s square, click to first frame (Python warm)"] = `${waited} ms`;
    same([await t.attr("phase"), await t.attr("runs")], ["done", "20"], "after the run");
    const spread = Number(await t.attr("spread"));
    check(spread > 0.05 && spread < 1.2, `twenty squares ended ${spread} m apart`);
    check((await t.root.locator("[data-batch-error]").count()) === 0, "the square program stopped with an error");
    check(parseFloat(await t.root.locator("[data-batch-clock]").innerText()) > 15, `the clock at the end reads ${await t.root.locator("[data-batch-clock]").innerText()}`);
    return t;
  },

  "batch runner: on a phone the lanes stack and stay short": async () => {
    const t = await batch({ scene: "wall-corridor", program: { type: "timed", steps: [[0.5, 0.5, 4]] }, variants: WALL_LANES, gate: "ran" }, { width: 390, height: 844, phone: true, spec: { step: true } });
    check((await t.overflow()) <= 0, `the page is ${await t.overflow()} px wider than the phone`);
    const boxes = await t.root.locator("[data-batch-lane]").evaluateAll((lanes) => lanes.map((lane) => lane.getBoundingClientRect().toJSON()));
    check(boxes.every((box, i) => Math.abs(box.left - boxes[0].left) < 1 && (i === 0 || box.top >= boxes[i - 1].bottom)), `the lanes are not stacked: ${JSON.stringify(boxes.map((box) => [box.left, box.top]))}`);
    check(boxes.every((box) => box.height < 230), `a lane is ${Math.max(...boxes.map((box) => box.height))} px tall`);
    const whole = await t.root.boundingBox();
    check(whole.height < 844, `three lanes and their controls are ${whole.height} px tall, more than one phone screen`);
    measured["batch: three lanes and controls on a 390 px phone"] = `${Math.round(whole.height)} px tall`;
    const button = await t.button().boundingBox();
    check(button.height >= 44, `the Run button is ${button.height} px tall`);
    await t.runToEnd();
    same((await t.lanes()).map((lane) => lane.verdict), ["0.30 m past", "0.10 m short", "0.50 m short"], "how each lane ended");
    // Every badge fits in its lane's strip beside the name.
    const strips = await t.root.locator("[data-batch-lane]").evaluateAll((lanes) => lanes.map((lane) => lane.scrollWidth - lane.clientWidth));
    check(strips.every((extra) => extra <= 0), `a lane's contents are wider than the lane: ${strips.join(", ")}`);
    check((await t.overflow()) <= 0, `after the run the page is ${await t.overflow()} px wider than the phone`);
    await t.barOpens();
    return t;
  },

  "batch runner: with reduced motion the runs are shown finished": async () => {
    const t = await batch({ scene: "pad-strip", program: { type: "timed", steps: [[0.5, 0.5, 2]] }, variants: [{ label: "Empty" }, { label: "Loaded", payload: true }], gate: "ran" }, { context: { reducedMotion: "reduce" }, spec: { step: true } });
    await t.button().click();
    await t.until(() => document.querySelector("[data-batch]").dataset.phase === "done", null, 3_000, "the runs to be shown at once");
    same((await t.lanes()).map((lane) => lane.verdict), ["On the pad", "0.10 m short"], "the lanes");
    await t.barOpens();
    return t;
  },

  "batch runner: inside a PredictPanel, Run waits for the prediction and hands back the spread": async () => {
    const t = await batch(
      { layout: "overlay", scene: "open-floor", program: { type: "timed", steps: [[0.6, 0.6, 3]] }, count: 20, vary: { wheelBias: 0.01, start: [0.01, 0.02] }, show: { spread: true }, seed: 7, unit: "cm", measure: "spread" },
      { spec: { predict: { question: "How far apart do the end points finish?", guess: { label: "Spread", unit: "cm", min: 0, max: 60, step: 1, answer: "measured", tolerance: 5 } } } },
    );
    check(await t.button().isDisabled(), "Run can be pressed before the prediction");
    check((await t.button().innerText()).includes("Make your prediction first"), `the locked button reads: ${await t.button().innerText()}`);
    const panel = t.page.locator("[data-predict]");
    await panel.getByRole("slider").first().focus();
    for (let i = 0; i < 10; i++) await t.page.keyboard.press("ArrowRight");
    await panel.getByRole("button", { name: "Lock it in" }).click();
    await t.until(() => !document.querySelector("[data-batch-run]").disabled, null, 3_000, "Run to unlock");
    await t.runToEnd();
    await t.until(() => document.querySelector("[data-predict]")?.dataset.predict === "done", null, 3_000, "the panel to hear that the runs are over");
    const spread = Number(await t.attr("spread")) * 100;
    const said = (await panel.innerText()).replace(/\s+/g, " ");
    const measuredSpread = Number(/Measured: ([\d.]+) cm/.exec(said)?.[1]);
    check(Math.abs(measuredSpread - spread) <= 0.51 && said.includes("Your guess: 10 cm"), `the panel (the end points finished ${spread.toFixed(2)} cm apart): ${said}`);
    return t;
  },

  "batch runner: the examples in the authoring doc run": async () => {
    const blocks = docBlocks("lesson-authoring.md", "BatchRunner");
    check(blocks.length >= 2, `docs/authoring/lesson-authoring.md has ${blocks.length} <BatchRunner> example(s), expected at least 2`);
    let t;
    for (const [index, mdx] of blocks.entries()) {
      const { props } = tagProps(mdx, "BatchRunner");
      if (props.layout === "tiles") continue; // the test after this one
      // An example that borrows a lab's program gets a lab with that id: a square, driven with functions.
      const lab = props.program.lab ? { id: props.program.lab, kind: "rover", scene: props.scene, readOnly: true, starter: SQUARE_PROGRAM } : undefined;
      t = await batch(props, { spec: lab ? { lab } : {} });
      await t.runToEnd();
      check((await t.attr("phase")) === "done", `example ${index + 1} did not run: ${await t.message()}`);
      check((await t.root.locator("[data-batch-error]").count()) === 0, `example ${index + 1} stopped with an error`);
      if (props.layout === "overlay") check(Number(await t.attr("spread")) > 0, `example ${index + 1}: no spread was measured`);
      else same((await t.lanes()).map((lane) => lane.verdict), ["On the pad", "0.10 m short"], `example ${index + 1}, which the text beside it describes`);
      if (index < blocks.length - 1) await t.close();
    }
    return t;
  },

  "batch runner: the tiles in the authoring doc run the lab they name, and a square plays its run": async () => {
    const blocks = docBlocks("lesson-authoring.md", "BatchRunner").map((mdx) => tagProps(mdx, "BatchRunner").props).filter((props) => props.layout === "tiles" && !props.report); // The one with a report is chapter 11's, below.
    same(blocks.length, 2, "examples of tiles in the doc");
    let t;
    for (const props of blocks) {
      // The lab as the lesson has it, already solved. Its room, driver, random start and check are the tiles' too.
      const { id, kind, scene, noise, lesson, autopilot, maxTime, toolbox, checks, solution } = [CH7.particles, CH7.particlesFresh].find((one) => one.id === props.program.lab);
      t = await batch(props, { spec: { lab: { id, kind, scene, noise, lesson, autopilot, maxTime, toolbox, checks, starter: solution, readOnly: true } } });
      const total = props.variants.length;
      check((await t.button().innerText()).includes(`Run all ${total}`), `the button: ${await t.button().innerText()}`);
      await t.button().click();
      await t.until(() => document.querySelector("[data-batch]")?.dataset.phase === "done", null, 90_000, "every square to fill in");
      const rows = await t.root.locator("[data-tile-row]").evaluateAll((all) =>
        all.map((row) => ({ name: row.dataset.tileRow, count: row.querySelector("[data-tile-count]").textContent, passed: row.querySelectorAll("[data-tile=pass]").length, tiles: row.querySelectorAll("[data-tile]").length })),
      );
      // One run in ten is close enough to the line for a browser to round it the other way.
      const wanted = total === 30 ? { "localise(0.01, 0)": 4, "localise(0.10, 0)": 8, "localise(4.0, 0)": 2 } : { "localise(0.10, 0)": 2, "localise(0.10, 15)": 10 };
      same(rows.map((row) => row.name), Object.keys(wanted), "a row for each call");
      for (const row of rows) {
        check(row.tiles === 10 && row.count === `${row.passed} of 10`, `the row ${row.name}: ${JSON.stringify(row)}`);
        check(Math.abs(row.passed - wanted[row.name]) <= 1, `${row.name}: ${row.count} passed, the doc says ${wanted[row.name]}`);
      }
      const passed = rows.reduce((sum, row) => sum + row.passed, 0);
      check((await t.message()).includes(`${passed} of ${total} passed.`), `the message: ${await t.message()}`);
      measured[`tiles, ${props.program.lab}`] = rows.map((row) => `${row.name} ${row.count}`).join(", ");
      // A square shows the number its check measured, and pressing it plays that run and says what the check found.
      const tile = t.root.locator("[data-tile=pass]").last();
      check(/^[\d.]+ c?m$/.test((await tile.innerText()).replace(/\s+/g, " ").trim()), `the square reads: ${await tile.innerText()}`);
      await tile.click();
      same(await tile.getAttribute("aria-pressed"), "true", "the pressed square");
      check((await t.root.locator("[data-tile-said]").innerText()).replace(/\s+/g, " ").includes("Found at 60 s:"), `under the picture: ${await t.root.locator("[data-tile-said]").innerText()}`);
      if (props !== blocks.at(-1)) await t.close();
    }
    return t;
  },

  /* ---------------------------------------------------------------------- */
  /*  DrawPrediction, with a program that comes from Python                  */
  /* ---------------------------------------------------------------------- */

  "draw prediction: the real path is the one a code lab's program takes": async () => {
    const draw = async (program, shape) => {
      const t = await widget({ lab: { id: "path", kind: "rover", scene: "open-floor", starter: program }, draw: { scene: "open-floor", program: { lab: "path" } } });
      const stage = t.page.locator("[data-stage]").last();
      await stage.getByRole("button", { name: "Or pick a shape instead of drawing" }).click();
      await stage.getByRole("radio", { name: shape }).click();
      await stage.getByRole("button", { name: "Lock it in" }).click();
      const run = stage.getByRole("button", { name: "Run", exact: true });
      await run.waitFor({ timeout: 5_000 });
      // Run waits until the program's real path has been worked out, out of sight.
      await t.until(() => [...[...document.querySelectorAll("[data-stage]")].at(-1).querySelectorAll("button:not(:disabled)")].some((button) => button.textContent.trim() === "Run"), null, 60_000, "the real path to be worked out");
      await run.click();
      await t.until(() => /Average distance from the real path/.test([...document.querySelectorAll("[data-stage]")].at(-1).textContent), null, 30_000, "the real path to be drawn");
      const text = (await stage.innerText()).replace(/\s+/g, " ");
      const mean = Number(/Average distance from the real path ([\d.]+)/.exec(text)?.[1]);
      // The lab itself was never run: the path came from a run of its own.
      same(await t.page.locator("[data-codelab]").getAttribute("data-phase"), "idle", "the code lab after its program was borrowed");
      return { t, text, mean };
    };
    const straight = await draw("robot.wheels(0.5, 0.5)\nsleep(3)\nrobot.stop()\n", "Straight ahead");
    check(straight.mean <= 0.05 && straight.text.includes("Close. Your path stayed near the real one."), `a straight guess for a straight program: ${straight.text}`);
    await straight.t.close();
    const curve = await draw("robot.wheels(0.3, 0.6)\nsleep(3)\nrobot.stop()\n", "Straight ahead");
    check(curve.mean > 0.1 && curve.text.includes("The real path is drawn over yours."), `a straight guess for a program that curves: ${curve.text}`);
    return curve.t;
  },

  "draw prediction: a python behaviour runs, and a lab that is missing is said in words": async () => {
    let t = await widget({ draw: { scene: "open-floor", program: { type: "python", code: "robot.wheels(0.5, 0.5)\nsleep(3)\nrobot.stop()\n" } } });
    const stage = t.page.locator("[data-stage]").first();
    await stage.getByRole("button", { name: "Or pick a shape instead of drawing" }).click();
    await stage.getByRole("radio", { name: "Straight ahead" }).click();
    await stage.getByRole("button", { name: "Lock it in" }).click();
    await t.until(() => [...document.querySelectorAll("[data-stage] button:not(:disabled)")].some((button) => button.textContent.trim() === "Run"), null, 60_000, "the real path to be worked out");
    await stage.getByRole("button", { name: "Run", exact: true }).click();
    await t.until(() => /Average distance from the real path/.test(document.querySelector("[data-stage]").textContent), null, 30_000, "the real path to be drawn");
    check((await stage.innerText()).includes("Close. Your path stayed near the real one."), `the stage: ${(await stage.innerText()).replace(/\s+/g, " ")}`);
    await t.close();

    t = await widget({ draw: { scene: "open-floor", program: { lab: "nowhere" } } });
    await t.until(() => document.body.textContent.includes("There is no code lab called"), null, 6_000, "the missing lab to be reported");
    return t;
  },

  /* ---------------------------------------------------------------------- */
  /*  Round 5a: four fixes                                                   */
  /* ---------------------------------------------------------------------- */

  "toolbox: the solution typed out by hand is the learner's own work, and is saved": async () => {
    const solution = TICK_PROGRAM.replace("forward(0.2)", "forward(0.5)");
    const lab = { kind: "rover", scene: "pad-strip", maxTime: 20, lesson: "3.4", saves: ["forward", "turn"], checks: [{ type: "stopped-in", goal: "A" }], starter: "# Write forward() and turn().\n", solution };
    const t = await open("tool", { query: spec(lab) });
    // To the letter what solution.py holds: only pressing Run on solution.py itself counts as showing the solution.
    await t.setCode(solution);
    same((await t.editorText()).trimEnd(), solution.trimEnd(), "the editor, holding the solution to the letter");
    const result = await t.runToEnd();
    same([result.passed, result.usedSolution], [true, false], "a run of main.py that matches the solution");
    same(Object.keys((await stored(t)) ?? {}).sort(), ["forward", "turn"], "what the browser keeps");
    same(await t.statusText(), "Passed. forward() and turn() are in your toolbox now.", "the status line");
    return t;
  },

  "checks: a read-only lab that misses does not say to change the code, and a label's backticks are code": async () => {
    const lab = { kind: "rover", scene: "pad-strip", readOnly: true, maxTime: 10, starter: "robot.wheels(0.5, 0.5)\nsleep(1)\nrobot.stop()\n", checks: [{ type: "stopped-in", goal: "B", label: "Be on pad B when `robot.stop()` runs" }] };
    const t = await open("read-only-miss", { query: spec(lab) });
    const result = await t.runToEnd();
    check(result.passed === false, `the run should miss pad B: ${JSON.stringify(result.checks)}`);
    const words = (await t.lab.locator("[data-lab-checks]").innerText()).replace(/\s+/g, " ");
    check(words.includes("0 of 1 passed.") && !words.includes("Change the code"), `the checks' words: ${words}`);
    check(words.includes("from the centre of pad B"), `the miss should be explained: ${words}`);
    check(words.includes("Be on pad B when robot.stop() runs") && !words.includes("`"), `the label: ${words}`);
    same(await t.lab.locator("[data-check] .font-mono").first().innerText(), "robot.stop()", "the code in the label");
    return t;
  },

  "quiz: backticks in an option's feedback are set as code on the lesson bar": async () => {
    const t = await widget({
      quiz: { question: "What stops the rover?", options: [{ label: "Calling stop", correct: true }, { label: "Waiting", feedback: "Waiting moves nothing: `sleep(1)` only lets time pass." }] },
      step: true,
    });
    await t.page.getByText("Waiting", { exact: true }).click();
    await t.page.getByRole("button", { name: "Check answer" }).click();
    await t.until(() => document.body.innerText.includes("only lets time pass"), null, 3_000, "the option's feedback");
    const body = (await t.page.locator("body").innerText()).replace(/\s+/g, " ");
    check(body.includes("Waiting moves nothing: sleep(1) only lets time pass.") && !body.includes("`"), `the page: ${body}`);
    same(await t.page.locator("span.font-mono", { hasText: "sleep(1)" }).count(), 1, "the code in the feedback");
    return t;
  },

  "errors: reading a name before the function has set it names the variable": async () => {
    // Lines in the wrong order inside a function, as a learner leaves them in <OrderAndRun>.
    let { t, text } = await ran("unbound", "def drive():\n    robot.wheels(speed, speed)\n    speed = 0.5\n\ndrive()\n");
    check(text.includes("Line 2 reads 'speed' before the function it is in has given it a value. Move the line that sets 'speed' above line 2."), `console: ${text}`);
    check(!text.includes("global") && !text.includes("a variable") && !text.includes("a name"), `console: ${text}`);
    await t.close();
    // A counter kept outside the function: the name is there, and the function has to say it means that one.
    ({ t, text } = await ran("unbound", "count = 0\n\ndef bump():\n    count = count + 1\n\nbump()\n"));
    check(text.includes("Line 4 reads 'count' before the function it is in has given it a value. A function that sets 'count' anywhere inside it does not look at the 'count' outside. To use that one, make 'global count' the first line of the function."), `console: ${text}`);
    return t;
  },

  /* ---------------------------------------------------------------------- */
  /*  FlightRecorder, ClipQuiz, ExplainMoment                                */
  /* ---------------------------------------------------------------------- */

  "flight recorder: shows the named lab's run, and pickMoment holds the step until the moment is found": async () => {
    const t = await widget({
      lessonLab: { id: "rec", kind: "rover", scene: "pad-strip", readOnly: true, maxTime: 10, starter: "robot.wheels(0.5, 0.5)\nsleep(2)\nrobot.stop()\nsleep(1)\n" },
      recorder: {
        source: { lab: "rec" },
        lanes: ["wheels", "speed"],
        marks: [{ t: 1, label: "Halfway through the drive" }],
        pickMoment: { prompt: "Find the moment `robot.stop()` runs.", window: [1.95, 2.1], feedback: { inside: "That is it: the command drops to zero here.", outside: "The wheels are still being driven the same way here." } },
      },
      step: true,
    });
    same(await t.bar(), { label: "Continue", open: false }, "the lesson bar before the run");
    check((await t.page.locator("body").innerText()).includes("Find the moment in the recording to continue."), "the lesson bar should say what it is waiting for");
    check((await t.page.locator("[data-recorder-idle]").innerText()).includes("Run the program in the code lab first."), "the recorder should ask for a run");
    await playThrough(t);
    const deck = t.page.locator("[data-recorder-deck]");
    await deck.waitFor({ timeout: 10_000 });
    same(await deck.locator("[data-lane]").evaluateAll((nodes) => nodes.map((node) => node.dataset.lane)), ["wheels", "speed"], "the lanes asked for");
    const clock = async () => Number(await deck.locator("[data-lab-clock]").getAttribute("data-t"));
    /** Press on the first lane at a time of the run. */
    const seek = async (seconds) => {
      const lane = deck.locator("[data-lane] .cursor-pointer").first();
      await lane.scrollIntoViewIfNeeded();
      const box = await lane.boundingBox();
      await t.page.mouse.click(box.x + (seconds / 3) * box.width, box.y + box.height / 2);
      await t.until((want) => Math.abs(Number(document.querySelector("[data-recorder-deck] [data-lab-clock]").dataset.t) - want) < 0.03, seconds, 3_000, `the recorder to go to ${seconds} s`);
    };
    const pick = () => t.page.locator("[data-recorder-pick]").evaluate((node) => ({ said: node.dataset.recorderPick, misses: node.dataset.pickMisses, reveal: node.dataset.pickReveal }));
    // The step buttons move a twentieth of a second.
    await seek(1);
    const from = await clock();
    await deck.getByRole("button", { name: "Step forward 0.05 s" }).click();
    check(Math.abs((await clock()) - from - 0.05) < 0.051 && (await clock()) > from, `one step forward from ${from}: ${await clock()}`);
    // A miss holds the step and says so, a second one marks the stretch to look in.
    await t.page.locator("[data-pick-button]").click();
    same(await pick(), { said: "outside", misses: "1", reveal: "false" }, "after one miss");
    const said = (await t.page.locator("[data-pick-feedback]").innerText()).replace(/\s+/g, " ");
    check(said.includes("s is not it.") && said.includes("The wheels are still being driven the same way here."), `after a miss: ${said}`);
    same(await deck.locator("[data-time-window]").count(), 0, "the stretch on the timeline after one miss");
    await seek(2.6);
    await t.page.locator("[data-pick-button]").click();
    same(await pick(), { said: "outside", misses: "2", reveal: "true" }, "after two misses");
    check((await deck.locator("[data-time-window]").count()) >= 1, "the stretch should be marked on the timeline after two misses");
    same((await t.bar()).open, false, "the lesson bar after two misses");
    // A mark in the list goes to its moment.
    await t.page.locator('[data-mark="1"]').click();
    same(await clock(), 1, "the clock after pressing mark 1");
    // The moment itself opens the step.
    await seek(2);
    await t.page.locator("[data-pick-button]").click();
    same((await pick()).said, "inside", "a pick inside the stretch");
    const found = (await t.page.locator("[data-recorder-pick]").innerText()).replace(/\s+/g, " ");
    check(found.includes("Found at") && found.includes("That is it: the command drops to zero here.") && !found.includes("`"), `after the find: ${found}`);
    await t.barOpens("the lesson bar to open once the moment is found");
    await t.close();

    const none = await widget({ recorder: { source: { lab: "nowhere" } } });
    await none.until(() => document.body.textContent.includes("There is no code lab called"), null, 6_000, "the missing lab to be reported");
    return none;
  },

  "clip quiz: a wrong answer replays the run to the cause, the answer is kept, and the step is never held": async () => {
    const clip = {
      id: "test-clip",
      replay: { scene: "pad-strip", payload: true, duration: 3, code: "robot.wheels(0.5, 0.5)\nsleep(2)\nrobot.stop()\nsleep(1)" },
      lanes: ["wheels", "speed"],
      question: "The program parks on pad A when the rover is empty. Today it stops short. Why?",
      options: [
        { label: "The package slows the wheels", correct: true, feedback: "Two seconds loaded is less ground." },
        { label: "The rover drives at an angle", feedback: "The trail is straight: `robot.wheels(0.5, 0.5)` turns both wheels alike.", lesson: "whose-left" },
      ],
      cause: { t: 2, label: "0.40 m, not 0.50 m: the package slowed the wheels." },
    };
    const t = await widget({ clip, step: true });
    const root = t.page.locator("[data-clip-quiz]");
    const clock = () => root.locator("[data-lab-clock]").getAttribute("data-t").then(Number);
    same(await t.bar(), { label: "Continue", open: true }, "the lesson bar before answering");
    await t.until(() => document.querySelector("[data-clip-quiz]").dataset.clipStatus === "ready", null, 90_000, "the clip's run to be worked out");
    same(await root.locator(".cm-content").count(), 0, "editors in a clip");
    // It plays once by itself, to the end.
    await t.until(() => Number(document.querySelector("[data-clip-quiz] [data-lab-clock]").dataset.t) >= 2.99, null, 15_000, "the clip to play through once");
    await t.page.waitForTimeout(400);
    same(await clock(), 3, "the clock after the clip has played once");
    same([await root.locator("[data-clip-cause]").count(), await root.locator("[data-world-ring]").count(), await root.locator("[data-time-flag]").count()], [0, 0, 0], "the cause, before an answer");
    check(await root.locator("[data-clip-check]").isDisabled(), "Check answer should wait for a choice");
    await root.locator('[data-clip-option="1"]').click();
    await root.locator("[data-clip-check]").click();
    same(await root.getAttribute("data-clip-answered"), "wrong", "the clip after a wrong answer");
    // The replay starts again a second before the cause and pauses on it.
    await t.until(() => Number(document.querySelector("[data-clip-quiz] [data-lab-clock]").dataset.t) < 1.9, null, 3_000, "the replay to go back before the cause");
    await t.until(() => Math.abs(Number(document.querySelector("[data-clip-quiz] [data-lab-clock]").dataset.t) - 2) < 0.011, null, 5_000, "the replay to reach the cause");
    await t.page.waitForTimeout(400);
    same(await clock(), 2, "the clock, paused on the cause");
    same([await root.locator("[data-world-ring]").count(), await root.locator("[data-time-flag]").count()], [1, 1], "the ring in the world and on the timeline");
    check(spaced(await root.locator("[data-clip-cause]").innerText()).includes("0.40 m, not 0.50 m: the package slowed the wheels."), "the cause's label should show");
    const feedback = (await root.locator("[data-clip-feedback]").innerText()).replace(/\s+/g, " ");
    check(feedback.startsWith("Not quite.") && feedback.includes("The trail is straight: robot.wheels(0.5, 0.5) turns both wheels alike.") && !feedback.includes("`"), `feedback: ${feedback}`);
    same(await root.locator("[data-clip-lesson]").getAttribute("href"), "/learn/driving/whose-left", "the lesson the wrong answer points back to");
    same(await root.locator("[data-clip-check]").count(), 0, "Check answer once answered");
    same(await t.bar(), { label: "Continue", open: true }, "the lesson bar after a wrong answer");
    // The answer is still there after a reload.
    same(await t.page.evaluate(() => JSON.parse(window.localStorage.getItem("setpoint:clip:test-clip"))), { picked: 1, correct: false }, "what the browser keeps");
    await t.page.reload({ waitUntil: "domcontentloaded" });
    await t.until(() => document.querySelector("[data-clip-quiz]")?.dataset.clipAnswered === "wrong", null, 20_000, "the answer to come back after a reload");
    await t.until(() => document.querySelector("[data-clip-quiz] [data-clip-cause]"), null, 90_000, "the cause to come back with it");
    return t;
  },

  "explain moment: gate=\"written\" holds the step until a moment is saved with enough words, and Copy carries a replay link that runs": async () => {
    const answer = "The wheels were still on here because the two seconds of sleep had not finished.";
    const t = await widget(
      {
        lessonLab: { id: "exp", kind: "rover", scene: "pad-strip", readOnly: true, maxTime: 10, starter: "robot.wheels(0.5, 0.5)\nsleep(2)\nrobot.stop()\nsleep(1)\n" },
        explain: { lab: "exp", gate: "written", minWords: 8, example: "One way to say it: the program counts seconds, not ground." },
        step: true,
      },
      { context: { permissions: ["clipboard-read", "clipboard-write"] } },
    );
    const root = t.page.locator("[data-explain-moment]");
    same(await t.bar(), { label: "Continue", open: false }, "the lesson bar before anything is written");
    check((await t.page.locator("body").innerText()).includes("Pick a moment and save your explanation to continue."), "the lesson bar should say what it is waiting for");
    check(await root.locator("[data-explain-use]").isDisabled(), "there is no moment to use before a run");
    await playThrough(t);
    // Scrub the lab's own recorder to the middle of the run, and take that moment.
    const lane = t.root.locator("[data-lane] .cursor-pointer").first();
    await lane.scrollIntoViewIfNeeded();
    const box = await lane.boundingBox();
    await t.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await t.page.waitForTimeout(150);
    const at = Number(await t.root.locator("[data-lab-clock]").getAttribute("data-t"));
    check(at > 1.3 && at < 1.7, `the lab's clock after a press on the middle of a lane: ${at}`);
    await root.locator("[data-explain-use]").click();
    check((await root.locator("[data-explain-chosen]").innerText()).includes(`${at.toFixed(2)} s`), `the moment taken: ${await root.locator("[data-explain-chosen]").innerText()}`);
    await root.locator("[data-explain-text]").fill("The wheels were on.");
    check(await root.locator("[data-explain-save]").isDisabled(), "four words should not be enough to save");
    same((await t.bar()).open, false, "the lesson bar with too few words");
    await root.locator("[data-explain-text]").fill(answer);
    await root.locator("[data-explain-save]").click();
    await t.until(() => document.querySelector("[data-explain-moment]").dataset.explainSaved === "true", null, 5_000, "the explanation to be saved");
    await t.barOpens("the lesson bar to open once the explanation is saved");
    check((await root.locator("[data-explain-example]").innerText()).includes("the program counts seconds, not ground"), "the example should show once the answer is saved");
    await root.locator("[data-explain-copy]").click();
    await t.page.waitForTimeout(200);
    const copied = await t.page.evaluate(() => navigator.clipboard.readText());
    const link = copied.match(/Replay: (\S+\/replay#run=\S+)/)?.[1];
    check(copied.includes(`${at.toFixed(2)} s`) && copied.includes(answer) && link, `what Copy put on the clipboard: ${copied}`);
    // Saved in the browser: it is there, and the step is open, after a reload.
    await t.page.reload({ waitUntil: "domcontentloaded" });
    await t.until(() => document.querySelector("[data-explain-moment]")?.dataset.explainSaved === "true", null, 20_000, "the explanation to come back after a reload");
    same(await root.locator("[data-explain-text]").inputValue(), answer, "the answer after a reload");
    await t.barOpens("the lesson bar to be open after a reload");
    // The link runs the same program again and opens on the moment.
    await t.page.goto(link, { waitUntil: "domcontentloaded" });
    await t.until((want) => Math.abs(Number(document.querySelector("[data-recorder-deck] [data-lab-clock]")?.dataset.t) - want) < 0.006, at, 90_000, `the replay page to run the link and open at ${at} s`);
    await t.page.waitForTimeout(400);
    same(Number(await t.page.locator("[data-recorder-deck] [data-lab-clock]").getAttribute("data-t")), at, "where the replay stays");
    check((await t.page.locator("body").innerText()).includes("robot.wheels(0.5, 0.5)"), "the replay page should show the program");
    return t;
  },

  /* ---- Chapter 5's labs, as docs/curriculum/chapters/05-feedback.md plans them. Each reference has to pass and each named wrong program has to fail in its own words. ---- */

  "ch5 5.2: KP 4 parks in all three cases, KP 50 fails on the wobble with its number, and every run is logged": async () => {
    const t = await open("ch5-park", { query: spec({ ...PARK_LAB, starter: PARK(4) }) });
    let result = await t.runToEnd();
    check(result.passed && result.variants.every((one) => one.passed), `KP 4 should pass every case: ${brief(result)}`);
    same(result.variants.map((one) => one.checks.length), [3, 3, 2], "the moving box has two checks of its own");
    same(result.logged, { KP: 4 }, "what the run logged");
    measured["5.2, KP 4"] = brief(result);
    same(await logRows(t), [{ text: "KP 4 settled by 2.3 s spread 0.02 no contact Empty", current: true }], "the log after one run");
    // The same program again adds no row.
    await t.runToEnd();
    same((await logRows(t)).length, 1, "rows after running the same program twice");

    await t.setCode(PARK(50));
    result = await t.runToEnd();
    check(!result.passed, "KP 50 should not pass");
    same(result.world, "Empty", "the case the result describes");
    same(result.checks[1].message, "The wheel speed wobbled by about 0.2 m/s after parking. Your gain multiplies the sensor's noise.", "the wobble, with its number");
    measured["5.2, KP 50"] = brief(result);
    const rows = await logRows(t);
    same([rows.length, rows[0].text.startsWith("KP 50 "), rows[0].current, rows[1].current], [2, true, true, false], "two rows, newest first");
    // Tapping the older row puts its number back, and keeps the comment on the line.
    await t.lab.locator("[data-log-row]").nth(1).click();
    same((await t.editorText()).split("\n")[0], "KP = 4", "the first line after tapping the KP 4 row");
    same((await logRows(t)).map((row) => row.current), [false, true], "the row that matches the code");

    // A weak gain never gets there with the package on, and the message says how close it came.
    await t.setCode(PARK(1));
    result = await t.runToEnd();
    const loaded = result.variants[1].checks[0];
    same(loaded.message, "Never got within 2 cm of 0.30 m. The closest was 0.35 m.", "KP 1 with the package on");
    // KP 10 parks in time and still fails on the wobble: the two checks are separate.
    await t.setCode(PARK(10));
    result = await t.runToEnd();
    same([result.checks[0].pass, result.checks[1].pass], [true, false], "KP 10: parked, not calm");
    measured["5.2, KP 10"] = brief(result);
    // One argument where robot.drive takes two: the message names the call, and Python's own wording is not shown.
    await t.setCode(PARK(4, "robot.drive(KP * error)"));
    result = await t.runToEnd();
    same([result.status, result.error.message, result.error.detail ?? null], ["error", "`robot.drive(v, w)`: missing 1 required positional argument: 'w'.".replaceAll("`", ""), null], "robot.drive with one argument");
    return t;
  },

  "ch5 run log: rows are kept with the code, and three runs that each change two numbers get the note": async () => {
    const lab = {
      kind: "rover",
      scene: "open-floor",
      log: ["A", "B"],
      maxTime: 2,
      checks: [{ type: "expr", python: "A < 5", label: "A is small", fail: "A is {A}, and B is {B:.1f}." }],
    };
    const program = (a, b) => `A = ${a}\nB = ${b}\nrobot.stop()\n`;
    const t = await open("ch5-log", { query: spec({ ...lab, starter: program(1, 1) }) });
    check((await t.lab.locator("[data-lab-log]").innerText()).includes("Each run adds a row here"), "an empty log should say what it is for");
    await t.runToEnd();
    for (const [a, b] of [[2, 2], [3, 3]]) {
      await t.setCode(program(a, b));
      await t.runToEnd();
    }
    same(await t.lab.locator("[data-lab-log-note]").count(), 0, "the note after two changes");
    await t.setCode(program(6, 4));
    const result = await t.runToEnd();
    // An expr check's own failure text can quote the learner's values.
    same(result.checks[0].message, "A is 6, and B is 4.0.", "the failure text of an expr check");
    same(await t.lab.locator("[data-lab-log-note]").innerText(), "Your last 3 runs each changed more than one number.", "the note after three careless runs");
    same((await logRows(t)).map((row) => row.text), ["A 6 B 4 A is small", "A 3 B 3 A is small", "A 2 B 2 A is small", "A 1 B 1 A is small"], "the rows, newest first");
    same(await t.lab.locator("[data-log-row] [data-log-result]").evaluateAll((nodes) => nodes.map((node) => node.dataset.logResult)), ["fail", "pass", "pass", "pass"], "how each row's check went");
    // One number changed: the note goes.
    await t.setCode(program(6, 5));
    await t.runToEnd();
    same(await t.lab.locator("[data-lab-log-note]").count(), 0, "the note after a run that changed one number");
    // The rows are kept in the browser with the code.
    await t.page.reload({ waitUntil: "domcontentloaded" });
    await t.lab.locator("[data-log-row]").first().waitFor({ timeout: 30_000 });
    same((await logRows(t)).length, 5, "rows after a reload");
    same((await t.editorText()).split("\n").slice(0, 2), ["A = 6", "B = 5"], "the code after a reload");
    return t;
  },

  "ch5 5.3: a gain of 5 holds the centre line in all three cases, and the planned wrong programs fail as planned": async () => {
    const t = await open("ch5-doorway", { query: spec({ ...DOOR_LAB, starter: DOOR(5) }) });
    let result = await t.runToEnd();
    check(result.passed && result.variants.length === 3, `KP 5 should pass: ${brief(result)}`);
    measured["5.3, KP 5"] = brief(result);
    // A small gain drifts further than 3 cm, and the message is in centimetres.
    await t.setCode(DOOR(1));
    result = await t.runToEnd();
    same(result.checks[2].message, "Largest y position is 6.7 cm. It should be at most 3 cm.", "KP 1");
    await t.setCode(DOOR(2));
    result = await t.runToEnd();
    measured["5.3, KP 2 (the plan says this passes)"] = brief(result);
    same([result.passed, result.checks[2].message], [false, "Largest y position is 3.5 cm. It should be at most 3 cm."], "KP 2 misses by half a centimetre");
    // The sign of the error swapped: the rover spins, and the lab says why.
    await t.setCode(DOOR(5, { error: "robot.heading() - 0" }));
    result = await t.runToEnd();
    same([result.passed, result.checks[0].message, result.notes], [false, "Did not reach Through.", ["The rover turned the way it was already drifting. Check the sign of the error."]], "the sign swapped");
    same(await t.lab.locator("[data-lab-note]").allInnerTexts(), ["The rover turned the way it was already drifting. Check the sign of the error."], "the note under the checks");
    // Stopping the clock early: the rover is on the line and short of the doorway.
    await t.setCode(DOOR(5, { until: 12 }));
    result = await t.runToEnd();
    same([result.variants.map((one) => one.passed), result.checks[0].message, result.checks[2].pass, result.notes ?? []], [[false, false, false], "Did not reach Through.", true, []], "clock() < 12");
    return t;
  },

  "ch5 5.3: a knock turns the rover at its moment, and the loop brings the heading back": async () => {
    const lab = {
      ...DOOR_LAB,
      variants: [{ label: "Knocked", knock: { t: 4, angle: 0.35 } }],
      checks: [
        { type: "expr", python: "abs(sim.theta) < 0.02 and 0.02 < sim.y < 0.04", label: "Back on its heading, a little to one side", fail: "heading {sim.theta:.3f}, y {sim.y:.3f}" },
        { type: "trace", signal: "heading", stat: "max", after: 3.9, before: 4.2, min: 0.3, label: "Turned by the knock" },
      ],
      notes: [],
    };
    const t = await open("ch5-knock", { query: spec({ ...lab, starter: DOOR(5) }) });
    const result = await t.runToEnd();
    check(result.passed, `the knocked run: ${brief(result)}`);
    // A knock in a lab that is not a rover's is the author's mistake, and is said in words.
    const wrong = await open("ch5-knock-wrong", { query: spec({ kind: "rover", scene: "open-floor", starter: "robot.stop()\n", variants: [{ label: "A", knock: { t: -1, angle: 0.3 } }] }) });
    check((await wrong.lab.innerText()).includes("knock"), `a knock at a negative time should be explained: ${await wrong.lab.innerText()}`);
    await wrong.close();
    return t;
  },

  "ch5 5.4: line_error comes from the toolbox, and the two-sensor programs lap or leave as planned": async () => {
    // Task 1: two sensors, bang-bang.
    const one = { kind: "rover", scene: "test-loop", maxTime: 32, variants: LOOP_BOTH, checks: [{ type: "laps", count: 1, maxLapTime: 30 }, { type: "stays-on-line" }] };
    const t = await open("ch5-bang", { query: spec({ ...one, starter: BANG("s[-1] < 0.5") }) });
    let result = await t.runToEnd();
    check(result.passed, `task 1: ${brief(result)}`);
    same(result.checks[0].message, "A lap of 24.5 s.", "task 1's lap");
    measured["5.4 task 1"] = brief(result);
    await t.setCode(BANG("s[0] < 0.5"));
    result = await t.runToEnd();
    measured["5.4 task 1, s[0] copied"] = brief(result);
    check(!result.passed && result.variants.some((v) => v.checks.some((c) => /^Left the tape at \d+\.\d s, on a (left|right)-hand curve\.$/.test(c.message))), `the copied condition should leave the tape on a curve: ${brief(result)}`);
    await t.close();

    // Task 2: P on the line, with the function saved for 5.7.
    const two = {
      kind: "rover",
      scene: "test-loop",
      maxTime: 27,
      variants: LOOP_BOTH,
      saves: ["line_error"],
      lesson: "5.4",
      checks: [{ type: "laps", count: 1, maxLapTime: 25 }, { type: "stays-on-line" }],
      notes: [
        { when: "sim.off_tape > 0.5 and 's[0]-s[-1]' in sim.source.replace(' ', '')", on: "fail", text: "Your rover turned away from the darker side. Check the sign." },
        { when: "'s[2]' in sim.source or 's[1]' in sim.source", text: "Use the outer pair, `s[0]` and `s[-1]`, so it works on any number of sensors." },
      ],
    };
    const p = await open("ch5-p-line", { query: spec({ ...two, starter: P_LINE("s[-1] - s[0]") }) });
    result = await p.runToEnd();
    check(result.passed, `task 2: ${brief(result)}`);
    same([result.checks[0].message, result.notes ?? []], ["A lap of 18.7 s.", []], "task 2's lap");
    check(result.saved?.line_error?.includes("return s[-1] - s[0]"), `the function saved: ${JSON.stringify(result.saved)}`);
    measured["5.4 task 2"] = brief(result);
    await p.setCode(P_LINE("s[0] - s[-1]"));
    result = await p.runToEnd();
    same([result.passed, result.checks[1].message, result.notes], [false, "Left the tape at 2.2 s, on a left-hand curve.", ["Your rover turned away from the darker side. Check the sign."]], "the sign swapped");
    // The inner pair passes, and still gets told: a note on a run that passes.
    await p.setCode(P_LINE("s[2] - s[1]"));
    result = await p.runToEnd();
    same([result.passed, result.notes], [true, ["Use the outer pair, s[0] and s[-1], so it works on any number of sensors.".replace("s[0]", "`s[0]`").replace("s[-1],", "`s[-1]`,")]], "the inner pair");
    same(await p.lab.locator("[data-lab-note]").allInnerTexts(), ["Use the outer pair, s[0] and s[-1], so it works on any number of sensors."], "the note on a passing run, with its code set as code");
    await p.close();

    // The course's own line_error is there for a learner who skipped 5.4.
    const course = await open("ch5-toolbox-line", { query: spec({ kind: "rover", scene: "test-loop", maxTime: 3, lesson: "5.7", toolbox: ["line_error"], starter: "from toolbox import line_error\nprint(round(line_error(), 2))\n" }) });
    result = await course.runToEnd();
    same([result.status, (await course.consoleText()).includes("0.0")], ["ok", true], "the course's line_error");
    return course;
  },

  "ch5 5.7: KD 0.4 laps the cargo rover inside the limit both ways, the lap timer runs, and Crate off is played and not judged": async () => {
    const t = await open("ch5-loop", { query: spec({ ...PD_LAB, starter: PD(3, 0.4) }) });
    same(await t.lab.locator("[data-lab-start-line]").count(), 1, "the start line in the picture");
    same(await t.lab.locator("[data-lab-lap]").getAttribute("data-lab-lap"), "1", "the lap before a run");
    await t.run();
    await t.speed("16×");
    // The stopwatch counts the lap being driven.
    await t.until(() => Number(document.querySelector("[data-lab-lap]")?.dataset.labLapTime) > 2, null, 20_000, "the lap timer to run");
    let result = await finish(t);
    check(result.passed, `KP 3, KD 0.4: ${brief(result)}`);
    same(result.checks[0].message, "Laps of 11.7 s and 11.4 s.", "the reference's laps");
    same([result.status, result.variants.length, result.variants[2].unjudged, result.variants[2].checks.length], ["ok", 3, true, 0], "the race ends on the line, and the third case is not judged");
    measured["5.7, KP 3 KD 0.4"] = brief(result);
    // At the end the stopwatch stays on the lap that was finished.
    same([await t.lab.locator("[data-lab-lap]").getAttribute("data-lab-lap"), await t.lab.locator("[data-lab-lap]").getAttribute("data-lab-lap-time")], ["2", "11.4"], "the lap timer at the finish");
    same(await t.statusText(), "Passed in both cases", "the status line counts the two judged cases");
    same(await t.chips(), ["pass", "pass", "pending"], "the chips");
    same((await logRows(t))[0].text, "KP 3 KD 0.4 laps 11.7 s and 11.4 s on the tape Anticlockwise", "the log row");
    await t.chip("Crate off").click();
    check((await t.lab.locator("[data-lab-unjudged]").innerText()).startsWith("This case is here to watch."), "the unjudged case should say so");
    same(await t.lab.locator("[data-check]").count(), 0, "checks shown for the unjudged case");

    // P alone weaves: a lap time, not a crash.
    await t.setCode(PD(3, 0));
    result = await t.runToEnd();
    same([result.passed, result.checks[0].message, result.checks[1].pass], [false, "Lap 1 took 13.5 s; the limit is 11.9 s.", true], "KD 0");
    // The rate's sign swapped: off the tape within 4 s.
    await t.setCode(PD(3, 0.4, { rate: "(prev - error) / 0.02" }));
    result = await t.runToEnd();
    same(result.checks[1].message, "Left the tape at 3.1 s, on a left-hand curve.", "the rate's sign swapped");
    // prev updated too early: the rate is always 0, and the lab says so.
    await t.setCode(PD(3, 0.4, { early: true }));
    result = await t.runToEnd();
    same([result.checks[0].message, result.notes], ["Lap 1 took 13.5 s; the limit is 11.9 s.", ["Your rate was 0 on every pass."]], "prev = error above the rate");
    // A slower rover does not weave and misses the limit.
    await t.setCode(PD(3, 0.4, { v: 0.35 }));
    result = await t.runToEnd();
    same([result.checks[0].message, result.notes], ["Lap 1 took 15.7 s; the limit is 11.9 s.", ["Keep 0.5 m/s and calm the weave with KD."]], "speed lowered to 0.35");
    // KD 0.1 comes close and fails on the hundredths.
    await t.setCode(PD(3, 0.1));
    result = await t.runToEnd();
    same([result.passed, result.checks[0].message], [false, "Lap 1 took 11.94 s; the limit is 11.9 s."], "KD 0.1");
    return t;
  },

  "ch5 5.8: practice never passes the lab; Race draws three tracks, runs them all, and passes on par": async () => {
    const t = await open("ch5-race", { query: spec({ ...RACE_LAB, starter: PD(4, 0.6) }) });
    same(await t.lab.locator("[data-lab-par]").getAttribute("data-lab-par"), "17.7", "race-a's par in the picture");
    same((await t.lab.locator("[data-check]").first().innerText()).split("\n")[0], "3 laps, each within par (17.7 s)", "the check names the track's par");
    let result = await t.runToEnd();
    // The result says how the run went, and that it was practice: it is onPass that a practice run never reaches.
    same([result.run, result.passed, result.variants.map((one) => one.passed)], ["practice", true, [true, true]], "a practice run that goes well");
    same(result.checks[0].message, "Laps of 16.8, 16.6 and 16.6 s.", "the reference on race-a");
    measured["5.8 practice, KP 4 KD 0.6"] = brief(result);
    same(await t.passes(), 0, "onPass after practice");
    check((await t.statusText()).includes("press Race") || (await t.statusText()).includes("Press Race"), `the status line after practice: ${await t.statusText()}`);
    check((await t.lab.locator("[data-checks], [data-lab-checks]").first().innerText().catch(() => t.lab.innerText())).includes("This was practice: press Race to pass the lab."), "the checks panel should say it was practice");

    // The race: three tracks drawn now, with the progress line while they are worked out.
    await t.page.evaluate(() => {
      window.__lines = [];
      const read = () => window.__lines.push(document.querySelector("[data-lab-status]")?.textContent ?? "");
      new MutationObserver(read).observe(document.querySelector("[data-codelab]"), { subtree: true, childList: true, characterData: true });
    });
    result = await race(t);
    same([result.run, result.passed, result.variants.length, result.variants.every((one) => one.passed)], ["project", true, 3, true], `the race: ${brief(result)}`);
    measured["5.8 race, KP 4 KD 0.6"] = brief(result);
    same(await t.passes(), 1, "onPass after the race");
    same(await t.chips(), ["pass", "pass", "pass"], "the tracks' chips");
    same(await t.lab.locator("[data-variant]").allInnerTexts(), ["Track 1", "Track 2", "Track 3"], "the tracks' names");
    same(await t.statusText(), "Passed on all 3 tracks", "the status line");
    const lines = await t.page.evaluate(() => [...new Set(window.__lines)]);
    check(lines.some((line) => /Track [123] of 3/.test(line)), `the progress line should count tracks: ${JSON.stringify(lines.slice(0, 12))}`);
    // Each track has a par of its own, worked out from the reference.
    const par = Number(await t.lab.locator("[data-lab-par]").getAttribute("data-lab-par"));
    check(par > 12 && par < 25 && result.variants[0].checks[0].label === `3 laps, each within par (${par.toFixed(1)} s)`, `the first track's par: ${par}, ${result.variants[0].checks[0].label}`);
    same((await logRows(t))[0].text.endsWith("Track 1"), true, "the race's row in the log");

    // The link to the race names its tracks, and opens on the replay page.
    await t.page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await t.lab.locator("[data-lab-replay-link]").click();
    await t.until(() => document.querySelector("[data-lab-replay-link]")?.dataset.labReplayLink === "copied", null, 5_000, "the link to be copied");
    const link = await t.page.evaluate(() => navigator.clipboard.readText());
    const packed = await unpackReplay(readReplayLink(link));
    same([packed.tracks?.length, packed.rover, /^track-\d+$/.test(packed.variant?.scene ?? "")], [3, "cargo", true], `what the link carries: ${JSON.stringify({ ...packed, code: "…" })}`);

    // P alone laps every track and misses par.
    await t.setCode(PD(3, 0));
    result = await t.runToEnd();
    same([result.passed, result.checks[0].message], [false, "Lap 1 took 20.1 s; par is 17.7 s."], "P only, in practice");
    result = await race(t);
    // The tracks are drawn afresh, so what P alone does on them differs: it misses par on every one, and on a tight one it leaves the tape.
    check(!result.passed && result.variants.every((one) => !one.passed && !one.checks[0].pass), `P only should miss par on every track: ${brief(result)}`);
    measured["5.8 race, KP 3 KD 0"] = brief(result);
    same(await t.passes(), 1, "onPass after a race that failed");
    // A small KP runs wide on race-b's tight curve.
    await t.setCode(PD(1.5, 0.4));
    result = await t.runToEnd();
    same(result.variants[1].checks[1].message, "Left the tape at 10.2 s, on a right-hand curve.", "KP 1.5 on race-b");
    return t;
  },

  "ch5 project: a run of twelve worlds can be cancelled, 16× and Skip to the result go to the verdict, and the real-sensors switch adds noise": async () => {
    const lab = {
      kind: "rover",
      scene: "dock-wall",
      maxTime: 6,
      checks: [{ type: "settles", signal: "range-true", target: 0.3, tolerance: 0.02, by: 3 }, { type: "no-collisions" }],
      project: { label: "Test 12", noun: "Rover", require: 10, variants: Array.from({ length: 12 }, (_, i) => ({ label: `Rover ${i + 1}`, seed: 20 + i, payload: i % 3 === 0 })) },
      realism: { label: "Real sensors", noise: { range: 0.05 } },
      // The wobble of the wheel speed once parked, said as a note so the test can read it.
      notes: [{ when: "True", text: "spread {(lambda v: (sum((x - sum(v) / len(v)) ** 2 for x in v) / len(v)) ** 0.5)([x for at, x in sim.trace('speed') if at >= 3]):.4f}" }],
    };
    const t = await open("ch5-project", { query: spec({ ...lab, starter: PARK(4) }) });
    same(await t.lab.locator("[data-lab-project]").innerText(), "Test 12", "the project's button");
    // 16× plays six seconds in well under one.
    await t.run();
    await t.speed("16×");
    const started = Date.now();
    await t.phase("ended", 5_000);
    check(Date.now() - started < 1_500, `16× took ${Date.now() - started} ms to play 6 s`);
    await t.speed("1×");
    // The project: twelve rovers, of which ten have to pass.
    let result = await race(t);
    same([result.run, result.passed, result.variants.length], ["project", true, 12], `the project run: ${brief(result)}`);
    same(await t.statusText(), "Passed on all 12 rovers", "the status line");
    same(await t.passes(), 1, "onPass");
    // Skip to the result: the last frame, the whole trail and the verdict, at once.
    await t.lab.locator("[data-lab-project]").click();
    await t.until(() => document.querySelector("[data-codelab]")?.dataset.phase === "live", null, 10_000, "the project to start playing");
    await t.skip();
    await t.phase("ended", 5_000);
    check(Math.abs((await t.clock()) - 6) < 0.6, `the clock after Skip to the result: ${await t.clock()}`);
    same(await t.passes(), 2, "onPass after a second project run");
    // Cancel: Stop ends it, nothing is judged, and the lab stays passed.
    const before = (await t.results()).length;
    await t.lab.locator("[data-lab-project]").click();
    await t.stop();
    await t.status("stopped", 5_000);
    await t.page.waitForTimeout(300);
    same([(await t.results()).length - before <= 1, await t.chips()], [true, Array(12).fill("pending")], "after cancelling");
    same(await t.passes(), 2, "onPass after cancelling");

    // The switch: the same program with noisier readings wobbles more.
    await t.runToEnd();
    const quiet = await spreadOf(t);
    await t.lab.locator("[data-lab-realism]").getByRole("switch").click();
    same(await t.lab.locator("[data-lab-realism]").getAttribute("data-lab-realism"), "on", "the switch");
    await t.runToEnd();
    const noisy = await spreadOf(t);
    check(noisy > quiet * 2, `the wheel speed should wobble more with real sensors: ${quiet.toFixed(3)} then ${noisy.toFixed(3)}`);
    measured["wheel-speed spread after parking, realism off and on (range noise 0.05)"] = `${quiet.toFixed(3)} and ${noisy.toFixed(3)} m/s`;
    return t;
  },

  "ch5 fix: errors on a list divided by a number and on round() of a complex number are said plainly": async () => {
    let { t, result } = await ran("ch5-error-list", "readings = [1.0, 1.1, 0.9]\nprint(readings / 50)\n");
    check(result.status === "error" && result.error.message.startsWith("Line 2 divides a list by a number. Python cannot do that.") && result.error.message.includes("sum(readings) / len(readings)"), `a list divided by a number: ${JSON.stringify(result.error)}`);
    // Python's own line stays underneath, small, for whoever wants to look it up. The sentence above it is the lab's.
    check(!/[Uu]nsupported operand/.test(result.error.message) && /unsupported operand/.test(result.error.detail ?? ""), `Python's wording belongs in the detail only: ${JSON.stringify(result.error)}`);
    measured["a list divided by a number says"] = result.error.message;
    await t.close();
    ({ t, result } = await ran("ch5-error-complex", "total = -4\nprint(round(total ** 0.5, 2))\n"));
    check(result.status === "error" && /complex number/.test(result.error.message) && !/__round__/.test(result.error.message), `round() of a complex number: ${JSON.stringify(result.error)}`);
    measured["round() of a complex number says"] = result.error.message;
    return t;
  },

  "ch5 fix: the console is as tall as consoleLines asks, and the Plot tab opens when a program first plots": async () => {
    const program = 'for i in range(4):\n    print(i)\n    sleep(0.1)\nfor i in range(10):\n    plot("range", robot.range())\n    sleep(0.05)\n';
    const height = async (t) => Math.round(await t.lab.locator("[data-lab-output]").evaluate((node) => node.getBoundingClientRect().height));
    const five = await open("ch5-console-5", { query: spec({ kind: "rover", scene: "wall-1m", starter: program }) });
    const plain = await height(five);
    same(await five.lab.locator("[data-lab-output]").getAttribute("data-lab-output"), "console", "the tab before a run");
    await five.close();
    const t = await open("ch5-console-12", { query: spec({ kind: "rover", scene: "wall-1m", starter: program, consoleLines: 12 }) });
    const tall = await height(t);
    check(Math.abs(tall - plain - 7 * 20.8) < 3, `twelve lines should be seven lines taller than five: ${plain} px and ${tall} px`);
    measured["console height, 5 and 12 lines"] = `${plain} px and ${tall} px`;
    await t.run();
    await t.until(() => document.querySelector("[data-lab-output]")?.dataset.labOutput === "plot", null, 10_000, "the Plot tab to open by itself");
    await t.phase("ended", 10_000);
    // The learner's own choice of tab stands on the next run.
    await t.lab.getByRole("tab", { name: "Console" }).click();
    await t.runToEnd();
    same(await t.lab.locator("[data-lab-output]").getAttribute("data-lab-output"), "console", "the tab after choosing Console and running again");
    check((await t.consoleText()).includes("3"), "the console should hold what was printed");
    // An error still brings the console forward.
    await t.lab.getByRole("tab", { name: /Plot/ }).click();
    await t.setCode("plot('a', 1)\nsleep(0.1)\nnope()\n");
    await t.runToEnd();
    same(await t.lab.locator("[data-lab-output]").getAttribute("data-lab-output"), "console", "the tab after an error");
    return t;
  },

  "ch5 fix: a goal's own word is used, trail-near passes without saying 0 cm, and a program too long for a link says so": async () => {
    const lab = {
      kind: "rover",
      scene: { base: "pad-strip", goals: [{ id: "stop", x: -1, y: 0, r: 0.08, label: "the mark", noun: "mark" }] },
      checks: [{ type: "stopped-in", goal: "stop" }],
      maxTime: 6,
    };
    const t = await open("ch5-mark", { query: spec({ ...lab, starter: "robot.wheels(0.5, 0.5)\nsleep(1)\nrobot.stop()\n" }) });
    const result = await t.runToEnd();
    check(!result.passed && /mark/.test(result.checks[0].message) && !/\bpad\b/.test(result.checks[0].message), `a miss of a goal called a mark: ${result.checks[0].message}`);
    measured["a missed goal with noun: mark"] = result.checks[0].message;
    // A program longer than a link can hold: the button says so, and no link is made.
    await t.page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await t.page.evaluate(() => navigator.clipboard.writeText("nothing yet"));
    const long = `${Array.from({ length: 2500 }, (_, i) => `v${i} = ${Math.sin(i).toFixed(12)}`).join("\n")}\nrobot.stop()\n`;
    await t.setCode(long);
    await t.runToEnd();
    await t.lab.locator("[data-lab-replay-link]").click();
    await t.until(() => (document.querySelector("[data-lab-notice]")?.textContent ?? "").includes("too long"), null, 5_000, "the too-long notice");
    measured["too long for a link says"] = await t.notice();
    same(await t.page.evaluate(() => navigator.clipboard.readText()), "nothing yet", "the clipboard after a link that could not be made");
    return t;
  },

  "ch5 fix: a read-only lab with autoRun starts by itself on a phone-sized screen": async () => {
    const lab = { kind: "rover", scene: "wall-1m", readOnly: true, maxTime: 5, starter: "for i in range(5):\n    print(round(robot.range(), 3))\n    sleep(0.05)\n" };
    for (const [width, height] of [[390, 844], [390, 500]]) {
      const t = await open("ch5-auto", { width, height, query: `${spec(lab)}&auto=1` });
      await t.phase("ended", 30_000);
      same((await t.results()).at(-1)?.status, "ok", `autoRun at ${width} × ${height}`);
      await t.close();
    }
    // A lab taller than three screens is never 30% in view: it starts once it fills half the screen.
    const tall = await open("ch5-auto-tall", { width: 390, height: 300, query: `${spec({ ...lab, consoleLines: 30 })}&auto=1` });
    await tall.phase("ended", 30_000);
    return tall;
  },

  "ch5 fix: a batch lane can say a line about its run, and the seeds can be named": async () => {
    const t = await batch({
      scene: { base: "outlier-corridor", goals: [{ id: "stop", x: -0.4, y: 0, r: 0.05, noun: "mark" }] },
      program: { type: "python", code: "reading = robot.range()\nwhile reading > 0.3:\n    robot.wheels(0.5, 0.5)\n    sleep(0.05)\n    reading = robot.range()\nrobot.stop()" },
      seeds: [1, 2, 4],
      notes: [{ when: "reading < 0.25", text: "Stopped on a reading of {reading:.2f} m." }],
      show: { distances: true },
      maxTime: 12,
    });
    same(await t.root.locator("[data-batch-lane]").evaluateAll((lanes) => lanes.map((lane) => lane.dataset.note)), ["", "", ""], "no line before the runs have played");
    await t.runToEnd();
    const lanes = await t.root.locator("[data-batch-lane]").evaluateAll((nodes) => nodes.map((node) => ({ label: node.dataset.label, note: node.dataset.note, said: node.querySelector("[data-batch-note]")?.textContent.replace(/\u00a0/g, " ").trim() })));
    same(lanes[0], { label: "Rover 1", note: "Stopped on a reading of 0.08 m.", said: "Stopped on a reading of 0.08 m." }, "the first lane's line");
    check(lanes.length === 3 && lanes.every((lane) => lane.note === lane.said), `every lane: ${JSON.stringify(lanes)}`);
    check((await t.message()).endsWith("ended on the mark."), `the summary uses the goal's word: ${await t.message()}`);
    measured["batch lanes, seeds 1, 2, 4"] = lanes.map((lane) => lane.note || "(no line)").join(" | ");
    return t;
  },

  "ch6 state lane: text given to plot is bands with a legend that follow the scrubber, and it stays off the Plot tab": async () => {
    const t = await open("ch6-lane", { query: spec({ kind: "rover", scene: "open-room", maxTime: 5, recorder: ["state", "plot:mood", "plot:count", "wheels"], starter: STATES_PROGRAM }) });
    const result = await t.runToEnd();
    check(!result.error, `the program ended with ${result.error?.message}`);
    same(await t.lab.locator("[data-lab-recorder] [data-lane]").evaluateAll((nodes) => nodes.map((node) => node.dataset.lane)), ["state", "plot:mood", "plot:count", "wheels"], "lanes");
    const state = t.lab.locator('[data-lane="state"]');
    same(await state.locator("[data-lane-legend] > span").allInnerTexts(), ["wait", "go"], "the legend names each state once, in the order they came");
    same(await state.getAttribute("data-lane-state"), "wait", "the state when the program ended");
    // Press the lane at 60% of its 3.0 s: the rover was in 'go' then, and the other text lane says 'keen'.
    const track = await state.locator("canvas").boundingBox();
    const press = async (share) => {
      await t.page.mouse.click(track.x + track.width * share, track.y + track.height / 2);
      return t.clock();
    };
    let at = await press(0.6);
    check(Math.abs(at - 1.8) < 0.1, `pressed at 60% of 3.0 s, playback went to ${at} s`);
    same(await state.getAttribute("data-lane-state"), "go", "the state at 1.8 s");
    same(await state.locator("[data-lane-legend] > span[data-on]").allInnerTexts(), ["go"], "the legend marks the state in charge");
    same(await t.lab.locator('[data-lane="plot:mood"]').getAttribute("data-lane-text"), "keen", "a text lane's value at 1.8 s");
    same((await t.lab.locator('[data-lane="plot:mood"] [data-lane-value]').innerText()).trim(), "keen", "the value column of a text lane");
    at = await press(0.2);
    same([await state.getAttribute("data-lane-state"), await t.lab.locator('[data-lane="plot:mood"]').getAttribute("data-lane-text")], ["wait", "calm"], `at ${at} s`);

    // The Plot tab charts the one series of numbers; the two of text are not lines.
    await t.lab.getByRole("tab", { name: /Plot/ }).click();
    await t.lab.locator("[data-lab-plots]").waitFor({ timeout: 5_000 });
    same((await t.lab.getByRole("tab", { name: /Plot/ }).innerText()).replace(/\s+/g, " ").trim(), "Plot 1", "the Plot tab counts series of numbers");
    await t.setCode('for i in range(20):\n    plot("state", "wait" if i < 10 else "go")\n    sleep(0.05)\n');
    await t.runToEnd();
    await t.lab.getByRole("tab", { name: /Plot/ }).click();
    const empty = await t.lab.locator("[data-lab-plots-empty]").innerText();
    check(empty.includes('plot("state", ...) was given text, which is drawn as bands of colour under the picture.'), `the Plot tab of a run that only plotted text: ${empty}`);

    // One kind per series (A3), both ways round.
    await t.setCode('plot("state", 1)\nsleep(0.1)\nplot("state", "follow")\n');
    let wrong = await t.runToEnd();
    same([wrong.error?.message, wrong.error?.line], ['plot("state", ...) was given a number earlier and text now. Use one kind per series.', 3], "a number, then text");
    await t.setCode('plot("gap", "wide")\nsleep(0.1)\nplot("gap", 0.3)\n');
    wrong = await t.runToEnd();
    same(wrong.error?.message, 'plot("gap", ...) was given text earlier and a number now. Use one kind per series.', "text, then a number");
    await t.close();

    // A flight recorder further down the page draws the same lane from the lab's last run.
    const w = await widget({
      lessonLab: { id: "rec6", kind: "rover", scene: "open-room", readOnly: true, maxTime: 5, starter: STATES_PROGRAM },
      recorder: { source: { lab: "rec6" }, lanes: ["state", "wheels"] },
    });
    await playThrough(w);
    const deck = w.page.locator("[data-recorder-deck]");
    await deck.waitFor({ timeout: 10_000 });
    same(await deck.locator("[data-lane]").evaluateAll((nodes) => nodes.map((node) => node.dataset.lane)), ["state", "wheels"], "the flight recorder's lanes");
    same(await deck.locator('[data-lane="state"] [data-lane-legend] > span').allInnerTexts(), ["wait", "go"], "the flight recorder's legend");
    return w;
  },

  "ch6 machine: the diagram stands beside the picture, lights the state in charge, follows the scrubber, and the lab names the state with no way out": async () => {
    let t = await open("ch6-machine", { width: 1280, query: spec({ ...FOLLOW_LAB, starter: CH6.FOLLOWER_STARTER }) });
    const panel = t.lab.locator("[data-lab-machine]");
    same(await panel.locator("[data-machine-box]").evaluateAll((boxes) => boxes.map((box) => box.dataset.machineBox)), ["follow", "back up", "turn around"], "the diagram's boxes");
    same([await panel.getAttribute("data-lab-machine"), await panel.locator("[data-machine-box][data-on]").count()], ["", 0], "nothing is lit before a run");
    const picture = await t.lab.locator("[data-lab-viewport]").boundingBox();
    let box = await panel.boundingBox();
    check(box.x >= picture.x + picture.width - 2 && Math.abs(box.y - picture.y) < 4, `at 1280 px the diagram should stand beside the picture: picture ${JSON.stringify(picture)}, diagram ${JSON.stringify(box)}`);
    const before = await t.lab.boundingBox();
    const checksAt = (await t.lab.locator("[data-lab-checks]").boundingBox()).y;

    // The starter turns round for ever: the lab says which state it never left.
    let result = await t.runToEnd();
    same([result.passed, result.checks.map((c) => c.pass)], [false, [false, true]], "the starter");
    same(result.notes, ["Your rover spent the last 31 s in 'turn around' and never left it. Every state needs a way out."], "the note");
    same((await t.lab.locator("[data-lab-note]").allInnerTexts()).map((text) => spaced(text).trim()), result.notes, "the note in the checks panel");
    same([await panel.getAttribute("data-lab-machine"), await panel.getAttribute("data-lab-machine-changes")], ["turn around", "2"], "the diagram at the end");
    same(await panel.locator("[data-machine-box][data-on]").evaluateAll((boxes) => boxes.map((b) => b.dataset.machineBox)), ["turn around"], "the lit box");
    same(await panel.locator("[data-machine-arrow][data-taken]").count(), 2, "arrows taken");
    // The note is a line more under the checks. Nothing above it moves.
    const noted = (await t.lab.locator("[data-lab-checks]").boundingBox()).y;
    check(Math.abs(noted - checksAt) < 1, `the checks moved: ${checksAt} to ${noted}`);
    // Scrubbing: 4 s in it follows the tape, 9.0 s in it is backing off the box.
    const track = await t.lab.locator('[data-lane="state"] canvas').boundingBox();
    await t.page.mouse.click(track.x + track.width * 0.1, track.y + track.height / 2);
    same([await panel.getAttribute("data-lab-machine"), await panel.getAttribute("data-lab-machine-changes")], ["follow", "0"], `the diagram at ${await t.clock()} s`);
    await t.page.mouse.click(track.x + track.width * 0.225, track.y + track.height / 2);
    same([await panel.getAttribute("data-lab-machine"), await panel.getAttribute("data-lab-machine-changes")], ["back up", "1"], `the diagram at ${await t.clock()} s`);

    // The reference meets the box from both sides.
    await t.setCode(CH6.FOLLOWER);
    result = await t.runToEnd();
    same([result.passed, result.checks[0].message], [true, "All reached, the last at 28.9 s."], "the reference");
    same(await panel.getAttribute("data-lab-machine-changes"), "6", "changes of state in 40 s");
    same(await t.lab.locator("[data-lab-note]").count(), 0, "a run that passes gets no note");
    const after = await t.lab.boundingBox();
    check(Math.abs(after.height - before.height) < 1, `the lab changed height: ${before.height} to ${after.height}`);
    measured["6.1 reference"] = brief(result);

    // A state the diagram does not have, and a program that plots none.
    await t.setCode('robot.drive(0.2, 0)\nfor i in range(20):\n    plot("state", "lost")\n    sleep(0.05)\n');
    await t.runToEnd();
    check((await panel.locator("[data-lab-machine-note]").innerText()).includes("which the diagram does not have"), `the line under the diagram: ${await panel.locator("[data-lab-machine-note]").innerText()}`);
    await t.setCode("robot.drive(0.2, 0)\nsleep(1)\n");
    await t.runToEnd();
    check((await panel.locator("[data-lab-machine-note]").innerText()).includes('The diagram follows plot("state", state).'), `the line under the diagram of a run with no state: ${await panel.locator("[data-lab-machine-note]").innerText()}`);
    await t.close();

    // On a phone the diagram goes under the picture, and nothing spills sideways.
    t = await open("ch6-machine-phone", { width: 390, height: 844, query: spec({ ...FOLLOW_LAB, starter: CH6.FOLLOWER }) });
    await t.runToEnd();
    const small = await t.lab.locator("[data-lab-viewport]").boundingBox();
    box = await t.lab.locator("[data-lab-machine]").boundingBox();
    check(box.y >= small.y + small.height - 2, `at 390 px the diagram should be under the picture: picture ${JSON.stringify(small)}, diagram ${JSON.stringify(box)}`);
    const spill = await t.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(spill <= 0, `the page scrolls sideways by ${spill} px`);
    same(await t.lab.locator('[data-lane="state"] [data-lane-legend] > span').allInnerTexts(), ["follow", "back up", "turn around"], "the legend on a phone");
    return t;
  },

  "ch6 6.2 to 6.4: flicker is counted until the lap is done, a wedged rover is called stuck, and the escapes are counted": async () => {
    // 6.2: one threshold flickers; two do not.
    let t = await open("ch6-edge", { query: spec({ ...EDGE_LAB, starter: CH6.EDGE_PRIORITY }) });
    same(await t.lab.locator("[data-lab-checkpoints] [data-reached]").count(), 0, "no checkpoint is reached before a run");
    let result = await t.runToEnd();
    same([result.passed, result.checks.map((c) => c.pass), result.checks[2].message], [false, [true, true, false], "80 changes of state, about 4 a second. The limit is 30."], "one threshold");
    same(result.notes, ["Your rover changed state 4 times a second."], "the note");
    check((await t.lab.locator("[data-lab-checkpoints] > *").count()) === 4, "the four checkpoints are drawn as rings");
    await t.setCode(CH6.EDGE_HYSTERESIS);
    result = await t.runToEnd();
    same([result.passed, result.checks[2].message], [true, "22 changes of state."], "two thresholds");
    measured["6.2 hysteresis"] = brief(result);
    await t.close();

    // 6.3: the starter wedges in the stool; the bumper rule frees it there and not in the pocket; the timeout frees it everywhere.
    t = await open("ch6-wander", { query: spec({ ...WANDER_LAB, starter: CH6.WANDER_STARTER }) });
    check((await t.lab.locator("[data-lab-stools]").count()) === 1, "the stool's seat is drawn over its legs");
    result = await t.runToEnd();
    // With no bumper rule the rover scrapes past the pocket's corner: it is the stool that catches the starter.
    same(result.variants.map((one) => one.passed), [false, true, true, true], `the starter: ${brief(result)}`);
    same(result.variants[0].checks[0].message, "Stuck at 21.5 s: the rover's centre had not moved 5 cm since 1.5 s, when it was in 'explore'.", "the stool");
    check((await t.lab.innerText()).includes("Stuck"), "the picture should carry a Stuck badge at the end of a stuck run");
    await t.setCode(CH6.WANDER_BUMPER);
    result = await t.runToEnd();
    same(result.variants.map((one) => one.passed), [true, false, false, false], `the bumper rule alone: ${brief(result)}`);
    same(result.variants.slice(1).map((one) => one.checks[0].short), ["stuck at 22.2 s", "stuck at 40.0 s", "stuck at 39.5 s"], "the pocket, seeds 1 to 3");
    await t.setCode(CH6.WANDER_TIMEOUT);
    result = await t.runToEnd();
    same([result.passed, result.variants.map((one) => one.passed)], [true, [true, true, true, true]], `with the timeout: ${brief(result)}`);
    same(await t.statusText(), "Passed in all 4 cases", "the status line");
    await t.close();

    // 6.4: an escape every 10 s on open floor is a bug the count finds.
    t = await open("ch6-bug", { query: spec({ ...BUG_LAB, starter: CH6.BUG_STARTER }) });
    result = await t.runToEnd();
    same([result.passed, result.checks[0].message], [false, "Changed into 'escape' 5 times: at 10.1, 20.1, 30.2, 40.2 and 50.3 s. The limit is once."], "the bug");
    await t.setCode(CH6.BUG_FIXED);
    result = await t.runToEnd();
    same([result.passed, result.checks[0].message], [true, "Never changed into 'escape'."], "the fix");
    return t;
  },

  "ch6 coverage and falls: the floor is tinted where the rover has been, Covered counts it, and going over the edge ends the run": async () => {
    const t = await open("ch6-vacuum", { width: 1280, query: spec({ ...VACUUM_LAB, starter: CH6.VACUUM_NO_FLOOR }) });
    same([await t.lab.locator("[data-lab-drops]").count(), await t.lab.locator("[data-lab-stools]").count()], [1, 1], "the stairs and the stools' seats are drawn before a run");
    check((await t.lab.locator("[data-lab-drops]").innerText().catch(() => "")).includes("Stairs") || (await t.lab.locator("[data-lab-drops] text").allTextContents()).includes("Stairs"), "the drop is labelled Stairs");
    same(await t.lab.locator("[data-lab-covered]").getAttribute("data-lab-covered"), "0", "nothing is covered before a run");
    let result = await t.runToEnd();
    same(
      result.checks.map((c) => c.message),
      ["Covered 34% of the floor. It needs 80%. The run ended when the rover fell.", "Never stuck.", "Fell down the stairs at 78.5 s, in 'explore'."],
      "without a floor check",
    );
    check(Math.abs(result.time - 78.5) < 0.1, `the run should end at the fall: ${result.time}`);
    check((await t.statusText()).startsWith("Fell down the stairs at 78.5 s"), `the status line: ${await t.statusText()}`);
    same(await t.lab.locator("[data-lab-covered]").getAttribute("data-lab-covered"), "34", "the Covered readout at the end");
    check((await t.lab.locator("[data-lab-cover]").count()) === 1, "the covered floor is tinted");
    check((await t.lab.locator("[data-lab-fall]").count()) === 1, "the fall is marked in the picture");
    check((await t.lab.locator("[data-lab-viewport]").innerText()).includes("Fell down the stairs at 78.5 s"), "the badge over the picture");
    check(spaced(await t.consoleText()).includes("The rover fell down the stairs at 78.5 s, so the run ends here."), `the console: ${(await t.consoleText()).slice(-200)}`);
    // The fall can be played again: scrub back and the tint, the number and the badge go back with it.
    const track = await t.lab.locator('[data-lane="state"] canvas').boundingBox();
    await t.page.mouse.click(track.x + track.width * 0.25, track.y + track.height / 2);
    const earlier = Number(await t.lab.locator("[data-lab-covered]").getAttribute("data-lab-covered"));
    check(earlier > 0 && earlier < 34, `a quarter of the way in, Covered should be part of 34%: ${earlier}`);
    same(await t.lab.locator("[data-lab-fall]").count(), 0, "no fall mark before the fall");
    check(!(await t.lab.locator("[data-lab-viewport]").innerText()).includes("Fell down"), "no badge before the fall");

    // The reference: ten minutes of floor, worked out in a moment and played in step.
    await t.setCode(CH6.VACUUM);
    const pressed = Date.now();
    result = await t.runToEnd();
    measured["6.5 practice room, 600 s: wall-clock to the result"] = `${((Date.now() - pressed) / 1000).toFixed(1)} s`;
    same(result.checks.map((c) => c.message), ["Covered 80% by 291 s, and 92% by the end.", "Never stuck.", "Stayed on the floor."], "the reference");
    same([result.passed, await t.lab.locator("[data-lab-covered]").getAttribute("data-lab-covered")], [true, "92"], "the reference");
    measured["6.5 practice room"] = brief(result);
    return t;
  },

  "ch6 project: Run all draws ten rooms from the pool, and a check marked always has to hold in every one": async () => {
    let t = await open("ch6-project", { width: 1280, query: spec({ ...VACUUM_LAB, starter: CH6.VACUUM }) });
    check((await t.lab.locator("[data-check-always]").count()) === 0, "a lab with no cases does not say 'in every room'");
    let result = await race(t);
    same([result.run, result.passed, result.variants.length], ["project", true, 10], `Run all with the reference: ${brief(result)}`);
    same(await t.lab.locator("[data-variant]").allInnerTexts(), Array.from({ length: 10 }, (_, i) => `Room ${i + 1}`), "the rooms' names");
    same(await t.statusText(), "Passed on all 10 rooms", "the status line");
    same(await t.passes(), 1, "onPass after Run all");
    check((await t.lab.locator("[data-check-always]").count()) === 1, "the check that no room may fail says so");
    measured["6.5 Run all, reference"] = result.variants.map((one) => one.checks[0].short).join(", ");
    // The link to the run names its rooms.
    await t.page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await t.lab.locator("[data-lab-replay-link]").click();
    await t.until(() => document.querySelector("[data-lab-replay-link]")?.dataset.labReplayLink === "copied", null, 5_000, "the link to be copied");
    const packed = await unpackReplay(readReplayLink(await t.page.evaluate(() => navigator.clipboard.readText())));
    same([packed.rooms?.length, /^vacuum-room-\d+$/.test(packed.variant?.scene ?? "")], [10, true], `what the link carries: ${JSON.stringify({ ...packed, code: "…" })}`);
    // Opened, the link makes the same room and the same run again, with the state lane over the wheels and the floor it covered.
    const length = (await t.lab.locator("[data-lab-clock]").innerText()).replace(/\s+/g, "").split("/")[1];
    await t.page.goto(await t.page.evaluate(() => navigator.clipboard.readText()), { waitUntil: "domcontentloaded" });
    await t.until(() => Number(document.querySelector("[data-recorder-deck] [data-lab-clock]")?.dataset.t) >= 0 && document.querySelectorAll("[data-recorder-deck] [data-lane]").length > 1, null, 90_000, "the replay page to work out the run");
    const lane = await t.page.locator("[data-recorder-deck] [data-lane] .cursor-pointer").first().boundingBox();
    await t.page.mouse.click(lane.x + lane.width * 0.99, lane.y + lane.height / 2);
    await t.until(() => Number(document.querySelector("[data-recorder-deck] [data-lab-clock]").dataset.t) > 500, null, 5_000, "the replay to go near its end");
    const replayed = await t.page.evaluate(() => ({
      lanes: [...document.querySelectorAll("[data-recorder-deck] [data-lane]")].map((node) => node.dataset.lane),
      length: document.querySelector("[data-recorder-deck] [data-lab-clock]").textContent.replace(/\s+/g, "").split("/")[1],
      room: /Room \d+/.exec(document.querySelector("[data-replay-lab] [data-recorder-deck]").textContent)?.[0],
      tint: document.querySelectorAll("[data-replay-lab] [data-lab-cover]").length,
    }));
    same(replayed, { lanes: ["state", "wheels"], length, room: "Room 1", tint: 1 }, "the replay page");
    await t.close();

    // Without a floor check it falls in nearly every room.
    t = await open("ch6-project-falls", { width: 1280, query: spec({ ...VACUUM_LAB, starter: CH6.VACUUM_NO_FLOOR }) });
    result = await race(t);
    check(!result.passed && result.variants.filter((one) => !one.passed).length >= 8, `without a floor check: ${brief(result)}`);
    // The line under the button counts the rooms that broke the check no room may fail, beside the rooms that passed.
    const fell = result.broken?.length ?? 0;
    const good = result.variants.filter((one) => one.passed).length;
    same(await t.statusText(), `${good} of 10 rooms passed. ${fell} rooms ended in a fall.`, "the status line after falls");
    await t.close();

    // Two cases of three are enough for this lab, and two pass. The third falls, which no case may do.
    t = await open("ch6-always", { query: spec(ALWAYS_LAB) });
    result = await t.runToEnd();
    same([result.passed, result.variants.map((one) => one.passed)], [false, [true, true, false]], `two of three: ${brief(result)}`);
    same(result.broken?.map((b) => [b.world, b.check.message]), [["Top", "Fell down the stairs at 4.0 s."]], "what broke the run");
    const said = (await t.lab.locator("[data-lab-broken]").innerText()).replace(/\s+/g, " ");
    check(said.startsWith("2 of 3 cases passed, which would be enough, but Top failed a check that no case may fail."), `the verdict: ${said}`);
    check((await t.lab.locator("[data-check-always]").count()) === 1, "the check says it has to hold in every case");
    same(await t.passes(), 0, "onPass");
    // Without `always`, two of three is a pass.
    await t.close();
    t = await open("ch6-always-off", { query: spec({ ...ALWAYS_LAB, checks: [ALWAYS_LAB.checks[0], { type: "no-falls" }] }) });
    result = await t.runToEnd();
    same([result.passed, result.broken], [true, undefined], `the same lab without always: ${brief(result)}`);
    return t;
  },

  "ch6 recorders: a recorder and a clip colour the states as the lab does, and the legend fits a phone": async () => {
    const program = 'plot("state", "wait")\nsleep(1)\nplot("state", "go")\nrobot.wheels(0.5, 0.5)\nsleep(1)\nrobot.stop()\n';
    const legend = (root) => root.locator('[data-lane="state"] [data-lane-legend] > span').evaluateAll((nodes) => nodes.map((node) => `${node.textContent.trim()}=${node.querySelector("span").style.background.replace(/var\(--|\)/g, "")}`));
    // By itself a state lane colours the states in the order they came: "wait" is first here, so it is green.
    // The lab's machine names "go" first, and a recorder of that lab takes its order. It shows the state lane without being asked.
    const t = await widget({
      lessonLab: { id: "rec6", kind: "rover", scene: "pad-strip", readOnly: true, maxTime: 4, recorder: ["state", "wheels"], machine: { states: ["go", "wait"], arrows: [{ from: "wait", to: "go", label: "1 s passed" }] }, starter: program },
      recorder: { source: { lab: "rec6" } },
    });
    await playThrough(t);
    const deck = t.page.locator("[data-recorder-deck]");
    await deck.locator('[data-lane="state"]').waitFor({ timeout: 10_000 });
    same(await deck.locator("[data-lane]").evaluateAll((nodes) => nodes.map((node) => node.dataset.lane)), ["state", "wheels"], "the lanes of a recorder that asked for none");
    same(await legend(t.page.locator("[data-lab-recorder]").first()), ["go=green", "wait=red"], "the lab's legend");
    same(await legend(deck), ["go=green", "wait=red"], "the recorder's legend");
    await t.close();

    // A clip is told the states. Five of them fit under the lane at 390 px.
    const clip = {
      replay: { scene: "pad-strip", duration: 3, code: program },
      lanes: ["state", "wheels"],
      question: "Why does the rover wait?",
      options: [{ label: "It starts in wait", correct: true }, { label: "The wheels are slow" }],
      cause: { t: 1, label: "The state changes here." },
    };
    let c = await widget({ clip });
    await c.until(() => document.querySelector("[data-clip-quiz]").dataset.clipStatus === "ready", null, 90_000, "the clip's run to be worked out");
    same(await legend(c.page.locator("[data-clip-quiz]")), ["wait=green", "go=red"], "a clip not told the states");
    await c.close();
    const vacuum = { ...clip, replay: { ...clip.replay, code: program.replace('"wait"', '"turn"').replace('"go"', '"explore"') }, states: ["explore", "back up", "turn", "escape", "dash"] };
    c = await widget({ clip: vacuum }, { width: 390, height: 844, phone: true });
    await c.until(() => document.querySelector("[data-clip-quiz]").dataset.clipStatus === "ready", null, 90_000, "the clip's run to be worked out");
    same(await legend(c.page.locator("[data-clip-quiz]")), ["explore=green", "back up=red", "turn=orange", "escape=violet", "dash=cyan"], "a clip told the states");
    const fits = await c.page.locator('[data-clip-quiz] [data-lane="state"] [data-lane-legend]').evaluate((node) => node.scrollWidth - node.clientWidth);
    check(fits <= 0, `the legend of five states should fit at 390 px: ${fits} px too wide`);
    same(await c.overflow(), 0, "page overflow at 390 px");
    return c;
  },

  "ch6 authoring: a start over the stairs, and a check the scene cannot answer, are said in plain words": async () => {
    let t = await open("ch6-bad-start", { query: spec({ kind: "rover", scene: { base: "vacuum-practice", start: { x: -1.15, y: 0.48, theta: 0 } }, starter: "robot.stop()\n" }) });
    const problem = await t.page.locator("[data-codelab-problem]").innerText();
    check(problem.includes('The rover starts at (-1.15, 0.48), which is over the drop "Stairs": it would fall before the program ran. Move the start or the drop.'), `a start over the drop: ${problem}`);
    await t.close();
    t = await open("ch6-bad-check", { query: spec({ kind: "rover", scene: "open-room", maxTime: 3, checks: [{ type: "no-falls" }, { type: "state-changes", max: 3, until: "kitchen" }], starter: "robot.drive(0.2, 0)\nsleep(1)\n" }) });
    const result = await t.runToEnd();
    same(result.checks.map((c) => c.message), ["This scene has no drops, so there is nowhere to fall. Give the scene `drops`.", "This scene has no goal called “kitchen”."], "checks the scene cannot answer");
    return t;
  },

  "ch6 dev page: /dev/deciding opens every lab, and the state machine view follows the lab it names": async () => {
    const t = await open(null, { path: "/dev/deciding", width: 1280, height: 1000 });
    // Each step is opened by the lesson's Continue button: thirteen steps, twelve presses.
    for (let step = 2; step <= 13; step++) {
      await t.until(
        (wanted) => {
          const steps = document.querySelectorAll("[data-step]").length;
          if (steps >= wanted) return true;
          [...document.querySelectorAll("button")].find((button) => button.textContent.trim() === "Continue" && !button.disabled)?.click();
          return false;
        },
        step,
        30_000,
        `step ${step} of /dev/deciding`,
      );
    }
    const ids = await t.page.locator("[data-codelab]").evaluateAll((labs) => labs.map((lab) => lab.dataset.codelab));
    same(
      ids,
      ["racer", "follower", "no-guard", "wall", "edge-1", "edge-2", "wander-1", "wander-2", "bug", "vacuum", "fall", "home"].map((name) => `dev-deciding-${name}`),
      "the labs on the page",
    );
    check((await t.page.locator("[data-codelab-problem]").count()) === 0, `a lab on the page could not be set up: ${await t.page.locator("[data-codelab-problem]").allInnerTexts()}`);
    // The view that names the follower lab shows that lab's last run.
    const follower = t.page.locator('[data-codelab="dev-deciding-follower"]');
    await follower.locator("[data-lab-run]").click();
    await t.until(
      () => {
        const lab = document.querySelector('[data-codelab="dev-deciding-follower"]');
        const skip = lab.querySelector('button[aria-label="Skip to the result"]:not(:disabled)');
        if (lab.dataset.phase === "live" && skip) skip.click();
        return lab.dataset.phase === "ended";
      },
      null,
      60_000,
      "the follower's run to end",
    );
    const view = t.page.locator("[data-machine]");
    await t.until(() => document.querySelector("[data-machine]")?.dataset.machine === "turn around", null, 10_000, "the state machine view to follow the lab");
    same([await view.getAttribute("data-machine"), await view.getAttribute("data-machine-changes")], ["turn around", "2"], "the view at the end of the starter's run");
    check((await view.locator("[data-machine-lane]").count()) === 1, "the view draws the lab's states as a lane");
    const spill = await t.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(spill <= 0, `the page scrolls sideways by ${spill} px`);
    return t;
  },

  /* ---- the lift of lessons 5.5 and 5.6: a motor lab that reads in centimetres ---- */

  "lift: the picture, the height in cm on the header, the plot and the checks, and the command lane with its limit": async () => {
    let t = await open("lift", { query: spec({ kind: "motor", scene: "lift-empty", maxTime: 3, ghosts: 3, recorder: ["command"], checks: LIFT.D_CHECKS, notes: LIFT.D_NOTES, starter: LIFT.withKd(0) }) });
    const header = () => headerOf(t);
    const drawn = () => t.lab.locator("[data-lab-viewport] svg text").allTextContents().then((all) => all.map((one) => one.trim()));
    const lift = () => t.lab.locator("[data-lab-lift]").getAttribute("data-lab-lift");
    // Before any run: the lift at rest, with its ruler, and a plot whose axis and line are in centimetres.
    check((await t.lab.locator("[data-lab-lift]").count()) === 1 && (await t.lab.locator("[data-lab-lift-loaded]").count()) === 0, "the empty lift is drawn, with no package");
    same([await lift(), await header()], ["0.0", "Input 0.0 V Height 0.00 cm"], "the lift at rest");
    let texts = await drawn();
    for (const wanted of ["Height (cm)", "10 cm shelf", "0", "5", "10", "15", "cm"]) check(texts.includes(wanted), `the picture and the plot say "${wanted}": ${JSON.stringify(texts)}`);
    check(!texts.some((text) => /rad/.test(text)), `nothing on the stage is in radians: ${JSON.stringify(texts)}`);
    same(await t.lab.locator("[data-check]").allInnerTexts().then((all) => all.map((one) => spaced(one).trim().split("\n")[0])), ["Never above 10.3 cm", "Within 2 mm of 10 cm from 1.3 s on"], "the checks as the lesson labels them");

    // P alone: over the mark, and late. The sentences are in centimetres.
    let result = await t.runToEnd();
    same(
      result.checks.map((c) => c.message),
      ["Reached 12.02 cm, which is 2.02 cm past 10 cm. The limit is 0.3 cm past (3% of the step).", "The height only stayed within ±0.2 cm of 10 cm from 1.83 s on. It has to get there by 1.3 s."],
      "what the checks say about P alone",
    );
    check(/^Input -?0\.\d V Height (9\.9|10\.0)\d cm$/.test(await header()), `the header at the end of the run: "${await header()}"`);
    check(Math.abs(Number(await lift()) - 10) <= 0.1, `the picture's platform is at the mark: ${await lift()} cm`);
    check((await t.lab.locator("[data-lab-lift-contact]").count()) === 0, "nothing is in the platform's way at 10 cm");

    // The command lane: what the motor was given, with the limit marked. A third of a second in, it is flat out.
    const lane = t.lab.locator('[data-lane="command"]');
    check((await lane.count()) === 1, "the recorder strip has a command lane");
    const box = await lane.locator("canvas").boundingBox();
    await t.page.mouse.click(box.x + box.width * 0.1, box.y + box.height / 2);
    await t.until(() => document.querySelector('[data-lane="command"] [data-lane-value]')?.textContent.replace(/\s+/g, " ").trim() === "6.0 V", null, 5_000, "the command lane to read 6.0 V at 0.3 s");
    check(/^Input 6\.0 V Height [0-4]\.\d\d cm$/.test(await header()), `the header at 0.3 s: "${await header()}"`);
    check(Number(await lift()) > 0.5 && Number(await lift()) < 5, `the picture follows the moment chosen: ${await lift()} cm`);

    // The gain that passes, with the run before it left behind as a ghost.
    await t.setCode(LIFT.D_SOLUTION);
    result = await t.runToEnd();
    same([result.passed, result.checks.map((c) => c.message)], [true, ["Peak overshoot 0.8%.", "Within ±0.2 cm from 0.88 s on."]], "the reference run");
    same(await t.lab.locator("[data-lab-ghost-lines]").getAttribute("data-lab-ghost-lines"), "1", "ghost lines on the plot");

    // The sign the wrong way round: the note quotes the peak in centimetres.
    await t.setCode(LIFT.D_SIGN_SWAPPED);
    result = await t.runToEnd();
    same(result.notes, ["Peaked at 15.4 cm. While the error shrinks, the D term should pull back, not push."], "the note for the swapped sign");
    same(await t.lab.locator("[data-lab-note]").allInnerTexts().then((all) => all.map((one) => spaced(one).trim())), ["Peaked at 15.4 cm. While the error shrinks, the D term should pull back, not push."], "the note on the page");

    // Driven past everything: the plot and the header keep the true number, and the picture stops at the spool and marks it.
    await t.setCode("motor.set(6)\nsleep(1.5)\n");
    result = await t.runToEnd();
    check(Number(await lift()) > 30, `the lift's own number is the true height: ${await lift()} cm`);
    check(/Height 3\d\.\d\d cm$/.test(await header()), `the header says the true height: "${await header()}"`);
    check((await t.lab.locator("[data-lab-lift-contact]").count()) === 1, "the hook has met the spool, and the picture marks it");
    // What the program asked for, before the limit cut it, is a plot of its own beside what the motor was given.
    await t.close();
    const asked = await open("lift", { query: spec({ kind: "motor", scene: "lift-empty", maxTime: 2, recorder: ["command", "plot:command"], starter: "while clock() < 1:\n    command = 30 * (10 - motor.angle() * 2)\n    plot('command', command)\n    motor.set(command)\n    sleep(0.02)\n" }) });
    await asked.runToEnd();
    same(await asked.lab.locator("[data-lane]").evaluateAll((lanes) => lanes.map((lane) => lane.dataset.lane)), ["command", "plot:command"], "the two lanes");
    const first = await asked.lab.locator('[data-lane="command"] canvas').boundingBox();
    await asked.page.mouse.click(first.x + 3, first.y + first.height / 2);
    await asked.until(() => document.querySelector('[data-lane="command"] [data-lane-value]')?.textContent.replace(/\s+/g, " ").trim() === "6.0 V", null, 5_000, "the motor's lane to read the 6 V it was given");
    check(/^(29\d|300)/.test(await asked.lab.locator('[data-lane="plot:command"] [data-lane-value]').innerText()), `the plot's lane reads what the program asked for: ${await asked.lab.locator('[data-lane="plot:command"] [data-lane-value]').innerText()}`);
    await asked.close();
    t = await open("lift", { query: spec({ kind: "motor", scene: "lift-empty", maxTime: 3, starter: LIFT.withKd(0) }) });
    // And down into the floor.
    await t.setCode("motor.set(-3)\nsleep(0.5)\n");
    await t.runToEnd();
    check(Number(await lift()) < 0 && (await t.lab.locator("[data-lab-lift-contact]").count()) === 1, `the platform on the floor is marked too: ${await lift()} cm`);
    return t;
  },

  "lift: at 390 px the picture keeps its ruler, nothing is cut off and the page does not scroll sideways": async () => {
    const t = await open("lift", { width: 390, height: 844, context: { isMobile: true, hasTouch: true }, query: spec({ kind: "motor", scene: "lift-package", maxTime: 5, recorder: ["command"], checks: LIFT.WINDUP_CHECKS, notes: LIFT.WINDUP_NOTES, starter: LIFT.WINDUP_STARTER }) });
    await t.run();
    await t.phase("live", 60_000).catch(() => {});
    await t.until(
      () => {
        const root = document.querySelector("[data-codelab]");
        const skip = root?.querySelector('button[aria-label="Skip to the result"]:not(:disabled)');
        if (root?.dataset.phase === "live" && skip) skip.click();
        return root?.dataset.phase === "ended";
      },
      null,
      60_000,
      "the run to end",
    );
    const facts = await t.page.evaluate(() => {
      const picture = document.querySelector("[data-lab-lift]");
      const view = document.querySelector("[data-lab-viewport]");
      const box = picture.getBoundingClientRect();
      const inside = (rect) => rect.left >= box.left - 0.5 && rect.right <= box.right + 0.5 && rect.top >= box.top - 0.5 && rect.bottom <= box.bottom + 0.5;
      const labels = [...picture.querySelectorAll("svg text")].map((node) => ({ text: node.textContent.trim(), inside: inside(node.getBoundingClientRect()), height: node.getBoundingClientRect().height }));
      const plot = [...view.querySelectorAll("svg text")].filter((node) => !picture.contains(node)).map((node) => {
        const rect = node.getBoundingClientRect();
        const frame = view.getBoundingClientRect();
        return { text: node.textContent.trim(), inside: rect.left >= frame.left - 0.5 && rect.right <= frame.right + 0.5 && rect.top >= frame.top - 0.5 && rect.bottom <= frame.bottom + 0.5 };
      });
      const values = document.querySelector("[data-lab-values]").getBoundingClientRect();
      return {
        spill: document.documentElement.scrollWidth - window.innerWidth,
        picture: { width: Math.round(box.width), height: Math.round(box.height), left: box.left, right: box.right },
        labels,
        plot,
        plotWidth: Math.round(view.getBoundingClientRect().width - box.width),
        values: { left: values.left, right: values.right, text: document.querySelector("[data-lab-values]").innerText.replace(/\s+/g, " ").trim() },
        lane: document.querySelector('[data-lane="command"]')?.getBoundingClientRect().width ?? 0,
      };
    });
    check(facts.spill <= 0, `the page scrolls sideways by ${facts.spill} px`);
    check(facts.picture.width >= 138 && facts.picture.height >= 180, `the lift is drawn ${facts.picture.width} by ${facts.picture.height} px`);
    for (const wanted of ["0", "5", "10", "15", "cm"]) {
      const label = facts.labels.find((one) => one.text === wanted);
      check(label?.inside && label.height >= 9, `the ruler's "${wanted}" is inside the picture and readable: ${JSON.stringify(label)}`);
    }
    check(facts.plotWidth >= 150, `the plot beside the lift is ${facts.plotWidth} px wide`);
    for (const wanted of ["Height (cm)", "10 cm shelf"]) check(facts.plot.find((one) => one.text === wanted)?.inside, `the plot's "${wanted}" is not cut off: ${JSON.stringify(facts.plot.filter((one) => one.text === wanted))}`);
    check(facts.values.left >= 0 && facts.values.right <= 390, `the header's numbers fit the screen: ${JSON.stringify(facts.values)}`);
    check(/Height \d+\.\d\d cm$/.test(readable(facts.values.text)), `the header on a phone: "${facts.values.text}"`);
    check(facts.lane > 250, `the command lane is ${facts.lane} px wide`);
    return t;
  },

  "lift with the package: the gap to the line is shaded when the scene asks, and the picture stops under the upper shelf": async () => {
    let t = await open("lift", { query: spec({ kind: "motor", scene: { base: "lift-package", shade: true }, readOnly: true, maxTime: 4, recorder: ["command"], starter: LIFT.SAG }) });
    const header = () => headerOf(t);
    await t.runToEnd();
    check((await t.lab.locator("[data-lab-lift-loaded]").count()) === 1, "the package is on the platform");
    same(await header(), "Input 1.5 V Height 9.00 cm", "where the package rests, and what holds it there");
    check((await t.lab.locator('[data-plot-area="gap"]').count()) === 1, "the gap between the height and the 10 cm line is shaded");
    const said = await t.lab.locator("[data-lab-viewport] [role=img]").last().getAttribute("aria-label");
    check(/Height over time, with a line at 10 cm shelf\. The gap between the two is shaded\./.test(said ?? ""), `the plot's description: "${said}"`);
    check((await t.lab.locator("[data-lab-lift-contact]").count()) === 0, "at 9 cm the package touches nothing");
    await t.close();

    // Without `shade` nothing is filled in. A total with no time step sends the package into the shelf above.
    t = await open("lift", { query: spec({ kind: "motor", scene: { base: "lift-package", duration: 5 }, maxTime: 5, checks: LIFT.I_CHECKS, notes: LIFT.I_NOTES, starter: LIFT.I_NO_DT }) });
    const result = await t.runToEnd();
    check((await t.lab.locator("[data-plot-area]").count()) === 0, "no shaded gap unless the scene asks for one");
    same(result.checks.map((c) => c.message), ["Final height is 21.94 cm, which is 11.94 cm away from 10 cm."], "the check, in centimetres");
    same(result.notes, ["Peaked at 23.7 cm. Each pass should add the error times the 0.02 s the pass lasts."], "the note");
    check((await t.lab.locator("[data-lab-lift-contact]").count()) === 1, "the package is against the upper shelf, and the picture marks it");
    check(/Height 21\.9\d cm$/.test(await headerOf(t)), `the header keeps the true number: "${await headerOf(t)}"`);
    return t;
  },

  "motor labs without a unit of their own look as they did: a dial, radians, no command lane unless asked": async () => {
    const t = await open("motor-step");
    const texts = await t.lab.locator("[data-lab-viewport] svg text").allTextContents().then((all) => all.map((one) => one.trim()));
    check(texts.includes("Angle (rad)") && texts.includes("Target"), `the plot's axis and line: ${JSON.stringify(texts)}`);
    check((await t.lab.locator("[data-lab-lift]").count()) === 0 && (await t.lab.locator("[data-lab-shown]").count()) === 0, "no lift and no height on a bench motor");
    await t.runToEnd();
    const header = await headerOf(t);
    check(/^Input -?\d+\.\d V Angle -?\d+\.\d\d rad$/.test(header), `the header of a bench motor: "${header}"`);
    check((await t.lab.locator('[data-lane="command"]').count()) === 0, "no command lane unless the lesson asks for one");
    return t;
  },

  "two labs, one storageKey: the second shows what the first wrote without a reload, and each has its own pass": async () => {
    const scene = { base: "lift-package", duration: 5 };
    const mine = `# written in task 1\n${LIFT.I_SOLUTION}`;
    const pair = {
      lessonLab: { id: "pair-one", storageKey: "pair-lift", kind: "motor", scene, maxTime: 5, checks: LIFT.I_CHECKS, notes: LIFT.I_NOTES, hints: ["first hint of task 1"], starter: LIFT.I_STARTER, solution: LIFT.I_SOLUTION },
      second: { id: "pair-two", storageKey: "pair-lift", kind: "motor", scene, maxTime: 5, recorder: ["command"], checks: LIFT.WINDUP_CHECKS, notes: LIFT.WINDUP_NOTES, hints: ["first hint of task 2"], starter: LIFT.WINDUP_STARTER, solution: LIFT.WINDUP_SOLUTION },
      predict: {
        question: "Why did the package fly to 12 cm before settling?",
        options: [{ label: "The I term piled up while the motor was already at full power", correct: true }, { label: "The D term is too big", feedback: "D was the same in 5.5." }],
        explain: "For the first half second the motor is at its 6 V limit.",
      },
      step: true,
    };
    let t = await widget(pair);
    const lab = (id) => t.page.locator(`[data-codelab="${id}"]`);
    const code = (id) => lab(id).locator(".cm-content:visible").first().evaluate((node) => [...node.querySelectorAll(".cm-line")].map((line) => line.textContent).join("\n"));
    const write = async (id, text) => {
      const editor = lab(id).locator(".cm-content:visible").first();
      await editor.click();
      await t.page.keyboard.press("ControlOrMeta+a");
      await editor.evaluate((node, pasted) => {
        const data = new DataTransfer();
        data.setData("text/plain", pasted);
        node.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      }, text);
    };
    /** Press Run in one lab and wait for its playback to be over. Returns the state of its checks. */
    const play = async (id) => {
      await t.page.evaluate((name) => (window.__ranLab = document.querySelector(`[data-codelab="${name}"]`).dataset.phase === "ended" ? "again" : "first"), id);
      await lab(id).locator("[data-lab-run]").click();
      await t.until(
        (name) => {
          const root = document.querySelector(`[data-codelab="${name}"]`);
          if (root.dataset.phase !== "ended") window.__ranLab = "seen";
          const skip = root.querySelector('button[aria-label="Skip to the result"]:not(:disabled)');
          if (root.dataset.phase === "live" && skip) skip.click();
          return window.__ranLab === "seen" && root.dataset.phase === "ended";
        },
        id,
        90_000,
        `the run of ${id} to end`,
      );
      return lab(id).locator("[data-check]").evaluateAll((nodes) => nodes.map((node) => node.dataset.check));
    };
    const stored = () => t.page.evaluate(() => JSON.parse(window.localStorage.getItem("setpoint:codelab:pair-lift") ?? "null"));
    const trim = (text) => text.replace(/\s+$/gm, "").trim();
    await lab("pair-two").waitFor({ timeout: 60_000 });

    // Each opens with its own starter, and the second waits for the prediction.
    same([trim(await code("pair-one")), trim(await code("pair-two"))], [trim(LIFT.I_STARTER), trim(LIFT.WINDUP_STARTER)], "the two starters");
    check((await lab("pair-two").locator("[data-lab-run][data-locked]").count()) === 1, "the lab inside the panel cannot run before the prediction");
    check((await lab("pair-one").locator("[data-lab-run][data-locked]").count()) === 0, "the lab outside the panel can");

    // What is written in the first is in the second half a second later, with no reload.
    await write("pair-one", mine);
    await t.until((first) => document.querySelector('[data-codelab="pair-two"] .cm-content')?.textContent.includes(first), "# written in task 1", 5_000, "the second lab to show the first lab's program");
    same(trim(await code("pair-two")), trim(mine), "the second lab's program");

    // Task 1 passes. That is task 1's pass alone.
    same(await play("pair-one"), ["pass"], "task 1's check");
    await t.until(() => JSON.parse(window.localStorage.getItem("setpoint:codelab:pair-lift") ?? "{}").others?.["pair-one"]?.passed === true, null, 5_000, "task 1's pass to be stored");
    same((await stored()).others, { "pair-one": { passed: true } }, "what is stored about each lab");
    same([await lab("pair-one").locator("[data-lab-checks]").getAttribute("data-passed"), await lab("pair-two").locator("[data-lab-checks]").getAttribute("data-passed")], ["true", "false"], "which lab shows itself passed");
    same([await lab("pair-one").locator('[data-lab-solution="unlocked"]').count(), await lab("pair-two").locator('[data-lab-solution="unlocked"]').count()], [1, 0], "whose solution is open");
    check((await t.bar()) === null || !(await t.bar()).open, "the step is still held");

    // The prediction, then task 1's program run again in the second lab: it is the windup, and the panel says why.
    await t.page.getByRole("radio", { name: /The D term is too big/ }).click();
    await t.page.getByRole("button", { name: "Lock it in" }).click();
    await t.until(() => document.querySelector("[data-predict]")?.dataset.predict === "ready", null, 5_000, "the prediction to be locked in");
    same(await play("pair-two"), ["fail", "fail"], "task 1's program under task 2's checks");
    same(
      await lab("pair-two").locator("[data-check-message]").allInnerTexts().then((all) => all.map((one) => spaced(one).trim())),
      ["Reached 11.97 cm, which is 1.97 cm past 10 cm. The limit is 0.5 cm past (5% of the step).", "The height only stayed within ±0.2 cm of 10 cm from 3.95 s on. It has to get there by 2 s."],
      "what task 2's checks say about it",
    );
    await t.until(() => document.querySelector("[data-predict]")?.dataset.predict === "done", null, 5_000, "the panel to show the outcome");
    check((await t.page.getByText("For the first half second the motor is at its 6 V limit.").count()) === 1, "the panel explains the windup after the run");
    // The panel is satisfied; task 2's lab still holds the step.
    await t.page.waitForTimeout(300);
    let bar = await t.bar();
    check(bar && !bar.open, `the step is held until task 2 passes: ${JSON.stringify(bar)}`);
    same((await stored()).others, { "pair-one": { passed: true }, "pair-two": { failed: 1 } }, "one failed run, in task 2's name");

    // A reload: both show the program, task 1 is still passed, and task 2 is not.
    await t.page.reload({ waitUntil: "domcontentloaded" });
    await lab("pair-two").waitFor({ timeout: 60_000 });
    await t.until(() => document.querySelector('[data-codelab="pair-two"] .cm-content')?.textContent.includes("# written in task 1") && document.querySelector('[data-codelab="pair-one"] .cm-content')?.textContent.includes("# written in task 1"), null, 10_000, "both labs to show the stored program after a reload");
    await t.until(() => document.querySelectorAll('[data-codelab="pair-one"] [data-lab-solution="unlocked"]').length === 1, null, 5_000, "task 1 to remember its pass");
    same(await lab("pair-two").locator('[data-lab-solution="unlocked"]').count(), 0, "task 2's solution after the reload");
    bar = await t.bar();
    check(bar === null || !bar.open, "after a reload the step is held again");

    // Task 2, done: the change is in task 1's editor as well, and the step opens.
    await t.page.getByRole("radio", { name: /The I term piled up/ }).click();
    await t.page.getByRole("button", { name: "Lock it in" }).click();
    await write("pair-two", LIFT.WINDUP_SOLUTION);
    await t.until(() => document.querySelector('[data-codelab="pair-one"] .cm-content')?.textContent.includes("if abs(command) < motor.MAX_INPUT:"), null, 5_000, "the first lab to show the second lab's program");
    same(await play("pair-two"), ["pass", "pass"], "task 2's checks");
    // Task 1's lab has to pass again on this page before the step opens: a pass is not carried over a reload by the lab.
    same(await play("pair-one"), ["pass"], "task 2's program under task 1's check");
    await t.barOpens("the step to open once both tasks have passed");
    same((await stored()).others, { "pair-one": { passed: true }, "pair-two": { failed: 1, passed: true } }, "what is stored at the end");
    same(trim((await stored()).code), trim(LIFT.WINDUP_SOLUTION), "the one program the two labs keep");

    // "Restore starter code" in the second lab: each lab is back at its own starter, and what each had done is kept.
    await lab("pair-two").getByRole("button", { name: "Restore starter code" }).first().click();
    await t.page.getByRole("button", { name: "Restore starter code" }).last().click();
    await t.until(() => document.querySelector('[data-codelab="pair-one"] .cm-content')?.textContent.includes("total = ___"), null, 5_000, "the first lab to go back to its own starter");
    same([trim(await code("pair-one")), trim(await code("pair-two"))], [trim(LIFT.I_STARTER), trim(LIFT.WINDUP_STARTER)], "the two starters again");
    same(await stored(), { others: { "pair-one": { passed: true }, "pair-two": { failed: 1, passed: true } } }, "the record with no program in it");
    return t;
  },

  "two labs, one storageKey: lesson 5.3's pair keeps one program and one log, and what was stored before still opens": async () => {
    const KP = (kp) => `KP = ${kp}\n\nwhile clock() < 6:\n    error = 0 - robot.heading()\n    robot.drive(0.25, KP * error)\n    sleep(0.05)\nrobot.stop()\n`;
    const hold = { id: "drive-straight-hold", kind: "rover", scene: "open-room", maxTime: 8, log: ["KP"], checks: [{ type: "expr", python: "KP >= 2", label: "A gain of 2 or more" }], starter: KP("___"), solution: KP(3) };
    const knock = { ...hold, id: "drive-straight-knock", storageKey: "drive-straight-hold", gate: false };
    const pair = { lessonLab: hold, second: knock, predict: { question: "What happens after the knock?", options: [{ label: "It turns back", correct: true }, { label: "It keeps the new heading" }] }, step: true };
    // A record from before this change: one program, one log, and one lab's progress, all at the top.
    const before = { code: KP(1), log: [{ values: { KP: 1 }, results: [{ pass: false, text: "A gain of 2 or more" }], passed: false }], failed: 2, hints: 1, passed: true };
    let t = await widget({ ...pair, lessonLab: { ...hold, hints: ["a hint"] } }, { context: { storageState: { cookies: [], origins: [{ origin: new URL(BASE).origin, localStorage: [{ name: "setpoint:codelab:drive-straight-hold", value: JSON.stringify(before) }] }] } } });
    const lab = (id) => t.page.locator(`[data-codelab="${id}"]`);
    await lab("drive-straight-knock").waitFor({ timeout: 60_000 });
    await t.until(() => [...document.querySelectorAll("[data-codelab] .cm-content")].every((node) => node.textContent.includes("KP = 1")), null, 10_000, "both labs to open with the stored program");
    // The lab the record is named after keeps what it had; the other starts with none of it.
    await t.until(() => document.querySelectorAll('[data-codelab="drive-straight-hold"] [data-lab-solution="unlocked"]').length === 1, null, 5_000, "the first lab to remember its pass");
    same(await lab("drive-straight-hold").locator("[data-lab-hints]").getAttribute("data-lab-hints"), "1", "the first lab's opened hint");
    same(await lab("drive-straight-knock").locator('[data-lab-solution="unlocked"]').count(), 0, "the second lab's solution");
    same([await lab("drive-straight-hold").locator("[data-log-row]").count(), await lab("drive-straight-knock").locator("[data-log-row]").count()], [1, 1], "the one log, in both labs");
    return t;
  },

  /* ---- chapter 8: maps, routes, boxes that appear, and programs handed from one lab to the next ---- */

  "ch8 program: a lab opens with the program that passed an earlier one, follows it while it is read only, and keeps its own once it is edited": async () => {
    const pads = { kind: "rover", scene: "pad-strip", maxTime: 6, checks: [{ type: "stopped-in", goal: "A" }] };
    const drive = (seconds, note) => `# ${note}\nrobot.wheels(0.5, 0.5)\nsleep(${seconds})\nrobot.stop()\n`;
    const first = { ...pads, id: "carry-one", starter: drive(1, "the first lab's starter") };
    const watch = { ...pads, id: "carry-two", readOnly: true, program: { lab: "carry-one" }, starter: drive(2, "the course's program") };
    const t = await widget({ lessonLab: first, second: watch });
    const lab = (id) => t.page.locator(`[data-codelab="${id}"]`);
    const code = (id) => lab(id).locator(".cm-content:visible").first().innerText().then((text) => text.replace(/\s+$/gm, "").trim());
    const tag = (id) => lab(id).locator("[data-lab-tag]").allInnerTexts().then((all) => all.map((one) => one.trim()));
    const write = (id, program) =>
      lab(id)
        .locator(".cm-content:visible")
        .first()
        .evaluate((node, text) => {
          node.focus();
          document.getSelection().selectAllChildren(node);
          const data = new DataTransfer();
          data.setData("text/plain", text);
          node.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
        }, program);
    const play = async (id) => {
      const passedNow = () => lab(id).locator("[data-lab-checks]").getAttribute("data-passed");
      await lab(id).locator("[data-lab-run]").click();
      await t.page.evaluate(() => (window.__ranLab = ""));
      await t.until(
        (name) => {
          const root = document.querySelector(`[data-codelab="${name}"]`);
          if (root.dataset.phase !== "ended") window.__ranLab = "seen";
          const skip = root.querySelector('button[aria-label="Skip to the result"]:not(:disabled)');
          if (root.dataset.phase === "live" && skip) skip.click();
          return window.__ranLab === "seen" && root.dataset.phase === "ended";
        },
        id,
        90_000,
        `the run of ${id} to end`,
      );
      return passedNow();
    };
    const shows = (id, text, what) => t.until(([name, wanted]) => document.querySelector(`[data-codelab="${name}"] .cm-content`)?.textContent.includes(wanted), [id, text], 5_000, what);
    await lab("carry-two").locator(".cm-content").first().waitFor({ timeout: 60_000 });

    // Until the first has passed there is nothing of the learner's to open with: the course's own stands in, and says so.
    same([await code("carry-two"), await tag("carry-two")], [watch.starter.trim(), ["The course's program, read only"]], "the second lab before the first has passed");
    // A run that misses hands nothing on.
    same(await play("carry-one"), "false", "the first lab's starter");
    same(await tag("carry-two"), ["The course's program, read only"], "whose program it is after a miss");
    // One that passes does, at once, with no reload.
    const mine = drive(2, "mine, and it passes");
    await write("carry-one", mine);
    same(await play("carry-one"), "true", "the program that parks on the pad");
    await shows("carry-two", "mine, and it passes", "the second lab to open with the program that passed");
    same([await code("carry-two"), await tag("carry-two")], [mine.trim(), ["Your program, read only"]], "the second lab after the pass");
    same(await play("carry-two"), "true", "the program, run in the second lab");
    // What is tried in the first lab afterwards does not reach it: it is the last one that passed.
    await write("carry-one", drive(3, "a later try"));
    same(await play("carry-one"), "false", "a later try that misses");
    same(await code("carry-two"), mine.trim(), "the second lab's program after a later miss");
    same(await t.page.evaluate(() => window.localStorage.getItem("setpoint:passed:carry-one")), mine, "the program that is kept for other labs");

    // A lab further on, on another page, that can be edited: it opens with a copy.
    const edit = { ...pads, id: "carry-three", program: { lab: "carry-one" }, starter: drive(2, "the course's program") };
    await carry(t.page.context(), JSON.stringify({ lessonLab: edit }));
    const visit = async () => {
      await t.page.reload({ waitUntil: "domcontentloaded" });
      await lab("carry-three").locator(".cm-content").first().waitFor({ timeout: 60_000 });
    };
    await visit();
    await shows("carry-three", "mine, and it passes", "the third lab to open with the program that passed");
    same(await tag("carry-three"), ["Your program"], "whose program the third lab has");
    const changed = drive(1.5, "changed in the third lab");
    await write("carry-three", changed);
    await t.until(() => JSON.parse(window.localStorage.getItem("setpoint:codelab:carry-three") ?? "{}").code?.includes("changed in the third lab"), null, 5_000, "the change to be stored");
    same(await tag("carry-three"), [], "whose program it is once it has been changed");
    await visit();
    await shows("carry-three", "changed in the third lab", "the third lab to keep its own copy");
    same(await t.page.evaluate(() => window.localStorage.getItem("setpoint:passed:carry-one")), mine, "the first lab's program, which editing a copy does not touch");
    // Starting over goes back to what it opened with, not to the course's.
    await lab("carry-three").getByRole("button", { name: "Restore starter code" }).first().click();
    await t.page.getByRole("button", { name: "Restore starter code" }).last().click();
    await shows("carry-three", "mine, and it passes", "the third lab to go back to the program it opened with");
    return t;
  },

  "ch8 stage: the map in two greys and the route over it, on a laptop and on a phone, where the picture comes up by itself": async () => {
    const drawn = (root) => root.locator("[data-lab-viewport]").evaluate((stage) => ({ grids: [...stage.querySelectorAll("[data-lab-grid]")].map((node) => node.dataset.labGrid), routes: [...stage.querySelectorAll("[data-lab-route]")].map((node) => Number(node.dataset.labRoute)) }));
    let t = await open("ch8-search", { width: 1280, query: spec({ ...CH8.search, solution: undefined, starter: CH8.search.solution }) });
    let result = await t.runToEnd();
    same(result.passed, true, `the search: ${brief(result)}`);
    // Nothing moved, so nothing is played: the last case with a drawing stays on the stage. The route has the rover's cell and 35 more.
    await t.chip("The flat").click();
    same(await drawn(t.lab), { grids: [], routes: [36] }, "what the search drew over the flat");
    await t.close();

    // Growing the walls: three cases, three routes, and none for the last.
    t = await open("ch8-grow", { width: 1280, query: spec({ ...CH8.robotSize, solution: undefined, starter: CH8.robotSize.solution }) });
    result = await t.runToEnd();
    same(result.passed, true, `the grown map: ${brief(result)}`);
    const pictures = [];
    for (const label of ["Growth 1", "Growth 2", "Growth 3"]) {
      await t.chip(label).click();
      const { grids, routes } = await drawn(t.lab);
      pictures.push([grids.length, ...routes]);
    }
    same(pictures, [[1, 44], [1, 48], [1]], "the grid and the route for each growth");
    await t.close();

    // On a phone the code is in front until there is something to see. A drawing is, though the run takes no time.
    t = await widget({ lessonLab: { ...CH8.search, solution: undefined, starter: CH8.search.solution } }, { width: 390, height: 844, phone: true });
    await t.until(() => document.querySelector("[data-codelab]")?.dataset.phone === "true", null, 10_000, "the phone view");
    const shown = () => t.root.locator("[data-lab-viewport]").isVisible();
    same(await shown(), false, "the picture before a run");
    await playThrough(t);
    await t.until(() => document.querySelector("[data-lab-viewport]")?.checkVisibility(), null, 5_000, "the picture to come to the front");
    same([await t.overflow(), t.problems], [0, []], "the page at 390 px");
    return t;
  },

  "ch8 appear: the box falls in the last moment before it lands, stands after it, and the program finds it with its sensor": async () => {
    const program = (stop) => `plot("route", [(-0.95, 0.85), (-0.95, -0.4)])\nwhile robot.range() > ${stop}:\n    robot.drive(0.2, 0)\n    sleep(0.02)\nrobot.stop()\n`;
    const props = { kind: "rover", scene: { base: "plan-flat", appear: { at: 2, x: -0.95, y: 0.1, w: 0.2, h: 0.2 } }, maxTime: 10, checks: [{ type: "no-collisions" }] };
    const t = await open("ch8-box", { query: spec({ ...props, starter: program(0.15) }) });
    const result = await t.runToEnd();
    same(result.passed, true, `stopping for the box: ${brief(result)}`);
    check(result.time > 2 && result.time < 2.5, `the rover should stop as soon as the box is there, at 2 s: ${result.time} s`);
    const crates = () => t.lab.locator("[data-lab-viewport] [data-lab-falling]").count();
    /** Go to a moment with the timeline's own keys: to the start, and up in steps of a two-hundredth of the run. */
    const to = async (wanted) => {
      const slider = t.lab.getByRole("slider", { name: "Playback position" });
      await slider.focus();
      await t.page.keyboard.press("Home");
      for (let i = 0; i < 400 && (await t.clock()) < wanted - 1e-6; i++) await t.page.keyboard.press("ArrowRight");
      return t.clock();
    };
    await to(1);
    same(await crates(), 0, "the box a second before it lands");
    const at = await to(1.8);
    check(at < 2, `the clock on the way down: ${at}`);
    same(await crates(), 1, `the box at ${at} s`);
    await t.page.keyboard.press("End");
    same(await crates(), 0, "nothing is in the air once it stands");
    check(await t.lab.locator("[data-lab-replay-link-narrow]").isHidden(), "a wide lab has one button for the replay link, beside the speeds");
    return t;
  },

  "ch8 errors: a loop that never ends is stopped with its line and the page goes on, and a note stands under the error": async () => {
    let t = await open("ch8-endless", { query: spec({ ...CH8.search, variants: undefined, checks: [{ type: "console", contains: "Route of" }], solution: undefined, starter: CH8P.SEARCH_STANDS_STILL }) });
    const from = Date.now();
    let result = await t.runToEnd();
    const took = (Date.now() - from) / 1000;
    const line = CH8P.SEARCH_STANDS_STILL.split("\n").findIndex((text) => text.trim().startsWith("while cell is not None")) + 1;
    check(result.error?.type === "Stuck" && [line, line + 1, line + 2].includes(result.error.line), `the walk that never ends: ${JSON.stringify(result.error)}`);
    same(result.error.title, `Stopped on line ${result.error.line}`, "the title of the error");
    check(took < 30, `it took ${took.toFixed(1)} s to stop a loop that never ends, Python's own start included`);
    // It was stopped from inside: Python is still there, and the next run needs no new start.
    await t.setCode(CH8.search.solution);
    const again = Date.now();
    result = await t.runToEnd();
    same(result.error ?? null, null, "the next run");
    check(Date.now() - again < 4_000, `the run after it took ${Date.now() - again} ms: did Python start again?`);
    await t.close();

    // The wrong name in 8.5: the error says what is wrong, and the lab's own note under the checks what to write.
    t = await open("ch8-note", { query: spec({ ...CH8.replan, variants: CH8.replan.variants.slice(0, 1), solution: undefined, starter: CH8P.REPLAN_KNOWN }) });
    result = await t.runToEnd();
    check(result.error?.type === "NameError", `is_free(known, ...): ${JSON.stringify(result.error)}`);
    same(result.notes?.length, 1, "notes about the run");
    same((await t.lab.locator("[data-lab-note]").allInnerTexts()).map((text) => spaced(text).trim().replaceAll("`", "")), result.notes.map((text) => text.replaceAll("`", "")), "the note on the page");
    same(await t.lab.locator("[data-lab-error]").count(), 1, "the error in the console");
    return t;
  },

  "ch8 fix: gate=\"ran\" in a lab with a project waits for the project, gives no advice, and the result names the check no case may fail": async () => {
    // Two of the three starts end on the right, which is enough. The third goes over the edge, which no start may do.
    const { variants, checks, require: enough, ...room } = ALWAYS_LAB;
    const props = { ...room, id: "ran-project", gate: "ran", checks, project: { label: "Run all", noun: "Start", variants, require: enough, checks } };
    const t = await widget({ lessonLab: props, step: true });
    const verdict = () => t.root.locator("[data-lab-checks] [role=status]").first().innerText().then(spaced);
    same(await t.bar(), { label: "Continue", open: false }, "the lesson bar before a run");
    check((await t.page.locator("body").innerText()).includes("Press Run all to continue."), "the lesson bar should name the project's button");
    await playThrough(t);
    await t.page.waitForTimeout(300);
    same((await t.bar()).open, false, "the lesson bar after practice");
    await t.page.evaluate(() => (window.__sawRun = false));
    await t.root.locator("[data-lab-project]").click();
    await t.until(
      () => {
        const lab = document.querySelector("[data-codelab]");
        if (lab.dataset.phase !== "ended") window.__sawRun = true;
        const skip = lab.querySelector('button[aria-label="Skip to the result"]:not(:disabled)');
        if (lab.dataset.phase === "live" && skip) skip.click();
        return window.__sawRun && lab.dataset.phase === "ended";
      },
      null,
      90_000,
      "the project to end",
    );
    await t.barOpens("the step to open once the project has run, passed or not");
    same(await verdict(), "2 of 3 starts passed, which would be enough, but Top failed a check that no start may fail.", "the result, with no advice after it");
    return t;
  },

  "ch8 fix: a clip plays at the speed it asks for, and a clip and a recorder take the colours of the states": async () => {
    const program = 'plot("state", "cruise")\nrobot.wheels(0.3, 0.3)\nsleep(1)\nplot("state", "back up")\nrobot.stop()\nsleep(7)\n';
    const clip = {
      replay: { scene: "pad-strip", duration: 8, code: program },
      lanes: ["state", "wheels"],
      states: ["cruise", "back up"],
      colours: { cruise: "violet", "back up": "orange" },
      speed: 4,
      question: "Why does the rover stop?",
      options: [
        { label: "The program stops it", correct: true, feedback: "One second, and then `robot.stop()`." },
        { label: "It meets something", feedback: "Nothing is near it." },
      ],
      cause: { t: 1, label: "The state changes here." },
    };
    const legend = (root) => root.locator('[data-lane="state"] [data-lane-legend] > span').evaluateAll((nodes) => nodes.map((node) => `${node.textContent.trim()}=${node.querySelector("span").style.background.replace(/var\(--|\)/g, "")}`));
    let t = await widget({ clip });
    const root = t.page.locator("[data-clip-quiz]");
    await t.until(() => document.querySelector("[data-clip-quiz]").dataset.clipStatus === "ready", null, 90_000, "the clip's run to be worked out");
    const from = Date.now();
    same(await root.getByRole("radio", { name: "4×", exact: true }).getAttribute("aria-checked"), "true", "the speed the clip starts at");
    same(await legend(root), ["cruise=violet", "back up=orange"], "the clip's own colours");
    await t.until(() => Number(document.querySelector("[data-clip-quiz] [data-lab-clock]").dataset.t) >= 7.99, null, 6_000, "eight seconds to play in about two");
    check(Date.now() - from < 5_000, `8 s at 4× took ${Date.now() - from} ms`);
    // Its cause is shown at the pace things happened.
    await root.locator('[data-clip-option="0"]').click();
    await root.locator("[data-clip-check]").click();
    await t.until(() => document.querySelector('[data-clip-quiz] [role=radio][aria-checked="true"]')?.textContent.trim() === "1×", null, 3_000, "the replay of the cause to run at 1×");
    await t.close();

    // A recorder takes them too, over those of the lab it records.
    t = await widget({
      lessonLab: { id: "rec8", kind: "rover", scene: "pad-strip", readOnly: true, maxTime: 9, recorder: ["state", "wheels"], machine: { states: ["cruise", "back up"], arrows: [{ from: "cruise", to: "back up", label: "1 s passed" }] }, starter: program },
      recorder: { source: { lab: "rec8" }, colours: { cruise: "cyan" } },
    });
    await playThrough(t);
    await t.page.locator('[data-recorder-deck] [data-lane="state"] [data-lane-legend]').waitFor({ timeout: 90_000 });
    same((await legend(t.page.locator("[data-recorder-deck]")))[0], "cruise=cyan", "the recorder's own colours");
    return t;
  },

  "ch8 fix: on a phone the replay link is at the end of the timeline, and it carries the case and the colours": async () => {
    const program = 'plot("state", "go")\nrobot.wheels(0.4, 0.4)\nsleep(1)\nplot("state", "stop")\nrobot.stop()\nsleep(0.5)\n';
    const props = {
      kind: "rover",
      scene: "pad-strip",
      maxTime: 3,
      recorder: ["state", "wheels"],
      machine: { states: ["go", "stop"], arrows: [{ from: "go", to: "stop", label: "1 s passed" }], colours: { go: "cyan", stop: "violet" } },
      variants: [{ label: "Empty" }, { label: "Package on", payload: true }],
      checks: [{ type: "no-collisions" }],
      starter: program,
    };
    const t = await open("ch8-phone-link", { width: 390, height: 844, context: { hasTouch: true, isMobile: true, permissions: ["clipboard-read", "clipboard-write"] }, query: spec(props) });
    await t.until(() => document.querySelector("[data-codelab]")?.dataset.phone === "true", null, 10_000, "the phone view");
    await t.runToEnd();
    const narrow = t.lab.locator("[data-lab-replay-link-narrow]");
    same([await t.lab.locator("[data-lab-replay-link]").isVisible(), await narrow.isVisible()], [false, true], "which of the two buttons a phone shows");
    await t.chip("Package on").click();
    await narrow.click();
    await t.until(() => document.querySelector("[data-lab-replay-link-narrow]")?.dataset.labReplayLinkNarrow === "copied", null, 5_000, "the link to be copied");
    const link = await t.page.evaluate(() => navigator.clipboard.readText());
    const replay = await unpackReplay(readReplayLink(new URL(link).hash));
    check(JSON.stringify(replay).includes("Package on"), `the link should say which case it is: ${JSON.stringify(replay).slice(0, 300)}`);
    check(JSON.stringify(replay).includes('"go":"cyan"'), `the link should carry the states' colours: ${JSON.stringify(replay).slice(0, 300)}`);
    same(await t.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, "page overflow at 390 px");
    return t;
  },

  "ch8 order and run: the loop of the search imports from the toolbox, passes in order, and fits a phone": async () => {
    let t = await puzzle(CH8.searchOrder);
    const right = CH8.searchOrder.lines.map((_, i) => i);
    await t.arrange(right);
    let result = await t.runToEnd();
    same([result.passed, result.error ?? null], [true, null], `the loop in order: ${brief(result)}`);
    check((await t.root.locator("[data-lab-viewport]").count()) === 1, "the puzzle shows the room");
    await t.close();
    t = await puzzle(CH8.searchOrder, { width: 390, height: 844, phone: true });
    same(await t.overflow(), 0, "page overflow at 390 px");
    const wide = await t.root.locator("[data-order-lines] [role=listitem]").evaluateAll((tiles) => tiles.filter((tile) => tile.scrollWidth > tile.clientWidth + 1).length);
    same(wide, 0, "tiles whose line is cut off at 390 px");
    return t;
  },

  "ch8 dev page: /dev/finding-a-way opens every lab of the chapter, the puzzle and the eight clips": async () => {
    const t = await open(null, { path: "/dev/finding-a-way?preview=all", width: 1280, height: 1000 });
    const wanted = CH8.LABS.map((lab) => `dev-${lab.id}`);
    await t.until((n) => document.querySelectorAll("[data-codelab]").length >= n, wanted.length, 30_000, "the labs to be on the page");
    const ids = await t.page.locator("[data-codelab]").evaluateAll((labs) => labs.map((lab) => lab.dataset.codelab));
    same(wanted.filter((id) => !ids.includes(id)), [], "labs that are not on the page");
    same([await t.page.locator("[data-codelab-problem], [data-order-problem]").count(), await t.page.locator("[data-order-run]").count(), await t.page.locator("[data-clip-quiz]").count()], [0, 1, 8], "labs set up wrong, puzzles, and clips");
    const spill = await t.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(spill <= 0, `the page scrolls sideways by ${spill} px`);
    return t;
  },
  "order and run: a tile that wraps goes on two characters in from where its own line starts": async () => {
    // Lines at four depths, each too long for a phone's tile. They are shown two spaces a level there, not four.
    const lines = ["for first_name in range(2 + 1):", "    for other_name in range(3):", "        for third_name in range(4):", "            total_so_far = first_name"];
    const t = await puzzle({ id: "test-wrap", kind: "rover", scene: "open-floor", before: "a_rather_long_name = 3 + 4 + 5 + 6 + 7\n", lines, checks: [] }, { width: 390, height: 844, phone: true });
    const rows = await t.root.locator("[data-order-lines] [role=listitem] > span:first-of-type, [data-order-fixed] span:last-child").evaluateAll((spans) =>
      spans.map((span) => {
        const text = [...span.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
        const lead = text.data.length - text.data.trimStart().length;
        const box = (i) => {
          const range = document.createRange();
          range.setStart(text, i);
          range.setEnd(text, i + 1);
          return range.getBoundingClientRect();
        };
        // The width of a character, from the first two of the line's first word.
        const ch = box(lead + 1).left - box(lead).left;
        const starts = [];
        let top = box(lead).top;
        for (let i = lead; i < text.data.length; i++) {
          const at = box(i);
          if (at.width === 0 || at.top <= top + 4) continue;
          top = at.top;
          starts.push(Math.round(((at.left - box(lead).left) / ch) * 10) / 10);
        }
        return starts;
      }),
    );
    same([rows.length, rows.every((starts) => starts.length >= 1), [...new Set(rows.flat())]], [5, true, [2]], "how far in the later rows start, in characters from the line's first word");
    return t;
  },

  "ch9 bench: the arm is drawn from the side, the square follows its joints, and a touch says what was touched": async () => {
    const t = await open("ch9-line", { width: 1280, query: spec({ ...CH9.twoViews, solution: undefined, starter: CH9P.STRAIGHT_TO_THE_END }) });
    same(await headerOf(t), "Hand 0.20, 0.15 m", "the header before a run is the pose the arm starts in");
    let result = await t.runToEnd();
    same([result.passed, result.checks.map((one) => one.pass)], [false, [false, false, true]], `a joint move after all: ${brief(result)}`);
    same(await headerOf(t), "Hand 0.22, 0.07 m", "the header where it was stopped");
    check((await t.consoleText()).includes("The arm touched the tall box."), `console: ${await t.consoleText()}`);
    const square = t.lab.locator('[data-lab-beside="joint-space"]');
    const [view, side] = [await t.lab.locator("[data-lab-viewport]").boundingBox(), await square.boundingBox()];
    check(side.x >= view.x + view.width - 1 && side.width > 180, `the square stands at the picture's side: ${JSON.stringify([view, side])}`);
    check((await t.lab.locator("[data-lab-checks]").innerText()).includes("Every step asked for the end"), "the note about the mistake");
    // The program put right: both cases pass, and the function goes into the toolbox.
    await t.setCode(CH9P.STRAIGHT);
    result = await t.runToEnd();
    same([result.passed, await t.chips()], [true, ["pass", "pass"]], `the line: ${brief(result)}`);
    check((await t.statusText()).includes("move_straight() is in your toolbox now"), await t.statusText());
    same(await headerOf(t), "Hand 0.20, −0.04 m", "the header at the end of the line");
    return t;
  },

  "ch9 effort: a bar for each joint, a lane with their limits, and the shoulder gives way": async () => {
    const t = await open("ch9-carry", { query: spec({ ...CH9.carryOut, gate: undefined }) });
    const result = await t.runToEnd();
    same([result.status, Math.round(result.time * 100)], ["ok", 240], `the run: ${brief(result)}`);
    check((await t.consoleText()).includes("The shoulder gave way: holding 2 N 0.30 m out needs more than its 0.6 N·m."), `console: ${await t.consoleText()}`);
    const bars = readable(await t.lab.locator('[data-lab-beside="effort"]').innerText());
    check(/Shoulder 0\.00 N·m limit 0\.6 N·m Elbow 0\.00 N·m limit 0\.5 N·m/.test(bars), `with the package on the table the bars are empty: ${bars}`);
    same(await t.lab.locator('[data-lane="effort"]').count(), 1, "the effort lane");
    return t;
  },

  "ch9 project: one press runs three feeds, the counts follow the run, and a feed's link plays it again": async () => {
    const t = await open("ch9-sort", { context: { permissions: ["clipboard-read", "clipboard-write"] }, query: spec({ ...CH9.sortingArm, solution: undefined, starter: CH9P.SORT }) });
    same(await t.lab.locator("[data-lab-project]").innerText(), "Run all three", "the project's button");
    const practice = await t.runToEnd();
    same([practice.passed, await t.passes()], [true, 0], "a run on one feed is practice");
    await t.lab.locator("[data-lab-project]").click();
    await t.until(() => document.querySelector("[data-codelab]")?.dataset.phase === "live", null, 20_000, "the project to start playing");
    await t.speed("16×");
    await t.until(() => Number(document.querySelector("[data-lab-sorted]")?.dataset.labSorted) >= 2, null, 10_000, "two items to be sorted at 16×");
    await t.skip();
    await t.phase("ended", 5_000);
    const result = (await t.results()).at(-1);
    same([result.run, result.passed, result.variants.length, await t.chips()], ["project", true, 3, ["pass", "pass", "pass"]], `the project: ${brief(result)}`);
    same(await t.lab.locator("[data-lab-sorted]").evaluate((node) => [node.dataset.labSorted, node.dataset.labWrong, node.dataset.labDropped]), ["10", "0", "0"], "the counts at the end");
    await t.chip("Feed 2").click();
    await t.lab.locator("[data-lab-replay-link]").click();
    await t.until(() => document.querySelector("[data-lab-replay-link]")?.dataset.labReplayLink === "copied", null, 5_000, "the link to be copied");
    const link = await t.page.evaluate(() => navigator.clipboard.readText());
    const replay = await unpackReplay(readReplayLink(new URL(link).hash));
    same([replay.kind, replay.variant.scene], ["arm", { feed: { seed: 2 } }], "the run in the link");
    await t.page.goto(link);
    await t.page.locator('[data-recorder-deck][data-scene-kind="arm"]').waitFor({ timeout: 60_000 });
    await t.until(() => document.body.innerText.includes("61.63"), null, 60_000, "the feed's run to be played again");
    return t;
  },

  "ch9 order and run: the pick in order holds the box, and the picture says what a wrong order touched": async () => {
    const t = await puzzle(CH9.pickOrder);
    // Closed before going down: the shut fingers land on the box.
    await t.arrange([0, 1, 2, 4, 5, 3, 6, 7]);
    let result = await t.runToEnd();
    same(result.passed, false, `closed too early: ${brief(result)}`);
    check((await t.root.innerText()).includes("The arm touched the box"), "the console names what was touched");
    await t.arrange([0, 1, 2, 3, 4, 5, 6, 7]);
    result = await t.runToEnd();
    same(result.passed, true, `in order: ${brief(result)}`);
    return t;
  },

  "ch9 dev page: /dev/arm-lab opens every lab of the chapter, the puzzle, the clip and the replay of a lab": async () => {
    for (const [width, height] of [[1280, 1000], [390, 844]]) {
      const t = await open(null, { path: "/dev/arm-lab?preview=all", width, height });
      const wanted = CH9.LABS.map((lab) => `dev-${lab.id}`);
      await t.until((n) => document.querySelectorAll("[data-codelab]").length >= n, wanted.length, 30_000, "the labs to be on the page");
      const ids = await t.page.locator("[data-codelab]").evaluateAll((labs) => labs.map((lab) => lab.dataset.codelab));
      same(wanted.filter((id) => !ids.includes(id)), [], "labs that are not on the page");
      const count = (selector) => t.page.locator(selector).count();
      same([await count("[data-codelab-problem], [data-order-problem], [data-replay-problem]"), await count("[data-order-run]"), await count("[data-clip-quiz]"), await count("[data-explain-moment]")], [0, 1, 1, 1], "labs set up wrong, puzzles, clips, and moments to explain");
      const spill = await t.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(spill <= 0, `the page scrolls sideways by ${spill} px at ${width} px`);
      if (width === 390) return t;
      await t.close();
    }
  },

  "ch11 buildings: Run all sorts its failures by cause, a change comes back to the same twenty, and a reload keeps the report": async () => {
    const t = await open("ch11-deliver", { width: 1280, query: spec({ ...CH11.deliverLab, solution: undefined, gate: undefined, starter: CH11P.deliver("held = pick(0.15, SURFACE)", "0.25") }) });
    const report = t.lab.locator("[data-lab-report]");
    const tiles = () => report.locator("[data-tile]").evaluateAll((all) => all.map((tile) => ({ name: tile.innerText.replace(/\D/g, ""), state: tile.dataset.tile })));
    const delivered = async () => Number((await report.innerText()).match(/(\d+) of 20 delivered/)?.[1]);
    const runAll = async () => {
      const before = (await t.results()).length;
      await t.lab.locator("[data-lab-project]").click();
      await t.until((n) => (window.__labResults ?? []).length > n && document.querySelector("[data-codelab]").dataset.phase === "ended", before, 90_000, "the twenty buildings");
      return (await t.results()).at(-1);
    };
    same(await report.getAttribute("data-lab-report"), "empty", "the report before a run");
    // Picking short of the package: nothing is delivered, and the causes add up to the twenty.
    let result = await runAll();
    same([result.run, result.passed, await delivered()], ["project", false, 0], `picking short: ${brief(result)}`);
    const first = await tiles();
    same([first.length, new Set(first.map((one) => one.name)).size, first.filter((one) => one.state === "fail").length], [20, 20, 20], "twenty buildings, no two the same, all failed");
    const causes = await report.locator("[data-report-cause]").evaluateAll((all) => all.map((one) => [one.dataset.reportCause, Number(one.dataset.reportCount)]));
    same([causes[0][0], causes.reduce((sum, one) => sum + one[1], 0)], ["The package stayed on the shelf", 20], `the causes: ${JSON.stringify(causes)}`);
    // A cause plays the first of its buildings, with the package still on the shelf.
    await report.locator("[data-report-cause]").first().click();
    await t.until(() => ["live", "ended"].includes(document.querySelector("[data-codelab]").dataset.phase), null, 20_000, "the building to be played");
    const shown = await report.locator('[data-tile][aria-pressed="true"]').innerText();
    check((await t.lab.innerText()).includes(`Building ${shown.replace(/\D/g, "")}`), `the picture is not of building ${shown}`);
    same(await t.lab.locator("[data-lab-building], [data-lab-arm]").count() >= 2, true, "the building and the arm beside it");
    // The change: the package looked for. The same buildings, and the last rate under the new one.
    await t.setCode(CH11P.DELIVER_FIRST);
    await t.until(() => /Your program has changed since/.test(document.querySelector("[data-report-line]")?.textContent ?? ""), null, 5_000, "the line about the change");
    result = await runAll();
    const second = await tiles();
    same(second.map((one) => one.name), first.map((one) => one.name), "the buildings of the second run");
    const good = await delivered();
    check(good >= 14 && result.passed === good >= CH11.PASS_LINE, `after the change ${good} of 20: ${brief(result)}`);
    check((await report.innerText()).includes(`Before the change: 0 of 20, 0%. ${good} won back, none lost.`), await report.innerText());
    // A reload brings the report back; new buildings start a comparison afresh.
    await t.page.reload({ waitUntil: "domcontentloaded" });
    await t.until(() => document.querySelector("[data-lab-report]")?.dataset.labReport === "done", null, 30_000, "the report after a reload");
    same([await delivered(), (await tiles()).map((one) => one.name)], [good, first.map((one) => one.name)], "the report after a reload");
    await report.locator("[data-report-new]").click();
    await t.until((old) => document.querySelector("[data-lab-report]").dataset.labReport === "done" && [...document.querySelectorAll("[data-tile]")].map((tile) => tile.innerText.replace(/\D/g, "")).join() !== old, first.map((one) => one.name).join(), 90_000, "new buildings");
    const third = await tiles();
    same([third.length, third.filter((one) => first.some((old) => old.name === one.name)).length], [20, 0], "new buildings, none of the last twenty");
    check(!(await report.innerText()).includes("Before the change"), "nothing to compare with in new buildings");
    return t;
  },

  "ch11 report: the example in the authoring doc gives the rate and the cause, and the cause plays its building": async () => {
    const [props] = docBlocks("lesson-authoring.md", "BatchRunner").map((mdx) => tagProps(mdx, "BatchRunner").props).filter((one) => one.report);
    const t = await batch(props, { spec: { lab: CH11.firstDelivery } });
    await t.button().click();
    await t.until(() => document.querySelector("[data-batch]")?.dataset.phase === "done", null, 90_000, "every building to be run");
    const said = spaced(await t.root.innerText()).replace(/\s+/g, " ");
    check(said.includes("2 of 4 delivered") && said.includes("50%, give or take 25 points"), `the head of the report: ${said.slice(0, 300)}`);
    same(await t.root.locator("[data-report-cause]").evaluateAll((all) => all.map((one) => [one.dataset.reportCause, one.dataset.reportCount])), [["Not docked: facing the wrong way", "1"], ["A finger landed on the package", "1"]], "the causes");
    await t.root.locator("[data-report-cause]").last().click();
    await t.until(() => /Building 80/.test(document.querySelector("[data-recorder-deck]")?.innerText ?? ""), null, 20_000, "the first building of the cause in the picture");
    same(await t.root.locator("[data-lab-building]").count(), 1, "the building from above");
    return t;
  },

  "ch11 dev page: /dev/delivery opens every lab, report, record and clip of the two lessons": async () => {
    for (const [width, height] of [[1280, 1000], [390, 844]]) {
      const t = await open(null, { path: "/dev/delivery?preview=all", width, height });
      await t.until(() => document.querySelectorAll("[data-codelab]").length >= 3, null, 30_000, "the labs to be on the page");
      same(await t.page.locator("[data-codelab]").evaluateAll((labs) => labs.map((lab) => lab.dataset.codelab)), ["dev-first-delivery", "dev-first-delivery-face", "dev-deliver"], "the labs");
      const count = (selector) => t.page.locator(selector).count();
      same([await count("[data-codelab-problem], [data-order-problem], [data-replay-problem]"), await count("[data-clip-quiz]"), await count("[data-explain-moment]")], [0, 1, 1], "labs set up wrong, clips, and moments to explain");
      const spill = await t.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(spill <= 0, `the page scrolls sideways by ${spill} px at ${width} px`);
      if (width === 390) return t;
      await t.close();
    }
  },
};

/** The numbers at the top of a lab's stage, as one line: "Input 0.0 V Height 0.00 cm". */
function headerOf(t) {
  return t.lab.locator("[data-lab-values]").innerText().then((text) => readable(text));
}
/** A value and its unit are two pieces of the page with no space between them: read them as a person does. */
function readable(text) {
  return spaced(text).replace(/\s+/g, " ").replace(/(\d)(?=[A-Za-z])/g, "$1 ").trim();
}

/* ---- chapter 5's labs: programs and settings ---- */

const PARK = (kp, drive = "robot.drive(KP * error, 0)") => `KP = ${kp}\n\nwhile True:\n    error = robot.range() - 0.30\n    ${drive}\n    plot("error", error)\n    sleep(0.05)\n`;
const PARK_LAB = {
  kind: "rover",
  scene: "dock-wall",
  maxTime: 6,
  log: ["KP"],
  checks: [
    { type: "settles", signal: "range-true", target: 0.3, tolerance: 0.02, by: 3 },
    { type: "trace", signal: "speed", stat: "std", after: 3, max: 0.05, label: "Wheels calm once parked", fail: "The wheel speed wobbled by about {value:1} m/s after parking. Your gain multiplies the sensor's noise." },
    { type: "no-collisions" },
  ],
  variants: [
    { label: "Empty" },
    { label: "Package on", payload: true },
    { label: "Box that moves", scene: "moving-box", maxTime: 12, checks: [{ type: "no-collisions" }, { type: "trace", signal: "range-true", stat: "final", near: 0.3, tolerance: 0.05, label: "Back at 0.30 m when the box stops" }] },
  ],
};

const DOOR = (kp, { error = "0 - robot.heading()", until = 16 } = {}) => `KP = ${kp}\n\nwhile clock() < ${until}:\n    error = ${error}\n    robot.drive(0.25, KP * error)\n    sleep(0.05)\nrobot.stop()\n`;
const DOOR_LAB = {
  kind: "rover",
  scene: "doorway",
  maxTime: 20,
  checks: [
    { type: "reach", goal: "through", fail: "Did not reach Through." },
    { type: "no-collisions" },
    { type: "trace", signal: "y", stat: "abs-max", max: 0.03, label: "Never more than 3 cm off the centre line" },
  ],
  variants: [{ label: "Right tyre 1% large" }, { label: "Left tyre 1% large", noise: { wheelBias: -0.01 } }, { label: "Package on", payload: true }],
  notes: [{ when: "abs(sim.theta) > 1", on: "fail", text: "The rover turned the way it was already drifting. Check the sign of the error." }],
};

const LOOP_BOTH = [{ label: "Anticlockwise" }, { label: "Clockwise", scene: "test-loop-clockwise" }];
const BANG = (blank) => `while True:\n    s = robot.line()\n    if s[0] < 0.5:\n        robot.drive(0.2, 2.0)\n    elif ${blank}:\n        robot.drive(0.2, -2.0)\n    else:\n        robot.drive(0.2, 0)\n    sleep(0.02)\n`;
const P_LINE = (returns, kp = 3) => `KP = ${kp}\n\ndef line_error():\n    s = robot.line()\n    return ${returns}\n\n# Try it\nwhile True:\n    robot.drive(0.25, KP * line_error())\n    sleep(0.02)\n`;

const PD = (kp, kd, { v = 0.5, rate = "(error - prev) / 0.02", early = false } = {}) =>
  `from toolbox import line_error\n\nKP = ${kp}\nKD = ${kd}\n\nprev = line_error()\nwhile True:\n    error = line_error()\n${early ? "    prev = error\n" : ""}    rate = ${rate}\n    robot.drive(${v}, KP * error + KD * rate)\n    plot("error", error)\n${early ? "" : "    prev = error\n"}    sleep(0.02)\n`;
const PD_LAB = {
  kind: "rover",
  scene: "test-loop",
  maxTime: 26,
  toolbox: ["line_error"],
  lesson: "5.7",
  log: ["KP", "KD"],
  checks: [
    { type: "laps", count: 2, maxLapTime: 11.9, label: "Two laps, each under 11.9 s" },
    { type: "stays-on-line", maxOff: 0.5 },
  ],
  variants: [{ label: "Anticlockwise", rover: "cargo" }, { label: "Clockwise", scene: "test-loop-clockwise", rover: "cargo" }, { label: "Crate off", checks: [] }],
  notes: [
    { when: "0 <= sim.source.find('prev = error') < sim.source.find('rate =')", on: "fail", text: "Your rate was 0 on every pass." },
    { when: "max(sim.values('speed')) < 0.45", on: "fail", text: "Keep 0.5 m/s and calm the weave with KD." },
  ],
};
const RACE_LAB = {
  kind: "rover",
  scene: "race-a",
  rover: "cargo",
  maxTime: 75,
  toolbox: ["line_error"],
  lesson: "5.8",
  log: ["KP", "KD"],
  checks: [{ type: "laps", count: 3, maxLapTime: "par" }, { type: "stays-on-line", maxOff: 0.5 }],
  variants: [{ label: "Race A" }, { label: "Race B", scene: "race-b" }],
  project: { label: "Race", noun: "Track", tracks: 3 },
};

/* ---- chapter 6's labs: programs and settings ---- */

const STATES_PROGRAM = `state = "wait"
for i in range(60):
    if i == 20:
        state = "go"
    if i == 40:
        state = "wait"
    plot("state", state)
    plot("mood", "calm" if i < 30 else "keen")
    plot("count", i)
    robot.drive(0.2 if state == "go" else 0, 0)
    sleep(0.05)
`;
const FOLLOW_LAB = {
  kind: "rover",
  scene: "box-on-line",
  rover: "cargo",
  toolbox: ["line_error"],
  lesson: "6.1",
  maxTime: 40,
  recorder: ["state", "line", "bumper"],
  machine: {
    states: ["follow", "back up", "turn around"],
    arrows: [
      { from: "follow", to: "back up", label: "bumper pressed" },
      { from: "back up", to: "turn around", label: "0.5 s passed" },
      { from: "turn around", to: "follow", label: "tape again, after 1 s" },
    ],
  },
  checks: [
    { type: "reach", goals: ["east", "west"], inOrder: true, label: "Met the box from both sides" },
    { type: "visited", states: ["follow", "back up", "turn around"] },
  ],
};
const NEVER_STUCK = { type: "never-stuck", window: 20, minMove: 0.05 };
const EDGE_LAB = {
  kind: "rover",
  scene: "edge-room",
  maxTime: 30,
  recorder: ["state", "range", "bumper"],
  checks: [{ type: "no-collisions" }, { type: "reach", goals: ["right", "top", "left", "home"], inOrder: true, label: "Once round the room" }, { type: "state-changes", max: 30, until: "home" }],
};
const WANDER_LAB = {
  kind: "rover",
  scene: "stool-room",
  maxTime: 90,
  recorder: ["state", "range", "bumper"],
  checks: [NEVER_STUCK],
  variants: [{ label: "Stool" }, { label: "Pocket 1", scene: "pocket-room", seed: 1 }, { label: "Pocket 2", scene: "pocket-room", seed: 2 }, { label: "Pocket 3", scene: "pocket-room", seed: 3 }],
};
const BUG_LAB = { kind: "rover", scene: "open-room", maxTime: 60, recorder: ["state", "range", "bumper"], checks: [{ type: "state-count", state: "escape", max: 1 }] };
const CLEAN = [{ type: "coverage", min: 0.8, by: 600 }, NEVER_STUCK, { type: "no-falls", always: true }];
const VACUUM_LAB = {
  kind: "rover",
  scene: "vacuum-practice",
  maxTime: 600,
  recorder: ["state", "line", "bumper"],
  checks: CLEAN,
  project: { label: "Run all", noun: "Room", rooms: 10, require: 8, checks: CLEAN, maxTime: 600 },
};
/** Three starts in a room with stairs along its right wall. The rover drives straight: from the top start it goes over the edge. */
const ALWAYS_LAB = {
  kind: "rover",
  scene: { base: "open-room", drops: [{ x: 0.9, y: 0.6, w: 0.6, h: 0.6, label: "Stairs" }], start: { x: -0.6, y: -0.6, theta: 0 } },
  maxTime: 8,
  require: 2,
  checks: [{ type: "trace", signal: "x", stat: "final", min: 0.2, label: "End on the right half of the room" }, { type: "no-falls", always: true }],
  variants: [{ label: "Bottom" }, { label: "Middle", scene: { start: { x: -0.6, y: 0, theta: 0 } } }, { label: "Top", scene: { start: { x: -0.6, y: 0.6, theta: 0 } } }],
  starter: "robot.drive(0.3, 0)\nsleep(5)\nrobot.stop()\nsleep(0.5)\n",
};

/** A result in a line: each case, and each of its checks in the lab's own words. */
function brief(result) {
  const cases = result.variants ?? [{ label: "", checks: result.checks, error: result.error }];
  return cases.map((one) => `${one.label ? `${one.label}: ` : ""}${one.error ? one.error.message : one.unjudged ? "not judged" : one.checks.map((c) => `${c.pass ? "✓" : "✗"} ${c.message}`).join(" ")}`).join(" | ");
}

/** The rows of a lab's run log, newest first. */
function logRows(t) {
  return t.lab.locator("[data-log-row]").evaluateAll((rows) => rows.map((row) => ({ text: row.innerText.replace(/\s+/g, " ").trim(), current: row.hasAttribute("data-log-current") })));
}

/** Wait for the run that is playing to report its result, skipping to it. */
async function finish(t, before, timeout = 60_000) {
  const count = before ?? (await t.results()).length;
  await t.until(
    (n) => {
      if ((window.__labResults ?? []).length > n) return true;
      const root = document.querySelector("[data-codelab]");
      const skip = root?.querySelector('button[aria-label="Skip to the result"]:not(:disabled)');
      if (root?.dataset.phase === "live" && skip) skip.click();
      return false;
    },
    count,
    timeout,
    "the run to end",
  );
  return (await t.results()).at(-1);
}

/** Press the lab's project button and wait for the whole project's result. */
async function race(t) {
  const before = (await t.results()).length;
  await t.lab.locator("[data-lab-project]").click();
  return finish(t, before, 120_000);
}

/** How much the wheel speed wobbled once parked in the last run, as the lab's own note measured it. */
async function spreadOf(t) {
  const note = (await t.results()).at(-1)?.notes?.[0] ?? "";
  return Number(note.replace("spread ", ""));
}

/** Press Run on the lab of a widget page and wait until its playback is over. */
async function playThrough(t) {
  await t.page.evaluate(() => (window.__sawRun = false));
  await t.root.locator("[data-lab-run]").click();
  await t.until(
    () => {
      const lab = document.querySelector("[data-codelab]");
      if (lab.dataset.phase !== "ended") window.__sawRun = true;
      const skip = lab.querySelector('button[aria-label="Skip to the result"]:not(:disabled)');
      if (lab.dataset.phase === "live" && skip) skip.click();
      return window.__sawRun && lab.dataset.phase === "ended";
    },
    null,
    90_000,
    "the run to end",
  );
}

/** What the page logs when the dev server itself could not build something. */
const BUILD_NOISE = /status of 500|Turbopack|turbopack|subprocess crashed|globals\.css|Module not found|doesn't exist in target module|Build Error|Parsing ecmascript source code failed|Import trace/;

/*
 * The dev server is shared. While somebody else's half-saved file does not build, it answers 500 on every route,
 * these pages included, and a rebuild that lands in the middle of a test can take the page or its Python worker
 * away. None of that says anything about the code lab, so the runner looks at the server itself: it waits for it
 * to be well before each test, and a test that fails while the server was failing is run once more.
 */
const SERVER_LOG = new URL("../.next/dev/logs/next-development.log", import.meta.url);
const LOCAL = /\/\/(localhost|127\.0\.0\.1)[:/]/.test(`${BASE}/`);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** How far the dev server's own log has got, so that what it writes during a test can be read afterwards. */
function logMark() {
  try {
    return LOCAL ? statSync(SERVER_LOG).size : 0;
  } catch {
    return 0;
  }
}

/** The first build error the dev server logged after `mark`, as one line, or "". */
function buildErrorSince(mark) {
  if (!LOCAL) return "";
  try {
    const text = readFileSync(SERVER_LOG, "utf8").slice(mark);
    for (const line of text.split("\n")) {
      if (!line.includes('"level":"ERROR"') || !line.includes('"source":"Server"')) continue;
      const message = String(JSON.parse(line).message ?? "");
      if (message.startsWith("⨯") || BUILD_NOISE.test(message)) return message.replace(/\s+/g, " ").replace(/^⨯\s*/, "").slice(0, 170);
    }
  } catch {
    // No log to read: fall back on what the pages themselves report.
  }
  return "";
}

/** Null when the dev server is serving the lab's pages, otherwise what is wrong with it. */
async function serverProblem() {
  const mark = Math.max(0, logMark() - 20_000);
  try {
    const response = await fetch(`${BASE}/dev/codelab/fixtures?lab=edit`, { signal: AbortSignal.timeout(60_000) });
    await response.arrayBuffer();
    if (response.ok) return null;
    return `it answers HTTP ${response.status}${buildErrorSince(mark) ? ` (${buildErrorSince(mark)})` : ""}`;
  } catch (error) {
    return `it cannot be reached (${error.message})`;
  }
}

/** Wait until the dev server is well. Returns null once it is, or the problem if it still is not after `limit` ms. */
async function serverWell(limit = 180_000) {
  const since = Date.now();
  let problem = await serverProblem();
  let said = false;
  while (problem && Date.now() - since < limit) {
    if (!said) console.log(`  ....  waiting for the dev server: ${problem}`);
    said = true;
    await pause(4000);
    problem = await serverProblem();
  }
  if (said && !problem) console.log(`  ....  the dev server is back after ${((Date.now() - since) / 1000).toFixed(0)} s`);
  return problem;
}

let failed = 0;
let notRun = 0;
const started = Date.now();
const selected = Object.entries(tests).filter(([name]) => !ONLY || name.includes(ONLY));
for (const [index, [name, test]] of selected.entries()) {
  const down = await serverWell();
  if (down) {
    notRun = selected.length - index;
    console.log(`\n  The dev server at ${BASE} is not serving pages: ${down}.\n  That is outside the code lab. ${notRun} ${notRun === 1 ? "test was" : "tests were"} not run.`);
    break;
  }
  const t0 = Date.now();
  let note = "";
  for (let attempt = 1; ; attempt++) {
    current = null;
    let failure = null;
    const mark = logMark();
    try {
      await test();
      if (current?.problems.length) throw new Failure(`the page logged errors:\n      ${[...new Set(current.problems)].slice(0, 5).join("\n      ")}`);
    } catch (error) {
      failure = error;
    }
    // Was the server in trouble while this test ran? Then the failure is not evidence about the lab: run it again, once.
    let trouble = "";
    if (failure && attempt === 1) {
      trouble = buildErrorSince(mark) || (current?.problems.find((problem) => BUILD_NOISE.test(problem)) ?? "").replace(/\s+/g, " ").slice(0, 170);
      if (!trouble) trouble = (await serverProblem()) ?? "";
    }
    if (!failure) console.log(`  pass  ${name}  (${((Date.now() - t0) / 1000).toFixed(1)} s)${note}`);
    else if (!trouble) {
      failed += 1;
      const state = current ? await current.describe().catch(() => "") : "";
      console.log(`  FAIL  ${name}${note}\n      ${failure instanceof Failure ? failure.message : (failure.stack ?? failure)}${state ? `\n      ${state}` : ""}`);
    }
    if (current) {
      if (SHOTS && !trouble) await current.page.screenshot({ path: `.shots/codelab-test/${name.replace(/[^a-z0-9]+/gi, "-").slice(0, 60)}.png`, fullPage: true }).catch(() => {});
      await current.close();
    }
    if (!trouble) break;
    note = `\n        [second try. The first ran while the dev server was failing to build: ${trouble}]`;
    await pause(2500);
    if (await serverWell()) {
      failed += 1;
      console.log(`  FAIL  ${name}\n      the dev server did not recover, so this could not be run again: ${trouble}`);
      break;
    }
  }
}
await browser.close();

const count = selected.length - notRun;
console.log(`\n${count - failed} of ${count} passed in ${((Date.now() - started) / 1000).toFixed(0)} s${notRun ? `, ${notRun} not run` : ""}`);
if (Object.keys(measured).length) {
  console.log("\nMeasured:");
  for (const [what, how] of Object.entries(measured)) console.log(`  ${what}: ${how}`);
}
// 1: a test failed. 2: the dev server was down, so the answer is "not known" rather than "broken".
process.exit(failed ? 1 : notRun ? 2 : 0);
