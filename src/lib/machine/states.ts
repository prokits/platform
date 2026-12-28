/**
 * The saved machines of the course, and which chapters use which.
 *
 * `core-start` is the server as a learner first meets it, on 29 December 2026. `admin-start` is the same server a week
 * later, on 5 January 2027, with three weeks of its own history (lab/admin/history.mjs) and a second, empty disk.
 * `net-start` is the afternoon of that day, with everything done that chapters 8 to 10 have the learner do (lab/net).
 * `blank-start` is for one project: the morning after, gull has been installed anew and is empty (lab/blank).
 * `internals-start` is for the last level: 12 January 2027, six days after gull was built again (lab/internals).
 * `desk-start` is another computer, the administrator's workstation, on the same morning. It is switched on beside gull
 * by the lessons whose lab files have a part for it (parts.ts).
 */
export type MachineName = "core-start" | "admin-start" | "net-start" | "blank-start" | "internals-start" | "desk-start";
export type Host = "gull" | "desk";

export const hostOf = (name: MachineName): Host => (name === "desk-start" ? "desk" : "gull");

/** What the computers have in common is in engine.ts. A saved state only fits a machine with as much memory. */
export const memoryOf = (name: MachineName): number => (name === "desk-start" ? 192 : 256) * 1024 * 1024;

const CHAPTERS: Partial<Record<MachineName, string[]>> = {
  "admin-start": ["systemd", "packages", "storage"],
  "net-start": ["networking", "ssh", "web-and-tls", "security", "backups", "config-management"],
  "internals-start": ["syscalls", "memory", "boot-and-kernel", "access-control", "containers", "performance", "incidents"],
};
const machines = new Map(Object.entries(CHAPTERS).flatMap(([name, chapters]) => chapters.map((chapter) => [chapter, name as MachineName])));

/** Lessons that have a machine of their own. */
const LESSONS = new Map<string, MachineName>([["config-management/rebuild", "blank-start"]]);

/** The machine for a lesson, from its id: "systemd/the-journal". */
export const machineFor = (id: string | null | undefined): MachineName => LESSONS.get(id ?? "") ?? machines.get(id?.split("/")[0] ?? "") ?? "core-start";

/** Which of the kept home directories (keep.ts) a machine has. The new gull starts without the learner's old files, and they are kept for the others. */
export const homeOf = (name: MachineName): "home" | "blank" => (name === "blank-start" ? "blank" : "home");

/** The lessons in which a restart stops at the boot menu, as it does on a real server. */
export const stopsAtMenu = (id: string | null | undefined): boolean => id?.split("/")[0] === "boot-and-kernel";
