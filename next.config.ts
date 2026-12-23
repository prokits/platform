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

// Plugins are named by string so Turbopack can load them (functions can't cross into Rust).
const withMDX = createMDX({
  options: {
    remarkPlugins: ["remark-gfm", "remark-math"],
    rehypePlugins: [["rehype-katex", { strict: false, throwOnError: false }]],
  },
});

export default withMDX(nextConfig);
