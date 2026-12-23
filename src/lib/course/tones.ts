/**
 * Each chapter has a colour, used for its number badge, its progress and its place on the course map.
 * Class names are written out in full so Tailwind can see them.
 */
export type ChapterTone = {
  name: string;
  /** Solid fill, with `on` as the text colour on top of it. */
  fill: string;
  on: string;
  soft: string;
  text: string;
  border: string;
};

const TONES: ChapterTone[] = [
  { name: "blue", fill: "bg-accent", on: "text-on-accent", soft: "bg-accent-soft", text: "text-accent", border: "border-accent" },
  { name: "orange", fill: "bg-orange", on: "text-bg", soft: "bg-orange-soft", text: "text-orange", border: "border-orange" },
  { name: "green", fill: "bg-green", on: "text-bg", soft: "bg-green-soft", text: "text-green", border: "border-green" },
  { name: "violet", fill: "bg-violet", on: "text-bg", soft: "bg-violet-soft", text: "text-violet", border: "border-violet" },
  { name: "cyan", fill: "bg-cyan", on: "text-bg", soft: "bg-cyan-soft", text: "text-cyan", border: "border-cyan" },
  { name: "pink", fill: "bg-pink", on: "text-bg", soft: "bg-pink-soft", text: "text-pink", border: "border-pink" },
];

export function chapterTone(index: number): ChapterTone {
  return TONES[index % TONES.length];
}
