/*
 * Seven nights, and what each of the two reports makes of them. On gull, OnFailure= starts a report when the backup has failed. On
 * desk, a check looks every morning for a new snapshot. A step is "done", "failed", or "skipped" when it does not happen at all.
 */
export type State = "done" | "failed" | "skipped";
export type Step = { time: string; text: string; state: State };
export type Night = {
  id: string;
  name: string;
  /** The steps on gull, then the ones on desk. Without any, the computer is switched off. */
  gull: Step[];
  desk: Step[];
  /** What the computer prints at the next login. Without it, it prints nothing. */
  told: { gull?: string; desk?: string };
  why: string;
};

const timer = (state: State): Step => ({ time: "03:30", text: "The timer starts the backup", state });
const backup = (state: State, time = "03:31", text = "A new snapshot is sent to desk"): Step => ({ time, text, state });
const report = (state: State, time = "03:31"): Step => ({ time, text: "The report writes a message", state });
const looks: Step = { time: "06:00", text: "The timer starts the check", state: "done" };
const finds = (state: State): Step => ({ time: "06:00", text: "The check finds a new snapshot", state });

const FAILED = "station-backup.service failed on gull.";
const MISSING = "check-backup.service failed on desk.";

export const NIGHTS: Night[] = [
  {
    id: "good",
    name: "A good night",
    gull: [timer("done"), backup("done"), report("skipped")],
    desk: [looks, finds("done")],
    told: {},
    why: "The backup has worked, so nobody has anything to report. Remember what a good night looks like: both computers are silent.",
  },
  {
    id: "refused",
    name: "The backup fails",
    gull: [timer("done"), backup("failed"), report("done")],
    desk: [looks, finds("failed")],
    told: { gull: FAILED, desk: MISSING },
    why: "The service fails, so systemd starts the report on gull. desk also notices the problem, because no new snapshot has arrived.",
  },
  {
    id: "hangs",
    name: "The backup hangs",
    gull: [timer("done"), backup("failed", "04:00", "systemd ends the backup"), report("done", "04:00")],
    desk: [looks, finds("failed")],
    told: { gull: FAILED, desk: MISSING },
    why: "Because of the time limit, a backup that hangs becomes a backup that fails. So both computers tell you about it. Without the limit, gull would be silent.",
  },
  {
    id: "timer",
    name: "The timer is off",
    gull: [timer("skipped"), backup("skipped"), report("skipped")],
    desk: [looks, finds("failed")],
    told: { desk: MISSING },
    why: "The service was never started, so it could not fail. gull is as silent as after a good night. Only desk tells you that the backup is missing.",
  },
  {
    id: "off",
    name: "gull is off",
    gull: [],
    desk: [looks, finds("failed")],
    told: { desk: MISSING },
    why: "A computer that is switched off cannot report anything. desk does not know the reason, but it sees that the snapshot is missing.",
  },
  {
    // At GitLab the report was an email, and the emails did not arrive (F-A21).
    id: "script",
    name: "The report is broken",
    gull: [timer("done"), backup("failed"), report("failed")],
    desk: [looks, finds("failed")],
    told: { desk: MISSING },
    why: "The backup fails, and the script for the message fails too. This is what happened at GitLab, where the emails did not arrive. desk does not need this script from gull, so it still tells you.",
  },
  {
    id: "desk",
    name: "desk is off",
    gull: [timer("done"), backup("failed"), report("done")],
    desk: [],
    told: { gull: FAILED },
    why: "gull cannot reach desk, so the backup fails, and gull tells you. This time, desk is the one that cannot report anything. This is why you need both.",
  },
];
