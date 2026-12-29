/*
 * How nginx chooses a `location`, for the six in which-location.tsx. Fourteen paths, those of the picture among them, were
 * asked of the nginx on gull with this very file, with and without `^~`, and it chose the same.
 */
export type Location = {
  id: string;
  kind: "exact" | "prefix" | "expression";
  /** What a path is compared with. */
  fits: string | RegExp;
  /** What stands after the word `location`. */
  name: string;
  /** What stands between its braces. */
  does: string;
};

export const locations: Location[] = [
  { id: "health", kind: "exact", fits: "/health", name: "= /health", does: "proxy_pass http://127.0.0.1:8080/health;" },
  { id: "files", kind: "prefix", fits: "/", name: "/", does: "" },
  { id: "api", kind: "prefix", fits: "/api/", name: "/api/", does: "proxy_pass http://127.0.0.1:8080/;" },
  { id: "day", kind: "prefix", fits: "/api/day/", name: "/api/day/", does: "proxy_pass http://127.0.0.1:8080/day/;\nexpires 1h;" },
  { id: "hidden", kind: "expression", fits: /\/\./, name: "~ /\\.", does: "return 404;" },
  { id: "assets", kind: "expression", fits: /\.(css|js)$/, name: "~ \\.(css|js)$", does: "expires 7d;" },
];

const fits = ({ kind, fits }: Location, path: string) =>
  kind === "exact" ? path === fits : kind === "prefix" ? path.startsWith(fits as string) : (fits as RegExp).test(path);

export type Choice = {
  winner: Location;
  /** What nginx finds out about each: in the order of the file. */
  notes: Record<string, string>;
  why: string;
};

/** `firm` is the location with `^~` in front, if there is one. */
export function choose(path: string, firm?: string): Choice {
  const exact = locations.find((l) => l.kind === "exact" && fits(l, path));
  const prefixes = locations.filter((l) => l.kind === "prefix" && fits(l, path));
  const longest = prefixes.reduce((a, b) => ((b.fits as string).length > (a.fits as string).length ? b : a));
  const looks = !exact && longest.id !== firm;
  const found = looks ? locations.find((l) => l.kind === "expression" && fits(l, path)) : undefined;
  const winner = exact ?? found ?? longest;

  const note = (l: Location) => {
    if (l === winner) return "Is used";
    if (l.kind === "exact") return "Is a different path";
    if (exact || (l.kind === "expression" && !looks)) return "Is not tried";
    if (!fits(l, path)) return "Does not match";
    if (l.kind === "expression") return "Matches, but comes later";
    return l === longest ? "Is remembered" : "Matches, but is shorter";
  };
  const why = exact
    ? "The block with `=` matches exactly this path, so nginx uses it immediately."
    : found
      ? `nginx remembers \`${longest.name}\`, because it is the longest beginning that matches. But then it finds a regular expression that matches too, and uses the first one of these.`
      : longest.id === firm
        ? `\`${longest.name}\` is the longest beginning that matches. Because of the \`^~\` in front of it, nginx does not try the regular expressions.`
        : `No regular expression matches, so nginx uses the longest beginning that matches: \`${longest.name}\`.`;
  return { winner, notes: Object.fromEntries(locations.map((l) => [l.id, note(l)])), why };
}

/** Why a location that somebody has picked is not the one. */
export function objection(picked: Location, path: string, { winner }: Choice): string {
  if (picked.kind === "exact") return "A block with `=` is only used if the complete path is `/health`.";
  if (!fits(picked, path)) return picked.kind === "prefix" ? `The path does not begin with \`${picked.fits}\`.` : "This regular expression does not match the path.";
  if (winner.kind === "exact") return "It matches. But there is also a block with `=` for exactly this path.";
  if (picked.kind === "expression") return winner.kind === "expression" ? "It matches. But another regular expression that comes before it in the file matches too." : "It matches. But nginx does not try the regular expressions here, because of the `^~` in front of the longest beginning.";
  return winner.kind === "prefix" ? "It matches. But there is a longer beginning that matches too." : "It matches. But nginx only uses it if no regular expression matches.";
}

/** Where a request ends: at a file or at the API. */
export function end(path: string, { id }: Location): string {
  if (id === "health") return "The API receives the path `/health`.";
  if (id === "api" || id === "day") return `The API receives the path \`${path.slice(4)}\`.`;
  if (id === "hidden") return "nginx always answers with 404.";
  const file = `/var/www/station${path}`;
  return ["/index.html", "/status.js", "/style.css"].includes(path) ? `nginx sends the file \`${file}\`.` : `nginx looks for the file \`${file}\`. This file does not exist, so the answer is 404.`;
}
