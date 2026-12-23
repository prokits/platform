"use client";

import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { Slider } from "radix-ui";
import { IconButton } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { type LabController, SPEEDS, type Speed, useLab, useLabFrame } from "./controller";

/** Marks on the timeline where something happened: a goal reached, a collision. */
function Marks({ lab }: { lab: LabController }) {
  const recording = lab.recording;
  const duration = lab.duration;
  if (!recording || duration <= 0) return null;
  const marks = [
    ...recording.goals.map((event) => ({ t: event.t, tone: "bg-green" })),
    ...recording.hits.slice(0, 40).map((event) => ({ t: event.t, tone: "bg-red" })),
  ];
  return (
    <>
      {marks.map((mark, i) => (
        <span key={i} aria-hidden className={cn("absolute top-1/2 h-2.5 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-1 ring-surface", mark.tone)} style={{ left: `${(mark.t / duration) * 100}%` }} />
      ))}
    </>
  );
}

function Scrubber({ lab }: { lab: LabController }) {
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
        <Marks lab={lab} />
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

function Clock({ lab }: { lab: LabController }) {
  useLabFrame(lab);
  const live = lab.target === "hardware";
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

/** The strip under the picture: a timeline to scrub, replay, playback speed and skip to the end. */
export function Transport({ lab }: { lab: LabController }) {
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
        <div className="order-first basis-full @5xl/lab:order-none @5xl/lab:min-w-0 @5xl/lab:flex-1 @5xl/lab:basis-0">
          <Scrubber lab={lab} />
        </div>
      )}
      <Clock lab={lab} />
      {!robot && (
        <div className="ml-auto flex items-center gap-1 @5xl/lab:ml-0">
          <Segmented size="sm" aria-label="Playback speed" value={String(speed)} onChange={(value) => lab.setSpeed(Number(value) as Speed)} options={SPEED_OPTIONS} />
          <IconButton label="Skip to end" size="sm" disabled={!usable || atEnd} onClick={() => lab.skipToEnd()} className="-mr-1.5">
            <SkipForward strokeWidth={2.25} />
          </IconButton>
        </div>
      )}
      {robot && <span className="ml-auto flex h-8 items-center text-xs font-semibold text-ink-3">Real time</span>}
    </div>
  );
}
