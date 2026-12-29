// Can everything be read and seen in both themes? Opens pages of the running dev server in light and in dark, every step of a
// lesson at once, and measures against the pixels that are really on the screen:
//
//   text    words whose contrast with what is behind them is below 4.5 to 1 (3 to 1 for large ones)
//   mark    a shape that stands out in light and nearly disappears in dark
//
//   node --import ./scripts/ts-hooks.mjs scripts/check-themes.mjs                    every page and every lesson
//   node --import ./scripts/ts-hooks.mjs scripts/check-themes.mjs /learn/ssh /dev    only addresses that begin like this
//
//   --phone        390 px wide instead of 1280
//   --all          text that is hard to read in light too, not only what is worse in dark
//   --jobs=4       pages at a time
//   --json=file    everything that was found, one entry for each kind of element on each page
//
// The machine of the Linux course is not loaded (its files are large), so its terminal stays empty here. SHOT_BASE is the
// address of another server. Exits 1 if anything was found or a page had an error.
import { readdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { course as robotics } from "../content/course.ts";
import { course as linux } from "../content/linux-course.ts";

const args = process.argv.slice(2);
const value = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const wanted = args.filter((a) => !a.startsWith("--"));
const phone = args.includes("--phone");
const all = args.includes("--all");
const base = process.env.SHOT_BASE ?? "http://localhost:3210";

const lessons = [robotics, linux].flatMap((course) => course.chapters.flatMap((chapter) => chapter.lessons.map((lesson) => `/learn/${chapter.slug}/${lesson.slug}`)));
const pages = ["/", "/courses/robotics", "/courses/linux", "/playground", "/replay", "/hardware", "/glossary", "/no-such-page"];
const dev = readdirSync(new URL("../src/app/dev", import.meta.url), { withFileTypes: true }).filter((entry) => entry.isDirectory() && entry.name !== "ping").map((entry) => `/dev/${entry.name}`);
const routes = wanted.length ? [...pages, ...lessons, ...dev].filter((route) => wanted.some((start) => (start === "/" ? route === "/" : route.startsWith(start)))) : [...pages, ...lessons];

const size = phone ? { width: 390, height: 844 } : { width: 1280, height: 900 };

/** Runs in the page: what there is to measure on this screen, with its colour, and where. */
function collect() {
  const parse = (() => {
    const context = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
    const known = new Map();
    return (css) => {
      if (known.has(css)) return known.get(css);
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = "#000";
      context.fillStyle = css;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      known.set(css, [r, g, b, a / 255]);
      return known.get(css);
    };
  })();
  const shown = new WeakMap();
  /** How much of an element is let through by itself and everything around it. */
  const through = (el) => {
    if (!el) return 1;
    if (shown.has(el)) return shown.get(el);
    const style = getComputedStyle(el);
    const own = style.visibility === "hidden" || style.display === "none" ? 0 : Number(style.opacity);
    const result = own * through(el.parentElement);
    shown.set(el, result);
    return result;
  };
  const describe = (el) => {
    const stage = el.closest("[data-stage]")?.querySelector("h1,h2,h3,h4,p,span")?.textContent?.slice(0, 40);
    const name = (e) => `${e.tagName.toLowerCase()}${e.id && !/[:«_]/.test(e.id) ? `#${e.id}` : ""}${e.getAttribute("class") ? `.${e.getAttribute("class").trim().split(/\s+/).slice(0, 9).join(".")}` : ""}`;
    return { el: name(el), parent: el.parentElement ? name(el.parentElement) : "", stage };
  };
  const onScreen = (r) => r.width > 1 && r.height > 1 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  const box = (r) => [r.left, r.top, r.right, r.bottom];
  /** Scrolled out of a box that scrolls, such as the end of a long line of code: something else is in its place. */
  const scrolledAway = (el, r) => {
    const [x, y] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      if (getComputedStyle(e).overflow === "visible" || getComputedStyle(e).display === "inline") continue;
      const b = e.getBoundingClientRect();
      if (x < b.left || x > b.right || y < b.top || y > b.bottom) return true;
    }
    return false;
  };
  const found = [];

  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (words.nextNode()) {
    const node = words.currentNode;
    const text = node.textContent.trim();
    const el = node.parentElement;
    if (!text || !el || el.closest("script,style,title,desc,noscript,.sr-only,.katex-mathml,iframe,option")) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rect = [...range.getClientRects()].find(onScreen);
    if (!rect || scrolledAway(el, rect)) continue;
    const opacity = through(el);
    if (opacity < 0.05) continue;
    const style = getComputedStyle(el);
    const svg = el instanceof SVGElement;
    const [r, g, b, a] = parse(svg ? style.fill : style.color);
    const px = parseFloat(style.fontSize);
    // Text that is switched off may be pale.
    const off = !!el.closest(":disabled,[aria-disabled=true],[data-disabled],[aria-hidden=true]");
    found.push({ kind: "text", rect: box(rect), color: [r, g, b, a * opacity * (svg ? Number(style.fillOpacity) : 1)], large: px >= 24 || (px >= 18.6 && Number(style.fontWeight) >= 700), off, text: text.slice(0, 50), halo: svg && parseFloat(style.strokeWidth) >= 3 && style.paintOrder.startsWith("stroke") && parse(style.stroke)[3] > 0.9 ? parse(style.stroke).slice(0, 3) : undefined, ...describe(el) });
  }

  const paint = (el, css, extra, rect) => {
    if (!css || css === "none" || css.startsWith("url(")) return;
    const [r, g, b, a] = parse(css);
    if (a * extra < 0.12) return;
    found.push({ kind: "mark", rect: box(rect), color: [r, g, b, a * extra], css, ...describe(el) });
  };
  for (const el of document.querySelectorAll("svg :is(path,rect,circle,ellipse,line,polyline,polygon)")) {
    if (el.closest("defs,clipPath,mask,pattern")) continue;
    const rect = el.getBoundingClientRect();
    const wide = { left: rect.left - 1, top: rect.top - 1, right: rect.right + 1, bottom: rect.bottom + 1, width: rect.width + 2, height: rect.height + 2 };
    if (!onScreen(wide)) continue;
    const opacity = through(el);
    if (opacity < 0.05) continue;
    const style = getComputedStyle(el);
    if (!/^(line|polyline)$/.test(el.tagName)) paint(el, style.fill, opacity * Number(style.fillOpacity), wide);
    if (parseFloat(style.strokeWidth) > 0.4) paint(el, style.stroke, opacity * Number(style.strokeOpacity), wide);
  }
  for (const el of document.querySelectorAll("body :is(span,div,i,b,button,li,a,td,p,section,aside,figure)")) {
    const rect = el.getBoundingClientRect();
    if (!onScreen(rect) || (rect.width > 700 && rect.height > 400)) continue;
    const style = getComputedStyle(el);
    const back = style.backgroundColor;
    if (back === "rgba(0, 0, 0, 0)") continue;
    const opacity = through(el);
    if (opacity >= 0.05) paint(el, back, opacity, rect);
  }
  return found;
}

