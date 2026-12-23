/**
 * Which step of a lesson file each code lab is in, by the lab's id: { "first-program-park": 3 }. Steps count from 0.
 *
 * The lesson shell needs this to follow a link to a lab ("#lab=<id>&code=..."): a step the learner has not reached is
 * not on the page, so the shell cannot look for the lab there. Read from the file's text, which is always to hand.
 */
export function labStepsIn(source: string): Record<string, number> {
  const out: Record<string, number> = {};
  // Fenced examples are prose about labs, not labs.
  const text = source.replace(/^```[\s\S]*?^```/gm, "");
  const opener = /<(Step|CodeLab)\b/g;
  let step = -1;
  for (let found = opener.exec(text); found; found = opener.exec(text)) {
    if (found[1] === "Step") {
      step += 1;
      continue;
    }
    if (step < 0) continue;
    // The id is a plain string prop of the tag. Look no further than the next tag of either kind.
    const rest = text.slice(found.index + found[0].length);
    const end = rest.search(/<(Step|CodeLab)\b/);
    const id = /\bid=(?:"([^"]+)"|'([^']+)'|\{"([^"]+)"\}|\{'([^']+)'\})/.exec(end < 0 ? rest : rest.slice(0, end));
    const name = id ? (id[1] ?? id[2] ?? id[3] ?? id[4]) : undefined;
    if (name && !(name in out)) out[name] = step;
  }
  return out;
}
