import { bundle } from "@remotion/bundler";
import {
  openBrowser,
  getCompositions,
  renderMedia,
  renderStill,
} from "@remotion/renderer";
import { mkdir, rm, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
const args = process.argv.slice(2);
const still = args[0] === "--still";
if (still) args.shift();
const [slug, ...frames] = args;
if (!slug || (still && !frames.length))
  throw Error(
    "Use npm run render -- <slug|--all> or npm run still -- <slug> <frame> ...",
  );
const dir = still
  ? await mkdtemp(join(tmpdir(), "setpoint-"))
  : resolve("../public/media/video");
await mkdir(dir, { recursive: true });
const serveUrl = await bundle({ entryPoint: resolve("src/index.ts") });
const puppeteerInstance = await openBrowser("chrome");
try {
  const options = { serveUrl, puppeteerInstance };
  const films = (await getCompositions(serveUrl, { puppeteerInstance })).filter(
    (f) => f.id === slug || slug === "--all",
  );
  if (!films.length) throw Error("No composition found for " + slug);
  for (const composition of films) {
    const base = join(dir, composition.id);
    const opts = { ...options, composition };
    if (still) {
      for (const frame of frames.map(Number)) {
        const output = base + "-" + frame + ".png";
        await renderStill({ ...opts, frame, output, imageFormat: "png" });
        console.log(output);
      }
      continue;
    }
    console.log("Rendering", composition.id);
    await renderStill({
      ...opts,
      output: base + ".jpg",
      frame: composition.props.poster,
      imageFormat: "jpeg",
      jpegQuality: 95,
    });
    let last = 0;
    await renderMedia({
      ...opts,
      outputLocation: base + ".mp4",
      codec: "h264",
      pixelFormat: "yuv420p",
      crf: 18,
      muted: true,
      imageFormat: "png",
      concurrency: 5,
      onProgress: ({ progress }) => {
        if (progress - last >= 0.1) {
          last = progress;
          console.log(Math.round(100 * progress) + "%");
        }
      },
    });
    console.log(base + ".mp4");
  }
} finally {
  await puppeteerInstance.close({ silent: true });
  await rm(serveUrl, { recursive: true, force: true });
}