/** Runs in a page of its own: the colour behind each thing, from the picture. */
async function measure({ picture, found }) {
  const image = await createImageBitmap(await (await fetch(picture)).blob());
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  const { data, width, height } = context.getImageData(0, 0, image.width, image.height);
  const linear = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const light = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  const contrast = (a, b) => {
    const [x, y] = [light(a), light(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  /** How different two colours look, in OKLab. Contrast knows only how light they are: navy on black has little of it and is easy to see. */
  const apart = (a, b) => {
    const [p, q] = [a, b].map((c) => {
      const [x, y, z] = c.map(linear);
      const l = Math.cbrt(0.4122214708 * x + 0.5363325363 * y + 0.0514459929 * z);
      const m = Math.cbrt(0.2119034982 * x + 0.6806995451 * y + 0.1073969566 * z);
      const s = Math.cbrt(0.0883024619 * x + 0.2817188376 * y + 0.6299787005 * z);
      return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
    });
    return Math.hypot(...p.map((v, i) => v - q[i]));
  };
  return found.map((thing) => {
    // Close round something tiny, or the thing it lies on is missed: a knob on its switch.
    const tiny = Math.max(thing.rect[2] - thing.rect[0], thing.rect[3] - thing.rect[1]) < 12;
    const pad = thing.kind === "text" ? 1 : tiny ? 2 : 5;
    const x0 = Math.max(0, Math.floor(thing.rect[0] - pad));
    const y0 = Math.max(0, Math.floor(thing.rect[1] - pad));
    const x1 = Math.min(width, Math.ceil(thing.rect[2] + pad));
    const y1 = Math.min(height, Math.ceil(thing.rect[3] + pad));
    const step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0) * (y1 - y0)) / 4000)));
    const counts = new Map();
    const look = (x, y) => {
      const i = (y * width + x) * 4;
      const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      counts.set(key, (counts.get(key) ?? 0) + 1);
    };
    // Behind text is what most of its box shows. Behind a shape is what lies round it.
    if (thing.kind === "text") for (let y = y0; y < y1; y += step) for (let x = x0; x < x1; x += step) look(x, y);
    else {
      for (let x = x0; x < x1; x++) for (const y of [y0, y0 + 1, y1 - 2, y1 - 1]) if (y >= 0) look(x, y);
      for (let y = y0; y < y1; y++) for (const x of [x0, x0 + 1, x1 - 2, x1 - 1]) if (x >= 0) look(x, y);
    }
    let most = 0;
    let best = 0;
    for (const [key, n] of counts) if (n > most) [best, most] = [key, n];
    const back = thing.halo ?? [best >> 16, (best >> 8) & 255, best & 255];
    const [r, g, b, a] = thing.color;
    const front = [r, g, b].map((c, i) => Math.round(c * a + back[i] * (1 - a)));
    const hex = (c) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    return { ...thing, ratio: contrast(front, back), apart: apart(front, back), front: hex(front), back: hex(back) };
  });
}

