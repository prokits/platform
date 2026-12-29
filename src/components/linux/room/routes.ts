/** Routing the way the kernel does it: the longest prefix that fits decides. */
import type { Host } from "@/lib/machine/states";

/** Addresses, an empty line, then the main table. */
export const routeQuery = "ip -json -4 addr; echo; ip -json -4 route";

export type Route = {
  id: string;
  /** The network, as a number, and how many of its bits count. */
  network: number;
  length: number;
  via?: string;
  dev?: string;
  metric: number;
  /** An address of this machine, a network it is on, one behind a router, or a rule that says no. */
  kind: "own" | "link" | "router" | "refused";
};

export const number = (address: string): number | undefined => {
  const parts = address.trim().split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) return undefined;
  return parts.reduce((n, p) => n * 256 + Number(p), 0);
};
export const dotted = (n: number): string => [24, 16, 8, 0].map((shift) => Math.floor(n / 2 ** shift) % 256).join(".");
export const bits = (n: number): string => n.toString(2).padStart(32, "0");
/** How many bits agree before the first that does not. */
export const agree = (a: number, b: number): number => Math.clz32((a ^ b) >>> 0);
export const fits = (route: Route, to: number): boolean => agree(route.network, to) >= route.length;
export const prefix = (r: Route): string => (r.length === 0 ? "default" : r.kind === "own" && r.length === 32 ? dotted(r.network) : `${dotted(r.network)}/${r.length}`);

type Address = { ifname: string; flags: string[]; addr_info: { family?: string; local: string; prefixlen: number }[] };
type Raw = { type?: string; dst: string; gateway?: string; dev?: string; metric?: number; flags?: string[] };

export function readRoutes(text: string): Route[] {
  const [addresses, table] = text.split("\n\n").map((part) => JSON.parse(part || "[]")) as [Address[], Raw[]];
  const own = addresses.filter((a) => a.flags.includes("UP")).flatMap(({ ifname, addr_info }) =>
    addr_info.flatMap(({ local, prefixlen }): Route[] => {
      const network = number(local);
      if (network === undefined) return [];
      // The whole of 127.0.0.0/8 is this machine, of any other network only the one address.
      const length = ifname === "lo" ? prefixlen : 32;
      return [{ id: `own ${local}`, network: length === 8 ? network - (network % 2 ** 24) : network, length, dev: ifname, metric: 0, kind: "own" }];
    }),
  );
  const routes = table.flatMap((r, i): Route[] => {
    const [address, length = "32"] = r.dst === "default" ? ["0.0.0.0", "0"] : r.dst.split("/");
    const network = number(address);
    if (network === undefined || r.flags?.some((f) => f === "dead" || f === "linkdown")) return [];
    const kind = r.type && r.type !== "unicast" ? "refused" : r.gateway ? "router" : "link";
    return [{ id: `${i} ${r.dst} ${r.gateway ?? ""}`, network, length: Number(length), via: r.gateway, dev: r.dev, metric: r.metric ?? 0, kind }];
  });
  return [...own, ...routes].sort((a, b) => b.length - a.length || a.metric - b.metric);
}

export const choose = (routes: Route[], to: number): Route | undefined => routes.find((r) => fits(r, to));

/** The two computers as they are. */
export const recordedRoutes = (host: Host): string => (host === "desk" ? GULL.replaceAll("10.20.0.2", "10.20.0.3") : GULL);
const GULL = `[{"ifname":"lo","flags":["LOOPBACK","UP"],"addr_info":[{"local":"127.0.0.1","prefixlen":8}]},{"ifname":"eth0","flags":["UP"],"addr_info":[{"local":"10.20.0.2","prefixlen":24}]}]

[{"dst":"default","gateway":"10.20.0.1","dev":"eth0","flags":["onlink"]},{"dst":"10.20.0.0/24","dev":"eth0","protocol":"kernel","scope":"link","prefsrc":"10.20.0.2","flags":[]}]`;
