"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { DriveReplay } from "@/components/robot/teach-recorder/drive-replay";
import { Button } from "@/components/ui/button";
import { readDriveLink } from "@/lib/learn/drive-link";
import { type ReplaySpec, SIM_VERSION, readReplayLink, unpackReplay } from "@/lib/python";
import { SPEEDS } from "./controller";
import { FromSpec } from "./flight-recorder";
import { SetupProblem } from "./recorder-deck";
import { CodeLines } from "./static-code";

function onHash(listener: () => void): () => void {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

function Damaged() {
  return (
    <SetupProblem what="This replay link is damaged">
      Part of the link is missing, so the run cannot be made again. Links cut short by a message or an email are the usual cause: copy the whole link and open it again.
    </SetupProblem>
  );
}

/**
 * What a replay link opens: the program, read-only, and the run it gives, simulated again in this browser.
 * The link carries everything (after the #, which is never sent to a server), so there is nothing to load.
 */
export function ReplayLab() {
  // The fragment is only known in the browser, so nothing is decided until then.
  const hash = useSyncExternalStore(
    onHash,
    () => window.location.hash,
    () => null,
  );
  const packed = hash === null ? null : readReplayLink(hash);
  const [read, setRead] = useState<{ packed: string; spec: ReplaySpec | null } | null>(null);
  /** The reader has agreed to play a run from another simulator version on this one. */
  const [agreed, setAgreed] = useState<string | null>(null);

  useEffect(() => {
    if (!packed) return;
    let live = true;
    void unpackReplay(packed).then((spec) => {
      if (live) setRead({ packed, spec });
    });
    return () => {
      live = false;
    };
  }, [packed]);

  if (hash === null) return null;
  const drive = readDriveLink(hash);
  if (drive) return <DriveReplay packed={drive} damaged={<Damaged />} />;
  if (!packed) {
    return (
      <SetupProblem what="There is no run in this address">
        A replay link ends in #run= or #drive= and a long run of letters. Copy the whole link from the lab it was made in and open it again.
      </SetupProblem>
    );
  }
  if (read?.packed !== packed) return <div className="aspect-[16/9] rounded-xl border-2 border-line bg-surface" aria-hidden />;
  const spec = read.spec;
  if (!spec) return <Damaged />;

  const other = spec.sim !== SIM_VERSION;
  const held = other && agreed !== packed;

  return (
    <div className="flex flex-col gap-5" data-replay-lab data-replay-sim={spec.sim} data-replay-held={held ? "true" : "false"}>
      {other && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg bg-orange-soft px-5 py-4" data-replay-version>
          <p className="min-w-[16rem] flex-1 text-[0.9375rem] font-medium leading-snug text-ink">
            <span className="font-bold">This run was recorded on {spec.sim < SIM_VERSION ? "an older" : "a newer"} version of the simulator.</span> The same program may drive a little differently on this one, so what you
            see here can differ from what its author saw.
          </p>
          {held && (
            <Button variant="primary" size="sm" onClick={() => setAgreed(packed)} data-replay-run-current>
              Run it on this version
            </Button>
          )}
        </div>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
          <div className="flex h-10 items-center gap-2 border-b border-line px-3">
            <span className="font-mono text-xs font-medium text-ink-2">main.py</span>
            <span className="whitespace-nowrap rounded-xs bg-sunken px-1.5 py-0.5 text-2xs font-bold text-ink-3">Read only</span>
          </div>
          <CodeLines code={spec.code} label="The program that made this run" className="max-h-[28rem] overflow-y-auto" />
        </div>
        {held ? (
          <div className="rounded-xl border-2 border-line bg-surface px-5 py-4 text-[0.9375rem] font-medium leading-snug text-ink-2">The run is not shown until you choose to play it on this version.</div>
        ) : (
          <FromSpec spec={spec} mode="full" speeds={SPEEDS} caption={spec.t !== undefined ? `Opened at ${spec.t.toFixed(2)} s, the moment its author picked.` : undefined} />
        )}
      </div>
    </div>
  );
}
