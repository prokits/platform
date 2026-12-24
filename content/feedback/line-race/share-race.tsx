"use client";

import { Check, ExternalLink, Link2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useLabRun } from "@/components/codelab";
import { Button, buttonClass } from "@/components/ui/button";
import { replayLink } from "@/lib/python";

/**
 * The "Share your race" step: a link that plays one track of the race lab's last race again, for someone else to open.
 *
 *   <ShareRace lab="line-race-race" />
 *
 * The code lab has a link button of its own in its playback bar, but leaves it out where the lab is narrower than
 * 448 px, which is every phone. This is the same link (the program, the three track seeds and the track that was
 * showing), on a button that is there at any width. `/replay` plays the track that was showing and no other, so the
 * line beside the button names it. Only a race gets a link: a practice run is not what the step asks for.
 */
export function ShareRace({ lab }: { lab: string }) {
  const run = useLabRun(lab);
  const raced = run?.result.run === "project";
  const spec = raced ? run.replays?.[run.shown] : undefined;
  const [made, setMade] = useState<{ link: string; code: string; shown: number } | null>(null);
  const [said, setSaid] = useState<"copied" | "shown" | "long" | null>(null);
  // A link belongs to the race and the track it was made from: a newer run, or another chip, hides it.
  const link = made && spec && made.code === run?.code && made.shown === run?.shown ? made.link : null;
  const track = `Track ${(run?.shown ?? 0) + 1}`;

  useEffect(() => {
    if (said !== "copied") return;
    const timer = setTimeout(() => setSaid(null), 2400);
    return () => clearTimeout(timer);
  }, [said]);

  const copy = async () => {
    if (!spec || !run) return;
    const address = await replayLink(window.location.href, spec).catch(() => null);
    if (!address) return setSaid("long");
    setMade({ link: address, code: run.code, shown: run.shown });
    try {
      await navigator.clipboard.writeText(address);
      setSaid("copied");
    } catch {
      setSaid("shown");
    }
  };

  const line = !run
    ? "Press Race in the lab above first. The link plays one track of your last race."
    : !spec
      ? "The lab's last run was practice. Press Race, and the link will play one track of that race."
      : said === "copied" && link
        ? `Link to ${track} copied. Paste it into a message.`
        : said === "shown"
          ? "This browser would not copy. Open the link and copy its address instead."
          : said === "long"
            ? "This program is too long to fit in a link."
            : `The link plays ${track}, the one in the lab's picture. It holds your program and the track. Nothing is uploaded.`;

  return (
    <div className="not-prose flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-xl border-2 border-line bg-surface px-4 py-4 sm:px-5" data-share-race={link ? "made" : ""}>
      <Button variant="primary" size="sm" disabled={!spec} onClick={() => void copy()} data-enter-passthrough data-share-copy>
        {said === "copied" && link ? <Check className="size-4" strokeWidth={3} /> : <Link2 className="size-4" strokeWidth={2.5} />}
        {said === "copied" && link ? "Copied" : "Copy a link to this track"}
      </Button>
      {link && (
        <a href={link} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")} data-share-open>
          <ExternalLink className="size-4" strokeWidth={2.5} />
          Open it
        </a>
      )}
      <span className="min-w-[12rem] flex-1 text-[0.8125rem] font-medium leading-snug text-ink-3" role="status">
        {line}
      </span>
    </div>
  );
}
