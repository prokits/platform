/*
 * The four places in which a variable of a role usually gets its value, from the weakest to the strongest. If several of them
 * say something about the same variable, the strongest one wins.
 */
export type Server = "gull" | "lighthouse";
export type Place = { id: "defaults" | "group" | "host" | "extra"; where: string; about: string; line: string; value: number; only?: Server };

export const places: Place[] = [
  { id: "defaults", where: "roles/station/defaults/main.yml", about: "The usual value, for everybody who uses this role", line: "interval_s: 10", value: 10 },
  { id: "group", where: "group_vars/servers.yml", about: "For all servers in the group servers", line: "interval_s: 5", value: 5 },
  { id: "host", where: "host_vars/lighthouse.yml", about: "Only for the server lighthouse", line: "interval_s: 60", value: 60, only: "lighthouse" },
  { id: "extra", where: "ansible-playbook -e interval_s=1", about: "Only for this one run", line: "interval_s=1", value: 1 },
];

/** The place whose value the server gets. */
export function winner(server: Server, on: ReadonlySet<Place["id"]>): Place | undefined {
  return places.filter((place) => on.has(place.id) && (!place.only || place.only === server)).at(-1);
}

export function tell(server: Server, on: ReadonlySet<Place["id"]>): string {
  const won = winner(server, on);
  if (!won) return "No place gives a value to `interval_s`. Ansible stops at the template, and reports that the variable is undefined.";
  const beaten = places.filter((place) => on.has(place.id) && place.id !== won.id && (!place.only || place.only === server)).length;
  const other = server === "gull" && on.has("host") ? " The file `host_vars/lighthouse.yml` has no effect on gull." : "";
  if (!beaten) return `Only one place says something about this variable for ${server}, so its value is used.${other}`;
  return `${beaten + 1} places give a value for ${server}. The lowest one in this list wins, because it is the most specific.${other}`;
}
