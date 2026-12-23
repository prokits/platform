import { readFile } from "node:fs/promises";
import path from "node:path";
import { FIRMWARE_FILES } from "../boards";
import { zip } from "../zip";

/**
 * The reference firmware as one download: the three firmwares, their READMEs and the protocol
 * description, laid out as they are in the repository so that the links between them still work.
 * Read from disk on request, so the download is always the firmware this build of the course expects.
 * The files are named for the bundler in next.config.ts (outputFileTracingIncludes): left to work it out from the
 * call below, it would ship the whole project with this route.
 */
export async function GET() {
  const root = process.cwd();
  try {
    const entries = await Promise.all(
      FIRMWARE_FILES.map(async (file) => ({ name: `setpoint-firmware/${file}`, data: new Uint8Array(await readFile(path.join(/* turbopackIgnore: true */ root, file))) })),
    );
    return new Response(zip(entries), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="setpoint-firmware.zip"',
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch {
    return new Response("The firmware files are missing from this deployment.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
