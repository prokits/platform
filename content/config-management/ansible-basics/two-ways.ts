/*
 * A small model of gull: four facts, and two ways to bring them about. The script does its four steps, whatever it finds. The
 * description says what should be true, and only what is not true yet is changed. The messages are those of Debian 13.
 */
export type Gull = { account: boolean; team: "none" | "0755" | "3775"; units: string[]; running: boolean };
export type Way = "script" | "description";
/** What a run did with one of the four facts. */
export type Did = { said: string; tone: "changed" | "same" | "error" };

export const starts: { name: string; gull: Gull; about: string }[] = [
  { name: "Empty", gull: { account: false, team: "none", units: [], running: false }, about: "Debian has just been installed. Nothing of the station is there yet." },
  { name: "Half finished", gull: { account: true, team: "3775", units: [], running: false }, about: "The script was interrupted after its second line." },
  { name: "Changed by hand", gull: { account: true, team: "0755", units: ["units = imperial"], running: true }, about: "Everything was set up once. Since then, somebody has changed two things by hand." },
];

export const lines: { fact: string; script: string; state: string }[] = [
  { fact: "Account station", script: "useradd --system station", state: "The account station exists" },
  { fact: "Directory /srv/team", script: "mkdir -m 3775 /srv/team", state: "/srv/team is a directory with the mode 3775" },
  { fact: "Unit in station.conf", script: 'echo "units = metric" >> station.conf', state: "The only unit in station.conf is metric" },
  { fact: "Service station-api", script: "systemctl start station-api", state: "station-api is running" },
];

export const shown = (gull: Gull): { value: string; right: boolean }[] => [
  { value: gull.account ? "exists" : "missing", right: gull.account },
  { value: gull.team === "none" ? "missing" : `mode ${gull.team}`, right: gull.team === "3775" },
  { value: gull.units.length ? gull.units.join(", ") : "missing", right: gull.units.length === 1 && gull.units[0] === "units = metric" },
  { value: gull.running ? "running" : "stopped", right: gull.running },
];

const changed = (said: string): Did => ({ said, tone: "changed" });
const same: Did = { said: "ok, nothing to do", tone: "same" };

export function run(way: Way, gull: Gull): { gull: Gull; did: Did[] } {
  const right = shown(gull).map((fact) => fact.right);
  if (way === "description") {
    return {
      gull: { account: true, team: "3775", units: ["units = metric"], running: true },
      did: [
        right[0] ? same : changed("changed: account created"),
        right[1] ? same : changed(gull.team === "none" ? "changed: directory created" : "changed: mode corrected"),
        right[2] ? same : changed(gull.units.length ? "changed: line corrected" : "changed: line added"),
        right[3] ? same : changed("changed: service started"),
      ],
    };
  }
  return {
    gull: { account: true, team: gull.team === "none" ? "3775" : gull.team, units: [...gull.units, "units = metric"], running: true },
    did: [
      gull.account ? { said: "useradd: user 'station' already exists", tone: "error" } : changed("account created"),
      gull.team === "none" ? changed("directory created") : { said: "mkdir: cannot create directory ‘/srv/team’: File exists", tone: "error" },
      changed(gull.units.length ? "one more line added" : "line added"),
      gull.running ? { said: "already running, nothing happens", tone: "same" } : changed("service started"),
    ],
  };
}

/** What there is to see after a run, in a sentence or two. */
export function tell(way: Way, times: number, gull: Gull, did: Did[]): string {
  const wrong = shown(gull).filter((fact) => !fact.right).length;
  const errors = did.filter((one) => one.tone === "error").length;
  if (way === "description") {
    const moved = did.filter((one) => one.tone === "changed").length;
    if (moved === 0) return "Everything was already as described, so nothing was changed. You can repeat this run as often as you like.";
    return `${moved === 1 ? "One thing was" : `${moved} things were`} not as described, and only ${moved === 1 ? "this was" : "these were"} changed. Now all four are right.`;
  }
  if (wrong === 0) return errors ? `The result is right, but the script has printed ${errors} errors on the way. Run it once more.` : "From this start, the script works. Run it once more.";
  const twice = gull.units.length > 1 ? `The settings now contain ${gull.units.length} lines with a unit, because the script always adds one. ` : "";
  return `${twice}${gull.team === "0755" ? "The mode of the directory is still wrong, because `mkdir` only creates directories and does not correct them." : times > 1 ? "Each run makes this worse." : ""}`.trim();
}
