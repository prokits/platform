import path from "node:path";
import type { NextConfig } from "next";
import createMDX from "@next/mdx";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  pageExtensions: ["ts", "tsx", "md", "mdx"],
  devIndicators: false,
  // The firmware download reads these from disk when asked (src/app/hardware/setpoint-firmware.zip/route.ts).
  outputFileTracingIncludes: {
    "/hardware/setpoint-firmware.zip": ["./firmware/**/*", "./docs/hardware/protocol.md"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Plugins are named by string so Turbopack can load them (functions can't cross into Rust). The loader resolves a
// name from the folder of the MDX file being compiled, so the course's own plugin is given by its full path
// (`next dev` and `next build` both run from the repo root).
const keepUnits = path.resolve("src/lib/mdx/remark-keep-units.mjs");

const withMDX = createMDX({
  options: {
    // The number is only there to be raised when the plugin's own file changes: see the note in that file.
    remarkPlugins: ["remark-gfm", "remark-math", [keepUnits, { edition: 3 }]],
    rehypePlugins: [["rehype-katex", { strict: false, throwOnError: false }]],
  },
});

export default withMDX(nextConfig);
