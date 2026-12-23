#!/usr/bin/env node
/**
 * Screenshot a page of the running dev server.
 *
 *   node scripts/shot.mjs <url-or-path> <out.png> [options]
 *
 * Options:
 *   --width=1280 --height=800   viewport size
 *   --mobile                    390x844 phone viewport
 *   --dark                      render the dark theme
 *   --full                      capture the full page height
 *   --wait=500                  extra milliseconds to wait before the capture
 *   --selector=".css"           capture only this element
 *   --click="text or css"       click something first (repeatable, in order).
 *                               Also: "button:Continue" (button by exact name), "option:Right" (quiz option
 *                               containing the text), "key:Enter" (press a key),
 *                               "fill:0.3" (type into the last empty text field)
 *   --eval="js"                 run a snippet in the page first (repeatable)
 *   --console                   print the page's console messages and errors
 *   --motion                    allow animation (by default the page is told to reduce motion, for stable shots)
 *
 * Paths are resolved against http://localhost:3210.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith("--"));
const flags = args.filter((a) => a.startsWith("--"));
const flag = (name) => flags.some((f) => f === `--${name}`);
const value = (name, fallback) => {
  const hit = flags.find((f) => f.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const values = (name) => flags.filter((f) => f.startsWith(`--${name}=`)).map((f) => f.slice(name.length + 3));

if (positional.length < 2) {
  console.error("usage: node scripts/shot.mjs <url-or-path> <out.png> [--mobile] [--dark] [--full] [--wait=ms] [--selector=css] [--click=target] [--eval=js] [--console]");
  process.exit(2);
}

const base = process.env.SHOT_BASE ?? "http://localhost:3210";
const url = positional[0].startsWith("http") ? positional[0] : `${base}${positional[0].startsWith("/") ? "" : "/"}${positional[0]}`;
const out = resolve(positional[1]);
mkdirSync(dirname(out), { recursive: true });

const mobile = flag("mobile");
const width = Number(value("width", mobile ? 390 : 1280));
const height = Number(value("height", mobile ? 844 : 800));
const dark = flag("dark");

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: 2,
  colorScheme: dark ? "dark" : "light",
  isMobile: mobile,
  hasTouch: mobile,
  reducedMotion: flag("motion") ? "no-preference" : "reduce",
});
await context.addInitScript((theme) => {
  try {
    localStorage.setItem("setpoint:theme", theme);
  } catch {}
}, dark ? "dark" : "light");

const page = await context.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error") problems.push(`console.error: ${m.text()}`);
  else if (flag("console")) console.log(`[${m.type()}] ${m.text()}`);
});

const response = await page.goto(url, { waitUntil: "networkidle", timeout: 90_000 });
if (!response || !response.ok()) problems.push(`HTTP ${response ? response.status() : "no response"} for ${url}`);
await page.evaluate(() => document.fonts.ready);

for (const snippet of values("eval")) {
  await page.evaluate(snippet);
}
for (const target of values("click")) {
  if (target.startsWith("key:")) {
    // --click="key:Enter" presses a key instead of clicking.
    await page.keyboard.press(target.slice(4));
  } else if (target.startsWith("button:")) {
    // --click="button:Continue" clicks the button with exactly that name.
    await page.getByRole("button", { name: target.slice(7), exact: true }).first().click({ timeout: 10_000 });
  } else if (target.startsWith("fill:")) {
    // --click="fill:0.3" types into the last empty text field on the page (a numeric answer, usually).
    const fields = page.locator('input:not([type]), input[type="text"], input[inputmode], textarea');
    const n = await fields.count();
    let filled = false;
    for (let i = n - 1; i >= 0 && !filled; i--) {
      const field = fields.nth(i);
      if ((await field.isEditable()) && (await field.inputValue()) === "") {
        await field.fill(target.slice(5));
        filled = true;
      }
    }
    if (!filled) problems.push(`fill: no empty text field found for "${target.slice(5)}"`);
  } else if (target.startsWith("option:")) {
    // --click="option:Right" clicks a quiz option (radio or checkbox) whose text contains this.
    await page.locator('[role="radio"], [role="checkbox"]').filter({ hasText: target.slice(7) }).first().click({ timeout: 10_000 });
  } else {
    const locator = /^[.#\[]/.test(target) ? page.locator(target).first() : page.getByText(target, { exact: false }).first();
    await locator.click({ timeout: 10_000 });
  }
  await page.waitForTimeout(250);
}
await page.waitForTimeout(Number(value("wait", 300)));

const selector = value("selector", null);
if (selector) {
  await page.locator(selector).first().screenshot({ path: out });
} else {
  await page.screenshot({ path: out, fullPage: flag("full") });
}
await browser.close();

console.log(`saved ${out} (${width}x${height}${dark ? ", dark" : ""})`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s) on the page:`);
  for (const p of [...new Set(problems)].slice(0, 20)) console.log(`  - ${p}`);
  process.exitCode = 1;
}
