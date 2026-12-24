"use client";

import { Check, Link2, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { Slider } from "radix-ui";
import { useEffect, useState } from "react";
import { IconButton } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { type LabController, SPEEDS, type Speed, useLab, useLabFrame } from "./controller";
import type { Playback } from "./playback";
import type { TimeFlag } from "./recorder";

const FLAG_TONES: Record<TimeFlag["tone"], { fill: string; ring: string }> = {
  ink: { fill: "bg-ink", ring: "ring-ink" },
  red: { fill: "bg-red", ring: "ring-red" },
  green: { fill: "bg-green", ring: "ring-green" },
  accent: { fill: "bg-accent", ring: "ring-accent" },
};

/** Marks on the timeline where something happened: a goal reached, a collision, a pickup, a box that lands, what the arm did on its bench, and whatever the widget points at. */
function Marks({ lab, flags }: { lab: Playback; flags?: readonly TimeFlag[] }) {
  const recording = lab.recording;
  const duration = lab.duration;
  if (!recording || duration <= 0) return null;
  const marks = [
    ...recording.goals.map((event) => ({ t: event.t, tone: "bg-green" })),
    ...recording.hits.slice(0, 40).map((event) => ({ t: event.t, tone: "bg-red" })),
    ...recording.pickups.map((event) => ({ t: event.t, tone: "bg-ink" })),
    ...recording.appeared.map((event) => ({ t: event.t, tone: "bg-ink" })),
    // On the arm's bench: a part against something, a joint that gave way, an item in its bin or anywhere else.
    ...recording.landings.map((event) => ({ t: event.t, tone: event.right ? "bg-green" : "bg-red" })),
    ...recording.touches.slice(0, 40).map((event) => ({ t: event.t, tone: "bg-red" })),
    ...recording.gaveWay.map((event) => ({ t: event.t, tone: "bg-red" })),
  ];
  const at = (t: number) => `${Math.max(0, Math.min(1, t / duration)) * 100}%`;
  return (
    <>
      {(flags ?? []).map((flag, i) =>
        flag.to !== undefined ? (
          // A stretch of the run: a tinted length of the track.
          <span key={`s${i}`} aria-hidden className={cn("absolute inset-y-0 rounded-full opacity-45", FLAG_TONES[flag.tone].fill)} style={{ left: at(flag.t), width: `${Math.max(0, Math.min(1, (flag.to - flag.t) / duration)) * 100}%` }} data-time-window />
        ) : null,
      )}
      {marks.map((mark, i) => (
        <span key={i} aria-hidden className={cn("absolute top-1/2 h-2.5 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-1 ring-surface", mark.tone)} style={{ left: at(mark.t) }} />
      ))}
      {(flags ?? []).map((flag, i) =>
        flag.to !== undefined ? null : flag.ring ? (
          // The moment the widget is about: a ring round the track, so it reads as "here" and not as one more event.
          <span key={`f${i}`} aria-hidden className={cn("fade-enter absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-surface ring-[2.5px]", FLAG_TONES[flag.tone].ring)} style={{ left: at(flag.t) }} data-time-flag={flag.tone} />
        ) : (
          // A note: a tick, taller than an event's.
          <span key={`f${i}`} aria-hidden className={cn("absolute top-1/2 h-3.5 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-1 ring-surface", FLAG_TONES[flag.tone].fill)} style={{ left: at(flag.t) }} data-time-flag={flag.tone} />
        ),
      )}
    </>
  );
}

/** The timeline: a slider over the run, with what happened marked on it. */
export function Scrubber({ lab, flags }: { lab: Playback; flags?: readonly TimeFlag[] }) {
  useLabFrame(lab);
  const duration = lab.duration;
  const usable = Boolean(lab.recording?.layout) && duration > 0;
  // About 200 steps across the run, so the arrow keys move a useful amount.
  const step = Math.max(0.01, Math.round(duration / 2) / 100);
  return (
    <Slider.Root
      value={[usable ? lab.t : 0]}
      min={0}
      max={usable ? duration : 1}
      step={step}
      disabled={!usable}
      onValueChange={([value]) => lab.seek(value)}
      className="group relative flex h-5 w-full touch-none select-none items-center data-[disabled]:opacity-60"
    >
      <Slider.Track className="relative h-1.5 grow rounded-full bg-line">
        <Slider.Range className="absolute h-full rounded-full bg-accent" />
        <Marks lab={lab} flags={flags} />
      </Slider.Track>
      <Slider.Thumb
        aria-label="Playback position"
        aria-valuetext={`${lab.t.toFixed(1)} of ${duration.toFixed(1)} seconds`}
        className={cn(
          "block size-3.5 rounded-full bg-raised shadow-[0_0_0_2px_var(--accent)] transition-transform duration-150 ease-out",
          "hover:scale-110 active:scale-110 group-data-[disabled]:hidden",
        )}
      />
    </Slider.Root>
  );
}

/** Where playback is, out of how long the run is. `live` is a real robot's clock: it has no length yet. */
export function Clock({ lab, live = false }: { lab: Playback; live?: boolean }) {
  useLabFrame(lab);
  return (
    <span className="tabular whitespace-nowrap text-xs font-bold text-ink" data-lab-clock data-t={lab.t.toFixed(2)}>
      {lab.t.toFixed(2)}
      {!live && (
        <>
          <span className="mx-1 font-semibold text-ink-4">/</span>
          <span className="font-semibold text-ink-3">{lab.duration.toFixed(2)}</span>
        </>
      )}
      <span className="ml-1 font-semibold text-ink-3">s</span>
    </span>
  );
}

const SPEED_OPTIONS = SPEEDS.map((speed) => ({ value: String(speed), label: `${speed}×` }));

/** Copies a link that replays the run on screen. The tick says it worked; it goes back to the link after a moment. */
function CopyLink({ copy, disabled, narrow = false, className }: { copy: () => Promise<boolean>; disabled: boolean; /** The one at the end of the timeline. */ narrow?: boolean; className?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <IconButton label={copied ? "Link copied" : "Copy a link to this run"} size="sm" disabled={disabled} onClick={() => void copy().then((done) => setCopied(done))} className={className} {...{ [narrow ? "data-lab-replay-link-narrow" : "data-lab-replay-link"]: copied ? "copied" : "" }}>
      {copied ? <Check strokeWidth={2.5} className="text-green" /> : <Link2 strokeWidth={2.25} />}
    </IconButton>
  );
}

/**
 * The strip under the picture: a timeline to scrub, replay, playback speed and skip to the end.
 * With `onCopyLink`, a button that copies a link to the run on screen: beside the speeds, or at the end of the timeline
 * where the strip is too narrow for both.
 */
export function Transport({ lab, onCopyLink }: { lab: LabController; onCopyLink?: () => Promise<boolean> }) {
  const playing = useLab(lab, (l) => l.playing);
  const speed = useLab(lab, (l) => l.speed);
  const phase = useLab(lab, (l) => l.phase);
  const hasFrames = useLab(lab, (l) => Boolean(l.recording?.layout));
  const atEnd = useLab(lab, (l) => l.phase === "ended" && l.t >= l.duration - 1e-6);
  const robot = useLab(lab, (l) => l.target === "hardware");
  const usable = hasFrames && phase !== "starting";

  return (
    // Two rows, or one when the lab is wide enough to give the timeline room beside the buttons.
    <div className="flex flex-wrap items-center gap-x-2 border-t border-line bg-surface px-3 pb-1.5 pt-1.5 @5xl/lab:gap-x-3 @5xl/lab:py-1.5">
      {!robot && (
        <IconButton label={playing ? "Pause" : atEnd ? "Replay" : "Play"} size="sm" disabled={!usable} onClick={() => lab.togglePlay()} className="-ml-1.5">
          {playing ? <Pause strokeWidth={2.25} /> : atEnd ? <RotateCcw strokeWidth={2.25} /> : <Play strokeWidth={2.25} />}
        </IconButton>
      )}
      {!robot && (
        <div className="order-first flex basis-full items-center gap-2 @5xl/lab:order-none @5xl/lab:min-w-0 @5xl/lab:flex-1 @5xl/lab:basis-0">
          <div className="min-w-0 flex-1">
            <Scrubber lab={lab} />
          </div>
          {onCopyLink && <CopyLink copy={onCopyLink} disabled={!usable || phase !== "ended"} narrow className="-my-1 -mr-1.5 @md/lab:hidden" />}
        </div>
      )}
      <Clock lab={lab} live={robot} />
      {!robot && (
        <div className="ml-auto flex items-center gap-1 @5xl/lab:ml-0">
          {onCopyLink && <CopyLink copy={onCopyLink} disabled={!usable || phase !== "ended"} className="@max-md/lab:hidden" />}
          <Segmented size="sm" aria-label="Playback speed" value={String(speed)} onChange={(value) => lab.setSpeed(Number(value) as Speed)} options={SPEED_OPTIONS} />
          <IconButton label="Skip to the result" size="sm" disabled={!usable || atEnd} onClick={() => lab.skipToEnd()} className="-mr-1.5">
            <SkipForward strokeWidth={2.25} />
          </IconButton>
        </div>
      )}
      {robot && <span className="ml-auto flex h-8 items-center text-xs font-semibold text-ink-3">Real time</span>}
    </div>
  );
}
