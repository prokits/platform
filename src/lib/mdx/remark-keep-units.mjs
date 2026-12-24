/**
 * Keeps a number and its unit on one line in lesson prose: "14 s", "0.30 m", "6 V", "0.5 m/s". A pair of numbers in
 * brackets stays together too: a place, "(−1.30, 1.10)", a cell, "(15, 20)", or a pose, "(90°, −90°)".
 *
 * A remark plugin for the lessons' MDX (named in next.config.ts). It swaps the space between a digit and a unit's
 * symbol for a no-break space, in the prose and in the few widget props that are plain sentences (PROSE_PROPS,
 * and only when written as a string: `caption="..."`). Code, maths and every other prop are left as written.
 * The symbols are the ones the course uses; a longer word that merely starts with one ("5 seconds", "3 metres",
 * "2 motors") is not a unit and keeps its ordinary space.
 *
 * The dev server loads this file once and keeps what it compiled: after changing it, raise the number next to its
 * name in next.config.ts so every lesson is compiled again.
 */

const UNITS = [
  // time, length, speed
  "ms", "s", "mm", "cm", "km", "m", "mm/s", "cm/s", "m/s", "m/s²", "/s",
  // angles and turning
  "rad", "rad/s", "°", "°/s", "rpm",
  // electricity, force, mass
  "mV", "V", "mA", "A", "Ω", "kΩ", "W", "N", "N·m", "g", "kg",
  // the rest
  "Hz", "kHz", "px", "°C",
];

const escaped = UNITS.slice()
  .sort((a, b) => b.length - a.length)
  .map((unit) => unit.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"))
  .join("|");
// A digit, one ordinary space, a unit, and then anything but more of a word (or a slash: "2 m/min" is not "2 m").
const PAIR = new RegExp(`(\\d) (?=(?:${escaped})(?![\\p{L}\\p{N}/]))`, "gu");

// Two numbers in brackets, with a comma and an ordinary space between them.
const NUMBER = "[−-]?\\d+(?:\\.\\d+)?°?";
const POINT = new RegExp(`(\\(${NUMBER},) (?=${NUMBER}\\))`, "gu");

/** The same swap for a plain string, for anything that wants it outside MDX. */
export const keepUnits = (text) => text.replace(PAIR, "$1\u00a0").replace(POINT, "$1\u00a0");

/** Props that hold a sentence for the learner to read, on any widget. Names, labels and code are not among them. */
const PROSE_PROPS = new Set(["caption", "question", "explain", "hint", "feedback", "prompt"]);

function walk(node) {
  if (node.type === "text") {
    node.value = keepUnits(node.value);
    return;
  }
  if (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") {
    for (const attribute of node.attributes ?? []) {
      if (attribute.type === "mdxJsxAttribute" && typeof attribute.value === "string" && PROSE_PROPS.has(attribute.name)) attribute.value = keepUnits(attribute.value);
    }
  }
  if (node.children) for (const child of node.children) walk(child);
}

export default function remarkKeepUnits() {
  return (tree) => walk(tree);
}
