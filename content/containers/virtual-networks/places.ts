export type Place = "box" | "switch" | "gull" | "router" | "outside";
export type State = "ok" | "silent" | "closed" | "none";

/** The places on the way from the box to another computer, in the order in which a packet comes to them. */
export const PLACES: { id: Place; name: string; what: string; address?: string }[] = [
  { id: "box", name: "The box", what: "The network namespace" },
  { id: "switch", name: "The switch", what: "br0", address: "172.20.0.1" },
  { id: "gull", name: "gull", what: "eth0", address: "10.20.0.2" },
  { id: "router", name: "The router", what: "The way out of the network", address: "10.20.0.1" },
  { id: "outside", name: "outside.test", what: "Another computer", address: "192.0.2.10" },
];

/** What the script on gull printed: a line such as "router silent" for each place. */
export function readWay(text: string) {
  const states = new Map(text.trim().split("\n").map((line) => line.split(" ") as [Place, State]));
  return PLACES.map((place) => ({ ...place, state: states.get(place.id) ?? "none" }));
}

/** After the first cable: the switch answers, and there is no route to anything else. */
export const RECORDED = "box ok\nswitch ok\ngull closed\nrouter closed\noutside closed";