const browser = await chromium.launch();
const bench = await (await browser.newContext()).newPage();

async function scan(route, theme) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1, reducedMotion: "reduce", isMobile: phone, hasTouch: phone });
  await context.addInitScript((t) => localStorage.setItem("setpoint:theme", t), theme);
  await context.route("**/lab/**", (request) => request.abort());
  const page = await context.newPage();
  const errors = new Set();
  page.on("pageerror", (e) => errors.add(`page error: ${e.message.slice(0, 200)}`));
  page.on("console", (m) => m.type() === "error" && !/Failed to (load resource|fetch)|\/lab\//.test(m.text()) && errors.add(`console error: ${m.text().slice(0, 200)}`));
  const things = new Map();
  try {
    await page.goto(`${base}${route}${route.startsWith("/learn") ? "?preview=all" : ""}`, { waitUntil: "load", timeout: 120_000 });
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < total; y += size.height - 140) {
      await page.evaluate((to) => window.scrollTo(0, to), y);
      await page.waitForTimeout(220);
      const found = await page.evaluate(collect);
      const picture = `data:image/png;base64,${(await page.screenshot()).toString("base64")}`;
      for (const thing of await bench.evaluate(measure, { picture, found })) {
        const key = `${thing.kind}|${thing.el}|${thing.parent}|${thing.kind === "text" ? thing.text : ""}`;
        const before = things.get(key);
        // The same thing seen twice: under the bar at the top it looks worse than it is.
        if (!before || thing.ratio > before.ratio) things.set(key, thing);
      }
    }
  } catch (error) {
    errors.add(`could not be opened: ${error.message.split("\n")[0]}`);
  }
  await context.close();
  return { things, errors };
}

const findings = [];
let done = 0;
const queue = [...routes];
await Promise.all(
  Array.from({ length: Number(value("jobs", 4)) }, async () => {
    for (let route = queue.shift(); route; route = queue.shift()) {
      const light = await scan(route, "light");
      const dark = await scan(route, "dark");
      for (const [theme, { errors }] of Object.entries({ light, dark })) for (const text of errors) findings.push({ route, kind: "error", theme, text });
      for (const [key, d] of dark.things) {
        const l = light.things.get(key);
        if (d.kind === "text") {
          const least = d.large ? 3 : 4.5;
          if (!d.off && d.ratio < least - 0.05 && (all || !l || l.ratio >= least || d.ratio < l.ratio - 0.3)) findings.push({ route, theme: "dark", ...d, light: l?.ratio });
        } else if (l && l.ratio >= 1.5 && d.ratio < 1.22 && d.apart < 0.06) findings.push({ route, theme: "dark", ...d, light: l.ratio });
      }
      if (all) for (const l of light.things.values()) if (l.kind === "text" && !l.off && l.ratio < (l.large ? 3 : 4.5) - 0.05) findings.push({ route, theme: "light", ...l, light: l.ratio });
      done++;
      if (done % 10 === 0 || done === routes.length) console.error(`${done} of ${routes.length} pages`);
    }
  }),
);
await browser.close();

if (value("json")) writeFileSync(value("json"), JSON.stringify(findings, null, 1));

// One line for each kind of element, however many pages it is on.
const groups = new Map();
for (const f of findings) {
  const key = f.kind === "error" ? `error|${f.text}` : `${f.kind}|${f.theme}|${f.el}|${f.front}|${f.back}`;
  const group = groups.get(key) ?? { ...f, routes: new Set() };
  group.routes.add(f.route);
  groups.set(key, group);
}
for (const g of [...groups.values()].sort((a, b) => a.kind.localeCompare(b.kind) || b.routes.size - a.routes.size)) {
  const where = `${[...g.routes].slice(0, 3).join(" ")}${g.routes.size > 3 ? ` and ${g.routes.size - 3} more` : ""}`;
  if (g.kind === "error") console.log(`error  ${g.theme}: ${g.text}\n       ${where}`);
  else console.log(`${g.kind}   ${g.theme}: ${g.ratio.toFixed(2)} to 1, in light ${g.light?.toFixed(2) ?? "not there"}   ${g.front} on ${g.back}${g.text ? `   "${g.text}"` : ""}${g.stage ? `   in "${g.stage}"` : ""}\n       ${g.el}\n       ${where}`);
}
console.log(`${routes.length} page(s), ${groups.size} thing(s) to look at`);
process.exit(groups.size ? 1 : 0);
