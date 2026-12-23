import { Easing, interpolate, spring } from "remotion";
import { loadFont as title } from "@remotion/google-fonts/Gabarito";
import { loadFont as body } from "@remotion/google-fonts/Figtree";
import { loadFont as code } from "@remotion/google-fonts/IBMPlexMono";
export const font = {
  title: title("normal", { weights: ["700", "800"], subsets: ["latin"] })
    .fontFamily,
  body: body("normal", { weights: ["500", "600", "700"], subsets: ["latin"] })
    .fontFamily,
  code: code("normal", { weights: ["500"], subsets: ["latin"] }).fontFamily,
};
export const c = {
  bg: "#ffffff",
  panel: "#f3f5f9",
  ink: "#12151f",
  secondary: "#434a5c",
  muted: "#6a7285",
  line: "#e6e9f0",
  strong: "#cdd2de",
  blue: "#3457ff",
  edge: "#2038c4",
  red: "#d93a45",
  green: "#12864a",
  violet: "#7048e8",
  cyan: "#0a8296",
  orange: "#cf4d08",
  yellow: "#f2b600",
};
export const out = Easing.bezier(0.23, 1, 0.32, 1);
export const move = Easing.bezier(0.45, 0, 0.55, 1);
export const ramp = (f: number, a: number, b: number, easing = move) =>
  interpolate(f, [a, b], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });
export const enter = (f: number, start: number, n = 15) =>
  ramp(f, start, start + n, out);
export const show = (f: number, start: number, end: number, n = 12) =>
  enter(f, start, n) * (1 - ramp(f, end - n, end));
export const settle = (f: number, start: number) =>
  spring({
    fps: 30,
    frame: f - start,
    config: { damping: 26, stiffness: 185 },
  });
