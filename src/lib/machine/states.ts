/**
 * The saved machines of the course, and which chapters use which.
 *
 * `core-start` is the server as a learner first meets it, on 29 December 2026. `admin-start` is the same server a week
 * later, on 5 January 2027, with three weeks of its own history (lab/admin/history.mjs) and a second, empty disk.
 */
export type MachineName = "core-start" | "admin-start";

const LATER = new Set(["systemd", "packages", "storage", "networking", "ssh", "web-and-tls", "security", "backups", "config-management"]);

/** The machine for a lesson, from its id: "systemd/the-journal". */
export const machineFor = (id: string | null | undefined): MachineName => (id && LATER.has(id.split("/")[0]) ? "admin-start" : "core-start");
