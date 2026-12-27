/**
 * The saved machines of the course, and which chapters use which.
 *
 * `core-start` is the server as a learner first meets it, on 29 December 2026. `admin-start` is the same server a week
 * later, on 5 January 2027, with three weeks of its own history (lab/admin/history.mjs) and a second, empty disk.
 * `net-start` is the afternoon of that day, with everything done that chapters 8 to 10 have the learner do (lab/net).
 * `desk-start` is another computer, the administrator's workstation, on the same morning. It is switched on beside gull
 * by the lessons whose lab files have a part for it (parts.ts).
 */
export type MachineName = "core-start" | "admin-start" | "net-start" | "desk-start";
export type Host = "gull" | "desk";

export const hostOf = (name: MachineName): Host => (name === "desk-start" ? "desk" : "gull");

/** What the computers have in common is in engine.ts. A saved state only fits a machine with as much memory. */
export const memoryOf = (name: MachineName): number => (name === "desk-start" ? 192 : 256) * 1024 * 1024;

const CHAPTERS: Partial<Record<MachineName, string[]>> = {
  "admin-start": ["systemd", "packages", "storage"],
  "net-start": ["networking", "ssh", "web-and-tls", "security", "backups", "config-management"],
};
const machines = new Map(Object.entries(CHAPTERS).flatMap(([name, chapters]) => chapters.map((chapter) => [chapter, name as MachineName])));

/** The machine for a lesson, from its id: "systemd/the-journal". */
export const machineFor = (id: string | null | undefined): MachineName => machines.get(id?.split("/")[0] ?? "") ?? "core-start";

/** The lessons in which a restart stops at the boot menu, as it does on a real server. */
export const stopsAtMenu = (id: string | null | undefined): boolean => id?.split("/")[0] === "boot-and-kernel";
