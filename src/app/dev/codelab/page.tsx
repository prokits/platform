import type { Metadata } from "next";
import { DevLabs } from "./labs";

export const metadata: Metadata = { title: "Code lab (dev)" };

/** One code lab of each kind, for looking at and for screenshots. */
export default function CodeLabDevPage() {
  return <DevLabs />;
}
