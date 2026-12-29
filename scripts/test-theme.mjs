// The switch between the light and the dark theme, tried in a browser the way a learner uses it.
//
//   node scripts/test-theme.mjs                 against the dev server on 3210 (SHOT_BASE for another one)
//   node scripts/test-theme.mjs --browser=webkit
//
import assert from "node:assert/strict";
import * as playwright from "playwright";

const base = process.env.SHOT_BASE ?? "http://localhost:3210";
const name = process.argv.find((a) => a.startsWith("--browser="))?.slice(10) ?? "chromium";
const browser = await playwright[name].launch();

const LESSON = "/learn/what-is-a-robot/sense-think-act";
const ARTICLE = "/learn/unix-history/multics-to-unix";
const LAB = "/learn/filesystem/file-operations";
const DARK = "rgb(15, 18, 24)";
const LIGHT = "rgb(255, 255, 255)";

const look = (page) =>
  page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    page: getComputedStyle(document.body).backgroundColor,
    scheme: getComputedStyle(document.documentElement).colorScheme,
    bars: [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.content),
    saved: localStorage.getItem("setpoint:theme"),
  }));
const isDark = async (page, saved = "dark") => assert.deepEqual(await look(page), { theme: "dark", page: DARK, scheme: "dark", bars: ["#0f1218"], saved });
const isLight = async (page, saved = "light") => assert.deepEqual(await look(page), { theme: "light", page: LIGHT, scheme: "light", bars: ["#ffffff"], saved });
const toDark = (page) => page.getByRole("button", { name: "Switch to the dark theme" });
const toLight = (page) => page.getByRole("button", { name: "Switch to the light theme" });

let failed = 0;
async function check(title, run, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 }, ...options });
  await context.route("**/lab/**", (route) => route.abort());
  const errors = [];
  const open = async (path) => {
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && !/Failed to load resource|Failed to fetch|\/lab\/|Load failed|access control|NetworkError|NS_BINDING_ABORTED/.test(m.text()) && errors.push(m.text()));
    await page.goto(`${base}${path}`, { waitUntil: "load" });
    await page.getByRole("button", { name: /^Switch to the/ }).first().waitFor();
    return page;
  };
  try {
    await run({ open, context });
    assert.deepEqual(errors, [], "the page reported errors");
    console.log(`ok    ${title}`);
  } catch (error) {
    failed++;
    console.log(`FAIL  ${title}\n      ${String(error.message).split("\n").slice(0, 14).join("\n      ")}`);
  }
  await context.close();
}

await check("a first visit is light, on a dark computer too", async ({ open }) => isLight(await open("/"), null), { colorScheme: "dark" });

for (const [what, path] of [["the front page", "/"], ["a lesson", LESSON], ["an article", ARTICLE], ["a lab", LAB], ["the playground", "/playground"]]) {
  await check(`${what}: there and back, and kept after a reload`, async ({ open }) => {
    const page = await open(path);
    await toDark(page).click();
    await isDark(page);
    await page.reload();
    await toLight(page).waitFor();
    await isDark(page);
    await toLight(page).click();
    await isLight(page);
    await toDark(page).waitFor();
  });
}

await check("the switch is in reach on a phone, and nothing runs over the edge", async ({ open }) => {
  for (const path of ["/", LESSON, ARTICLE, LAB]) {
    const page = await open(path);
    const button = page.getByRole("button", { name: /^Switch to the/ });
    const box = await button.boundingBox();
    assert.ok(box && box.width >= 40 && box.height >= 40 && box.x >= 0 && box.x + box.width <= 360, `${path}: ${JSON.stringify(box)}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, path);
  }
}, { viewport: { width: 360, height: 740 } });

await check("never white first: dark is there before the page is drawn", async ({ open, context }) => {
  await (await open("/")).evaluate(() => localStorage.setItem("setpoint:theme", "dark"));
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.seen = [];
    const note = () => {
      if (document.body) window.seen.push(getComputedStyle(document.body).backgroundColor);
      if (window.seen.length < 40) requestAnimationFrame(note);
    };
    requestAnimationFrame(note);
  });
  await page.goto(`${base}${LESSON}`);
  await page.waitForFunction(() => window.seen.length >= 20);
  assert.deepEqual([...new Set(await page.evaluate(() => window.seen))], [DARK]);
});

await check("another tab that is open follows", async ({ open }) => {
  const one = await open("/");
  const two = await open(LESSON);
  await toDark(two).click();
  await toLight(one).waitFor();
  await isDark(one);
});

await check("the theme stays through links and the back button", async ({ open }) => {
  const page = await open("/");
  await toDark(page).click();
  await page.getByRole("link", { name: "Playground" }).first().click();
  await page.waitForURL("**/playground");
  await isDark(page);
  await page.goBack();
  await page.waitForURL((url) => url.pathname === "/");
  await isDark(page);
});

await check("everything changes at once, and hovering still fades afterwards", async ({ open }) => {
  const page = await open("/");
  await toDark(page).click();
  const link = page.getByRole("link", { name: "Playground" }).first();
  await page.waitForFunction(() => !("themeSwitch" in document.documentElement.dataset));
  assert.notEqual(await link.evaluate((el) => getComputedStyle(el).transitionProperty), "none");
});

await check("without storage the switch still works for the page", async ({ open, context }) => {
  await context.addInitScript(() => Object.defineProperty(window, "localStorage", { get: () => { throw new Error("blocked"); } }));
  const page = await open("/glossary");
  await toDark(page).click();
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), DARK);
});

await check("by keyboard, without moving the lesson on", async ({ open }) => {
  const page = await open(LESSON);
  const before = await page.locator("[data-step]").count();
  await toDark(page).focus();
  await page.keyboard.press("Enter");
  await isDark(page);
  assert.equal(await page.locator("[data-step]").count(), before);
});

await check("paper is white with dark ink", async ({ open }) => {
  const page = await open(ARTICLE);
  await toDark(page).click();
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).color), "rgb(18, 21, 31)");
});

await browser.close();
if (failed) console.log(`${failed} failed`);
process.exit(failed ? 1 : 0);
