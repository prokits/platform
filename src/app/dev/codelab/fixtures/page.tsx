import type { Metadata } from "next";
import { Fixture } from "./fixture";

export const metadata: Metadata = { title: "Code lab fixtures (dev)" };

/** A single code lab chosen by the query string. Used by scripts/test-codelab.mjs and for screenshots of states. */
export default function CodeLabFixturePage() {
  return <Fixture />;
}
