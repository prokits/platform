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
 * timeout, and on any error the page logs. Two tests look elsewhere: one runs the examples written in
 * docs/authoring/codelab.md, and one drives /playground.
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
import { findTryLine, withCall } from "../src/lib/python/call.ts";
import { resolveScene, resolveWorlds } from "../src/lib/python/scenes.ts";
import { SHARE_LIMIT, readShareLink, shareLink } from "../src/lib/python/share.ts";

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
function check(condition, message) {
  if (!condition) throw new Failure(message);
}

/** Open one fixture and return helpers for driving it. */
async function open(name, { width = 1180, height = 900, query = "", path = `/dev/codelab/fixtures?lab=${name}${query}`, context: contextOptions = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, ...contextOptions });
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
    skip: () => lab.getByRole("button", { name: "Skip to end" }).click(),
    speed: (label) => lab.getByRole("radio", { name: label, exact: true }).click(),
    phase: (phase, timeout) => until((p) => document.querySelector("[data-codelab]")?.dataset.phase === p, phase, timeout, `phase "${phase}"`),
    status: (status, timeout) => until((s) => document.querySelector("[data-codelab]")?.dataset.status === s, status, timeout, `status "${status}"`),
    until,
    clock: async () => Number(await lab.locator("[data-lab-clock]").getAttribute("data-t")),
    statusText: () => lab.locator("[data-lab-status]").innerText(),
    consoleText: () => lab.locator("[data-lab-console]").innerText(),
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
          const skip = root?.querySelector('button[aria-label="Skip to end"]:not(:disabled)');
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
    for (const name of ["variants", "require", "hints", "blankChoices", "recorder", "noise"]) {
      const given = js(name);
      if (given !== undefined) props[name] = given;
    }
    const measure = text("measure");
    return measure ? { ...props, measure } : props;
  });
}

/** The query string that describes a lab on the spot. */
const spec = (props) => `&spec=${encodeURIComponent(JSON.stringify(props))}`;

/** A lab made on the spot from a program: run it to the end and hand back the lab, its result and its console. */
async function ran(name, program, props = {}) {
  const t = await open(name, { query: spec({ kind: "rover", scene: "open-floor", maxTime: 10, ...props, starter: program }) });
  const result = await t.runToEnd();
  return { t, result, text: await t.consoleText() };
}

/** Plain equality for the logic tests, with both sides in the message. */
function same(got, wanted, what) {
  check(JSON.stringify(got) === JSON.stringify(wanted), `${what}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(wanted)}`);
}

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
    const t = await open("infinite-loop");
    await t.run();
    await t.phase("live", 30_000);
    const started = Date.now();
    await t.status("killed", 12_000);
    measured["watchdog: spinning program ended after"] = `${Date.now() - started} ms`;
    const [result] = await t.results();
    check(result.error?.type === "Watchdog", `error: ${JSON.stringify(result.error)}`);
    check((await t.consoleText()).includes("without calling sleep()"), `console: ${await t.consoleText()}`);
    check((await t.clock()) > 0.4, "the half second before the loop was lost");
    await t.setCode('print("alive")\n');
    const again = Date.now();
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
    same(await run.getAttribute("aria-label"), "Make your prediction first", "the locked button's name");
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

    // Asked for, in order. A lane the lab cannot draw is left out; an empty list hides the strip.
    const program = "robot.wheels(1, 1)\nwhile robot.range() > 0.4:\n    plot('gap', robot.range())\n    sleep(0.02)\nrobot.stop()\n";
    t = await open("lanes", { query: spec({ kind: "rover", scene: "wall-stop", recorder: ["wheels", "speed", "range", "bumper", "plot:gap", "state"], starter: program }) });
    await t.runToEnd();
    same(await t.lab.locator("[data-lane]").evaluateAll((nodes) => nodes.map((node) => node.dataset.lane)), ["wheels", "speed", "range", "bumper", "plot:gap"], "lanes");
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
};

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
