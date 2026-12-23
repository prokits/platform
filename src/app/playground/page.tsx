import type { Metadata } from "next";
import { SiteShell } from "@/components/site/shell";
import { Playground } from "./playground";

export const metadata: Metadata = {
  title: "Playground",
  description: "Write Python and run it on a simulated rover, robot arm or motor, right in the browser. Pick a scene, start from an example, change anything.",
};

export default function PlaygroundPage() {
  return (
    <SiteShell>
      <Playground />
    </SiteShell>
  );
}
