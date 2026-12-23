import type { Metadata } from "next";
import { WidgetFixture } from "./widget";

export const metadata: Metadata = { title: "Code lab widget fixtures (dev)" };

/** One OrderAndRun, BatchRunner or DrawPrediction described by the query string. Used by scripts/test-codelab.mjs. */
export default function WidgetFixturePage() {
  return <WidgetFixture />;
}
