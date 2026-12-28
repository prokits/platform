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
    if (l === winner) return "Answers";
    if (l.kind === "exact") return "Is not the whole path";
    if (exact || (l.kind === "expression" && !looks)) return "Not looked at";
    if (!fits(l, path)) return "Does not fit";
    if (l.kind === "expression") return "Fits, and stands later";
    return l === longest ? "Kept in mind" : "Fits, and is shorter";
  };
  const why = exact
    ? "`=` fits the whole path, and nginx looks no further."
    : found
      ? `nginx keeps \`${longest.name}\` in mind, the longest prefix that fits. But an expression fits as well, and the first of those in the file wins.`
      : longest.id === firm
        ? `\`${longest.name}\` is the longest prefix that fits. It has \`^~\` in front, so nginx does not look at the expressions.`
        : `No expression fits, so the longest prefix answers: \`${longest.name}\`.`;
  return { winner, notes: Object.fromEntries(locations.map((l) => [l.id, note(l)])), why };
}

/** Why a location that somebody has picked is not the one. */
export function objection(picked: Location, path: string, { winner }: Choice): string {
  if (picked.kind === "exact") return "`=` wants the whole path to be `/health`, and nothing after it.";
  if (!fits(picked, path)) return picked.kind === "prefix" ? `The path does not begin with \`${picked.fits}\`.` : "This expression finds nothing in the path.";
  if (winner.kind === "exact") return "It fits. But another one fits the path from beginning to end.";
  if (picked.kind === "expression") return winner.kind === "expression" ? "It fits. But another expression that fits stands before it in the file." : "It fits. But nginx never gets to it: look at what stands in front of the longest prefix.";
  return winner.kind === "prefix" ? "It fits. But a longer prefix fits as well." : "It fits. But a prefix answers only if no expression fits.";
}

/** Where a request ends: at a file or at the API. */
export function end(path: string, { id }: Location): string {
  if (id === "health") return "The API is asked for `/health`.";
  if (id === "api" || id === "day") return `The API is asked for \`${path.slice(4)}\`.`;
  if (id === "hidden") return "nginx says 404, whatever lies there.";
  const file = `/var/www/station${path}`;
  return ["/index.html", "/status.js", "/style.css"].includes(path) ? `The file is \`${file}\`.` : `nginx looks for the file \`${file}\`. There is none: 404.`;
}
