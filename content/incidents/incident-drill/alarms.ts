/** What the watchman of 23.3 has written into its log, and how things stand now. */

export type Question = "display" | "readings" | "disk" | "backup";
export type Line = { at: number; time: string; ok: boolean; question: Question; reason: string };
export type Alarms = { now: number; clock: string; lines: Line[]; state: Partial<Record<Question, Line>> };

/** The time on gull, the moment it was started, and the log. */
export const alarmsQuery = `date '+%s %T'
cut -d. -f1 /proc/uptime
tail -n 200 /var/lib/watchman/log 2> /dev/null
exit 0`;

export function readAlarms(text: string): Alarms | null {
  const [head = "", up = "", ...rest] = text.split("\n");
  const [seconds, clock] = head.split(" ");
  const now = Number(seconds);
  if (!clock || !Number.isFinite(now)) return null;
  const lines = rest.flatMap((line): Line[] => {
    const [, day, time, state, question, reason] = /^(\S+) (\S+) (OK|ALERT) (display|readings|disk|backup) (.*)$/.exec(line) ?? [];
    return day ? [{ at: Date.parse(`${day}T${time}Z`) / 1000, time, ok: state === "OK", question: question as Question, reason }] : [];
  });
  // After a restart, only the answers since then count.
  const boot = now - Number(up);
  const state: Alarms["state"] = {};
  for (const line of lines) if (line.at >= boot - 1) state[line.question] = line;
  return { now, clock, lines, state };
}

/** The lines without the good news of a start: each alarm, and its end. */
export function events({ lines }: Alarms): Line[] {
  const open = new Set<Question>();
  return lines.filter(({ ok, question }) => {
    if (!ok) {
      if (open.has(question)) return false;
      open.add(question);
      return true;
    }
    return open.delete(question);
  });
}

export function duration(seconds: number): string {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))} s`;
  return `${Math.floor(seconds / 60)} min`;
}
