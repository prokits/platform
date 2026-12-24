import type { Metadata } from "next";
import { ReplayLab } from "@/components/codelab/replay-lab";
import { SiteShell } from "@/components/site/shell";

export const metadata: Metadata = {
  title: "Replay",
  description: "A run of a learner's program or network, played back in the browser from the link that carries it.",
};

/** What a "Copy a link to this run" address opens: the run is in the link's fragment, and is simulated again here. */
export default function ReplayPage() {
  return (
    <SiteShell>
      <main className="mx-auto w-full max-w-[1120px] px-5 py-10 sm:py-14">
        <h1 className="display text-3xl">Replay of a run</h1>
        <p className="mt-2 mb-8 max-w-[68ch] text-ink-2">
          This run is made again in your browser to show what happened. Nothing was uploaded: the link itself carries what drove the rover and the room it ran in.
        </p>
        <ReplayLab />
      </main>
    </SiteShell>
  );
}
