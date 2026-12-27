import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Demo } from "./demo";

/** gull and desk in one page: a check with a part on each and a probe, and going to lessons with one machine and back. */
export default function Page() {
  return <Demo lib={readFileSync(join(process.cwd(), "lab/agent/lib.sh"), "utf8")} />;
}
