// The way of a reading from the sensor to the display on desk, with five faults. The answers were recorded on gull and desk, and
// shortened with [...]. A fault stands before every point behind it, so everything from there on is wrong.
export const parts = [
  { name: "Collector", what: "It reads the sensor and writes the readings into a file." },
  { name: "API", what: "It reads the file and answers on port 8080." },
  { name: "nginx", what: "It passes the question on to the API." },
  { name: "Firewall and network", what: "They let the packets from desk through to gull." },
  { name: "Name", what: "desk finds the address of gull by its name." },
];
/** Between part i and part i + 1. */
export const points = [
  { on: "gull", command: "date +%T; tail -n 1 .../readings/2027-01-12.csv" },
  { on: "gull", command: "curl http://127.0.0.1:8080/latest" },
  { on: "gull", command: "curl https://gull.station.internal/api/latest" },
  { on: "desk", command: "curl -k https://10.20.0.2/api/latest" },
];

const file = "09:00:28\n2027-01-12T09:00:20Z,12.1,16.2,191,[...],ok";
const answer = '{"time":"2027-01-12T09:00:20Z","wind_kn":12.1,[...]}';
const good = [file, answer, answer, answer];
const old = '{"time":"2027-01-12T09:00:30Z","wind_kn":12.0,[...]}\n# It is 09:01:18 now.';
const bad = "<html>\n<head><title>502 Bad Gateway</title></head>\n[...]";

/** `part` is where the fault is, and `answers` is what each point says. */
export const faults: { part: number; answers: string[]; reason: string }[] = [
  {
    part: 3,
    answers: [...good.slice(0, 3), "curl: (28) Connection timed out after 5002 milliseconds"],
    reason: "Somebody has removed port 443 from the rules of the firewall. On gull itself, everything still works.",
  },
  {
    part: 1,
    answers: [file, "curl: (7) Failed to connect to 127.0.0.1 port 8080\nafter 1 ms: Could not connect to server", bad, bad],
    reason: "The service station-api is not running.",
  },
  {
    part: 4,
    answers: good,
    reason: "The file /etc/hosts on desk contains a wrong address for gull. With the right address, the page works.",
  },
  {
    part: 0,
    answers: ["09:01:18\n2027-01-12T09:00:30Z,12.0,16.3,192,[...],ok", old, old, old],
    reason: "The service station-collect is not running. The answers look good, but the reading is 48 seconds old.",
  },
  {
    part: 2,
    answers: [file, answer, "curl: (7) Failed to connect to gull.station.internal\nport 443 after 10 ms: Could not connect to server", "curl: (7) Failed to connect to 10.20.0.2 port 443\nafter 1 ms: Could not connect to server"],
    reason: "nginx is not running.",
  },
];

/** A point is good when the fault is behind it. */
export const works = (fault: number, point: number) => faults[fault].part > point;

/** The first and the last part that can still have the fault. */
export function suspects(fault: number, measured: number[]) {
  const good = measured.filter((point) => works(fault, point));
  const wrong = measured.filter((point) => !works(fault, point));
  return [Math.max(-1, ...good) + 1, Math.min(parts.length - 1, ...wrong)] as const;
}
/** How many measurements it takes from the first point to the last. */
export const inOrder = (fault: number) => Math.min(faults[fault].part + 1, points.length);
