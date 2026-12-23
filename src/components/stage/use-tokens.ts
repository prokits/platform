"use client";

import { useSyncExternalStore } from "react";

const NAMES = [
  "bg",
  "surface",
  "sunken",
  "raised",
  "ink",
  "ink-2",
  "ink-3",
  "ink-4",
  "line",
  "line-strong",
  "accent",
  "on-accent",
  "mark",
  "red",
  "green",
  "blue",
  "violet",
  "cyan",
  "orange",
  "yellow",
  "pink",
  "grid",
  "grid-strong",
  // the practice arena: the backdrop, the mat and what lies on it
  "stage",
  "stage-dot",
  "mat",
  "mat-dot",
  "mat-edge",
  "scene-shadow",
  "lamp-light",
  // the dark instrument panel, the same in both themes
  "panel",
  "panel-raised",
  "panel-line",
  "panel-ink",
  "panel-ink-2",
  "panel-cyan",
  "panel-red",
] as const;

export type TokenName = (typeof NAMES)[number];
export type Tokens = Record<TokenName, string> & { theme: "light" | "dark" };

/** Used on the server and before hydration. Mirrors the light theme in globals.css. */
const FALLBACK: Tokens = {
  theme: "light",
  bg: "#ffffff",
  surface: "#ffffff",
  sunken: "#f3f5f9",
  raised: "#ffffff",
  ink: "#12151f",
  "ink-2": "#434a5c",
  "ink-3": "#6a7285",
  "ink-4": "#a4abba",
  line: "#e6e9f0",
  "line-strong": "#cdd2de",
  accent: "#3457ff",
  "on-accent": "#ffffff",
  mark: "rgb(255 213 46 / 0.62)",
  red: "#d93a45",
  green: "#12864a",
  blue: "#1c7ed6",
  violet: "#7048e8",
  cyan: "#0a8296",
  orange: "#cf4d08",
  yellow: "#f2b600",
  pink: "#d6336c",
  grid: "rgb(18 21 31 / 0.06)",
  "grid-strong": "rgb(18 21 31 / 0.12)",
  stage: "#e7ebfb",
  "stage-dot": "#cdd5f3",
  mat: "#ffffff",
  "mat-dot": "#d4daf1",
  "mat-edge": "#c5cdee",
  "scene-shadow": "rgb(27 32 64 / 0.17)",
  "lamp-light": "#ffd45c",
  panel: "#111634",
  "panel-raised": "#1b2149",
  "panel-line": "#2c3463",
  "panel-ink": "#f2f4ff",
  "panel-ink-2": "#a3acd6",
  "panel-cyan": "#52d6ea",
  "panel-red": "#ff7a86",
};

let cache: Tokens | null = null;

function read(): Tokens {
  const root = document.documentElement;
  const theme = root.dataset.theme === "dark" ? "dark" : "light";
  if (cache && cache.theme === theme) return cache;
  const style = getComputedStyle(root);
  const out = { theme } as Tokens;
  for (const name of NAMES) {
    out[name] = style.getPropertyValue(`--${name}`).trim() || FALLBACK[name];
  }
  cache = out;
  return out;
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(() => {
    cache = null;
    onChange();
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/**
 * The current theme's colours as strings, for canvas and three.js code where CSS classes do not reach.
 * Re-renders when the theme changes.
 */
export function useTokens(): Tokens {
  return useSyncExternalStore(subscribe, read, () => FALLBACK);
}
