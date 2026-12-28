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
    story: "Somebody deletes the readings in the morning and notices it at noon.",
    fate: (copy) => copy === "raid"
      ? ["lost", "The file was deleted on both disks at the same moment."]
      : ["good", "The copy from last night still contains the readings."],
  },
  {
    id: "weeks",
    name: "Deleted weeks ago",
    story: "A file was deleted three weeks ago, but somebody notices it only today.",
    fate: (copy) => ({
      raid: ["lost", "The file was deleted on both disks at the same moment."],
      archives: ["lost", "All seven were made after the file was deleted."],
      mirror: ["lost", "In the night after the mistake, the file was deleted there too."],
      away: ["good", "The snapshot from 22 days ago still contains the file."],
    } as const)[copy] as [State, string],
  },
  {
    id: "disk",
    name: "The disk breaks",
    story: "The first disk of gull suddenly stops working.",
    fate: (copy) => ({
      raid: ["good", "gull continues to work with this disk. Nothing is lost, and nobody has to wait."],
      archives: ["lost", "They were stored on the disk that is broken."],
      mirror: ["good", "It contains everything until last night, and copying it back is quick."],
      away: ["good", "They contain everything until last night. Copying it back takes longer, because it comes over the internet."],
    } as const)[copy] as [State, string],
  },
  {
    id: "fire",
    name: "Fire at the station",
    story: "There is a fire at night. Nobody is hurt, but everything in the building is destroyed.",
    fate: (copy) => copy === "away" ? ["good", "They are in the other building, which is not damaged."] : ["lost", "It was in the same building."],
  },
  {
    id: "root",
    name: "An attack",
    story: "An attacker becomes root on gull and wants money. Before that, the attacker deletes all backups that can be reached.",
    fate: (copy, plan) => ({
      raid: ["lost", "It is a part of gull, so the attacker can delete everything on it."],
      archives: ["lost", "They are on gull, and root may delete them."],
      mirror: ["lost", "gull can log in to desk, so the attacker can do this too."],
      away: plan.has("adds")
        ? ["good", "The attacker finds the key on gull. But this key can only add snapshots, and it cannot delete any."]
        : ["lost", "The attacker finds the key on gull. This key may also delete snapshots."],
    } as const)[copy] as [State, string],
  },
  {
    id: "silence",
    name: "The backup fails",
    story: "The backup has not worked for ten nights. Then somebody deletes the readings.",
    fate: (copy, plan) => {
      if (copy === "raid") return ["lost", "The file was deleted on both disks at the same moment."];
      return plan.has("told")
        ? ["good", "Somebody got a message after the first night and repaired the backup."]
        : ["old", "The newest copy is eleven days old, and nobody knew it."];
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
