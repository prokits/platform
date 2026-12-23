// Look at a lesson the way a reviewer would: every step at once, on a laptop and a phone, light and dark.
//
//   node scripts/lesson-shots.mjs /learn/what-is-a-robot/sense-think-act /tmp/shots
//   node scripts/lesson-shots.mjs /dev/wiring /tmp/shots --only=desktop-light
//
// For each of the four looks it opens the page with ?preview=all (every step visible), reports the HTTP status,
// page errors, console errors and sideways overflow, and saves:
//   <look>-page-N.png   the whole page, cut into screens you can read
//   <look>-stage-N.png  each interactive stage by itself
// The dev server must already be running on port 3210. Exits 1 if any look had a problem.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const [route, out] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!route || !out) {
  console.error("usage: node scripts/lesson-shots.mjs <route> <output folder> [--only=desktop-light,phone-dark] [--no-stages]");
  process.exit(2);
}
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",");
const stagesToo = !process.argv.includes("--no-stages");
mkdirSync(out, { recursive: true });

const LOOKS = [
  { name: "desktop-light", width: 1280, height: 900, scale: 1, dark: false },
  { name: "desktop-dark", width: 1280, height: 900, scale: 1, dark: true },
  { name: "phone-light", width: 390, height: 844, scale: 2, dark: false, phone: true },
  { name: "phone-dark", width: 390, height: 844, scale: 2, dark: true, phone: true },
].filter((look) => !only || only.includes(look.name));

const url = `http://localhost:3210${route}${route.includes("?") ? "&" : "?"}preview=all`;
const browser = await chromium.launch();
let bad = 0;

for (const look of LOOKS) {
  const context = await browser.newContext({ viewport: { width: look.width, height: look.height }, deviceScaleFactor: look.scale, isMobile: !!look.phone, hasTouch: !!look.phone });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && problems.push(`console error: ${m.text().slice(0, 240)}`));
  const response = await page.goto(url, { waitUntil: "networkidle" });
  if (look.dark) await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await page.evaluate(() => document.fonts.ready);

  // Scroll through once so pictures that load lazily are in before anything is photographed.
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += look.height) {
    await page.evaluate((to) => window.scrollTo(0, to), y);
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (overflow > 0) problems.push(`the page is ${overflow}px wider than the screen`);
  const broken = await page.evaluate(() => [...document.images].filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.getAttribute("src")));
  for (const src of broken) problems.push(`image did not load: ${src}`);
  if (!response || response.status() !== 200) problems.push(`HTTP ${response?.status() ?? "no response"}`);

  // The whole page in pieces about two screens tall, small enough to read one at a time.
  const full = await page.evaluate(() => document.documentElement.scrollHeight);
  const slice = look.phone ? 1600 : 1500;
  let pages = 0;
  for (let y = 0; y < full; y += slice) {
    await page.screenshot({ path: `${out}/${look.name}-page-${String(pages).padStart(2, "0")}.png`, fullPage: true, clip: { x: 0, y, width: look.width, height: Math.min(slice, full - y) } });
    pages++;
  }

  let stageCount = 0;
  if (stagesToo) {
    const stages = page.locator("[data-stage]");
    stageCount = await stages.count();
    // A stage can be as tall as a phone's screen. Take the site header and the lesson bar away first, or they
    // lie over its top and bottom in the picture.
    await page.evaluate(() => {
      for (const el of document.querySelectorAll("body *")) {
        if (el.closest("[data-stage]")) continue;
        const position = getComputedStyle(el).position;
        if (position === "fixed" || position === "sticky") el.style.visibility = "hidden";
      }
    });
    for (let i = 0; i < stageCount; i++) {
      const stage = stages.nth(i);
      await stage.scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      // Cut it out of the whole page: an element's own screenshot stops at the edge of the screen.
      const box = await stage.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height };
      });
      await page.screenshot({ path: `${out}/${look.name}-stage-${String(i).padStart(2, "0")}.png`, fullPage: true, clip: box });
    }
  }

  console.log(`${look.name}: ${pages} page pieces, ${stageCount} stages, ${problems.length ? `${problems.length} problem(s)` : "no problems"}`);
  for (const p of [...new Set(problems)]) console.log(`  ${p}`);
  bad += problems.length;
  await context.close();
}

await browser.close();
console.log(`saved in ${out}`);
process.exit(bad ? 1 : 0);
