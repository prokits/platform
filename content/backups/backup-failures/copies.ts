/** The copies a reader can switch on, and what six accidents do to each of them. */
export type Copy = "raid" | "archives" | "mirror" | "away";
export type Rule = "adds" | "told";
export type Plan = ReadonlySet<Copy | Rule>;
export type State = "good" | "old" | "lost";

export const COPIES: { id: Copy; name: string }[] = [
  { id: "raid", name: "Second disk" },
  { id: "archives", name: "7 archives" },
  { id: "mirror", name: "Mirror" },
  { id: "away", name: "30 snapshots" },
];

export type Accident = {
  id: string;
  name: string;
  story: string;
  /** What becomes of each copy. */
  fate: (copy: Copy, plan: Plan) => [State, string];
};

export const ACCIDENTS: Accident[] = [
  {
    id: "today",
    name: "Deleted today",
    story: "Somebody deletes the readings in the morning and notices at noon.",
    fate: (copy) => copy === "raid"
      ? ["lost", "It deletes whatever the first disk deletes, at the same moment."]
      : ["good", "Last night's copy has them."],
  },
  {
    id: "weeks",
    name: "Deleted weeks ago",
    story: "A file went three weeks ago. Somebody misses it today.",
    fate: (copy) => ({
      raid: ["lost", "Deleted at the same moment."],
      archives: ["lost", "All seven were made after the file had gone."],
      mirror: ["lost", "Made equal to gull the night after, so gone there as well."],
      away: ["good", "The snapshot from 22 days ago has it."],
    } as const)[copy] as [State, string],
  },
  {
    id: "disk",
    name: "The disk dies",
    story: "gull's first disk stops, from one second to the next.",
    fate: (copy) => ({
      raid: ["good", "gull runs on from this one. Nothing is lost, nobody waits."],
      archives: ["lost", "They were on the disk that died."],
      mirror: ["good", "Everything up to last night, a cable's length away."],
      away: ["good", "Everything up to last night. It takes as long as the line needs."],
    } as const)[copy] as [State, string],
  },
  {
    id: "fire",
    name: "The station burns",
    story: "A fire in the night. Nobody is hurt, and nothing in the building works again.",
    fate: (copy) => copy === "away" ? ["good", "The other building stands."] : ["lost", "In the same building."],
  },
  {
    id: "root",
    name: "A stranger is root",
    story: "Somebody gets root on gull, wants money, and deletes what might save you first.",
    fate: (copy, plan) => ({
      raid: ["lost", "It is a part of gull."],
      archives: ["lost", "Root on gull may delete them."],
      mirror: ["lost", "gull has the key to desk, so the stranger has it."],
      away: plan.has("adds")
        ? ["good", "gull's key can add snapshots there. It cannot delete any."]
        : ["lost", "gull has the key to that place too, and may delete there."],
    } as const)[copy] as [State, string],
  },
  {
    id: "silence",
    name: "Ten silent nights",
    story: "The nightly job has failed ten times. Then somebody deletes the readings.",
    fate: (copy, plan) => {
      if (copy === "raid") return ["lost", "Deleted at the same moment."];
      return plan.has("told")
        ? ["good", "Somebody heard of it after the first night and repaired the job."]
        : ["old", "The newest copy is eleven days old. Nobody knew."];
    },
  },
];

export function fates(accident: Accident, plan: Plan) {
  return COPIES.filter(({ id }) => plan.has(id)).map((copy) => {
    const [state, why] = accident.fate(copy.id, plan);
    return { ...copy, state, why };
  });
}

/** The best that any copy has to give. */
export function outcome(accident: Accident, plan: Plan): State {
  const states = fates(accident, plan).map(({ state }) => state);
  return states.includes("good") ? "good" : states.includes("old") ? "old" : "lost";
}
