#!/usr/bin/env node
/**
 * End-to-end test of the code lab, in a real browser, against the running dev server.
 *
 *   node scripts/test-codelab.mjs [options]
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
async function open(name, { width = 1180, height = 900, query = "", path = `/dev/codelab/fixtures?lab=${name}${query}` } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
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
    /** Run, check that playback moves, jump to the end, and return the result the lab reported. */
    runToEnd: async function () {
      const before = (await this.results()).length;
      await this.run();
      await this.phase("live", 30_000);
      await this.skip();
      await this.phase("ended", 20_000);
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
    return { id: text("id"), kind: text("kind"), scene: text("scene") ?? js("scene"), checks: js("checks"), starter: js("starter"), solution: js("solution"), maxTime: js("maxTime") };
  });
}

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

  "layout: 340 px wide, no sideways scroll, and the simulation takes over on Run": async () => {
    const t = await open("wall-stop", { width: 372, height: 800, query: "&w=340" });
    const box = await t.lab.boundingBox();
    check(Math.abs(box.width - 340) <= 1, `the lab is ${box.width} px wide`);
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
    check(examples.length >= 4, `expected the three complete examples and the custom scene, found ${examples.length}`);
    let t = null;
    for (const example of examples) {
      const { id, solution, ...props } = example;
      check(id && props.kind && props.starter && props.checks?.length, `could not read the example "${id}" out of the docs`);
      const spec = (starter) => `&spec=${encodeURIComponent(JSON.stringify({ ...props, starter }))}`;
      // The starter is where the learner begins: it has to run, though it need not pass.
      if (t) await t.close();
      t = await open(`doc-${id}`, { query: spec(props.starter) });
      const first = await t.runToEnd();
      check(first.status === "ok" || first.status === "time-limit", `${id}: the starter ended with ${first.error?.title}: ${first.error?.message}`);
      check(solution === undefined ? first.passed : true, `${id}: the example has no solution, so its starter should pass: ${JSON.stringify(first.checks)}`);
      if (solution === undefined) continue;
      check(t.problems.length === 0, `${id}: the page logged errors: ${t.problems.join(" | ")}`);
      await t.close();
      t = await open(`doc-${id}-solution`, { query: spec(solution) });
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
const BUILD_NOISE = /status of 500|Turbopack|turbopack|subprocess crashed|globals\.css|Module not found|doesn't exist in target module|Build Error/;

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
