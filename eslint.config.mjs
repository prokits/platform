import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Not this project's code: the shipped runtimes and the video project with its own rules.
    "public/pyodide/**",
    "public/lab/v86-*/libv86.mjs",
    "video/**",
  ]),
]);

export default eslintConfig;
