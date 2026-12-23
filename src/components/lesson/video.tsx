"use client";

import { Maximize, Pause, Play, RotateCcw } from "lucide-react";
import { type KeyboardEvent, type PointerEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/components/stage/use-frame";
import { cn } from "@/lib/cn";

export type VideoProps = {
  src: string;
  poster?: string;
  caption?: ReactNode;
  /** Short silent clips can loop like an animated figure. */
  loop?: boolean;
  /** Width / height. Defaults to 16 / 9. */
  aspect?: number;
  /** Describe what the video shows, for people who cannot see it. */
  label?: string;
};

const clock = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * An explainer video. The course's videos are silent and captioned on screen, so there is no volume control.
 * Looping clips play while they are on screen, like an animated figure; others wait for the learner to press play.
 */
export function Video({ src, poster, caption, loop = false, aspect = 16 / 9, label }: VideoProps) {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"idle" | "playing" | "paused" | "ended">("idle");
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loopHeld, setLoopHeld] = useState(false);
  const reduced = useReducedMotion();

  const playing = state === "playing";

  const play = useCallback(() => {
    const el = video.current;
    if (!el) return;
    if (el.ended) el.currentTime = 0;
    void el.play().catch(() => {});
  }, []);

  const toggle = useCallback(() => {
    const el = video.current;
    if (!el) return;
    if (el.paused || el.ended) play();
    else el.pause();
  }, [play]);

  const seek = useCallback((to: number) => {
    const el = video.current;
    if (!el || !Number.isFinite(el.duration)) return;
    el.currentTime = Math.min(Math.max(to, 0), el.duration);
    setTime(el.currentTime);
    if (fill.current) fill.current.style.transform = `scaleX(${el.currentTime / el.duration})`;
  }, []);

  // The progress bar follows the video every frame without re-rendering; the clock re-renders once a second.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const el = video.current;
      if (el && Number.isFinite(el.duration) && el.duration > 0) {
        if (fill.current) fill.current.style.transform = `scaleX(${el.currentTime / el.duration})`;
        setTime((t) => (Math.floor(t) === Math.floor(el.currentTime) ? t : el.currentTime));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // Looping clips run only while they are on screen, and not at all for people who asked for less motion.
  useEffect(() => {
    if (!loop) return;
    const el = video.current;
    const box = frame.current;
    if (!el || !box) return;
    if (reduced) {
      el.pause();
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void el.play().catch(() => setLoopHeld(true));
        else el.pause();
      },
      { threshold: 0.5 },
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [loop, reduced]);

  // The metadata may have loaded before React attached its listeners, so read it once on mount too.
  useEffect(() => {
    const el = video.current;
    if (el && el.readyState >= 1 && Number.isFinite(el.duration)) setDuration(el.duration);
  }, []);

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (loop || event.metaKey || event.ctrlKey || event.altKey) return;
    const el = video.current;
    if (!el) return;
    if (event.key === " " || event.key === "k") {
      if ((event.target as HTMLElement).tagName === "BUTTON") return;
      event.preventDefault();
      toggle();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      seek(el.currentTime + 5);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      seek(el.currentTime - 5);
    }
  };

  const scrub = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    seek(((event.clientX - rect.left) / rect.width) * duration);
  };

  return (
    <figure>
      <div
        ref={frame}
        className="overflow-hidden rounded-xl border-2 border-line bg-sunken [&:fullscreen]:flex [&:fullscreen]:flex-col [&:fullscreen]:rounded-none [&:fullscreen]:border-0 [&:fullscreen]:bg-bg"
        onKeyDown={onKey}
      >
        <div className="relative [:fullscreen>&]:min-h-0 [:fullscreen>&]:flex-1 [:fullscreen>&]:aspect-auto!" style={{ aspectRatio: String(aspect) }}>
          <video
            ref={video}
            src={src}
            poster={poster}
            loop={loop}
            muted
            playsInline
            preload={loop ? "auto" : "metadata"}
            aria-label={label}
            tabIndex={-1}
            className={cn("block size-full object-cover [:fullscreen_&]:object-contain", !loop && "cursor-pointer")}
            onClick={() => !loop && toggle()}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
            onPlay={() => {
              setState("playing");
              setLoopHeld(false);
            }}
            onPause={(e) => !e.currentTarget.ended && setState("paused")}
            onEnded={() => setState("ended")}
          />

          {/* The big button: start, or play again. */}
          {((!loop && (state === "idle" || state === "ended")) || (loop && (loopHeld || reduced))) && (
            <button
              type="button"
              onClick={play}
              className="group/play absolute inset-0 flex items-center justify-center"
              aria-label={state === "ended" ? "Play the video again" : "Play the video"}
            >
              <span className={cn("absolute inset-0", state === "ended" ? "bg-bg/70" : "bg-transparent")} />
              <span className="relative inline-flex h-16 items-center gap-2.5 rounded-full bg-accent pr-7 pl-6 text-[1.0625rem] font-bold text-on-accent shadow-[0_4px_0_var(--accent-edge)] transition-[transform,box-shadow,background-color] duration-100 ease-(--ease-out) group-hover/play:bg-accent-hover group-active/play:translate-y-[3px] group-active/play:shadow-[0_1px_0_var(--accent-edge)]">
                {state === "ended" ? <RotateCcw className="size-5" strokeWidth={2.75} /> : <Play className="size-5 fill-current" strokeWidth={2.5} />}
                {state === "ended" ? "Play again" : "Play"}
              </span>
            </button>
          )}
        </div>

        {!loop && (
          <div className="flex items-center gap-2 border-t-2 border-line bg-surface px-2 py-1.5 sm:gap-3 sm:px-3">
            <button
              type="button"
              onClick={toggle}
              aria-label={playing ? "Pause" : "Play"}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-ink transition-[background-color,transform] duration-150 ease-out hover:bg-sunken active:scale-[0.94]"
            >
              {playing ? <Pause className="size-[1.125rem] fill-current" strokeWidth={2} /> : <Play className="size-[1.125rem] fill-current" strokeWidth={2} />}
            </button>
            <div
              role="slider"
              tabIndex={0}
              aria-label="Position in the video"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(time)}
              aria-valuetext={`${clock(time)} of ${clock(duration)}`}
              className="group/track relative flex h-9 min-w-0 flex-1 cursor-pointer touch-none items-center rounded-sm"
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                scrub(event);
              }}
              onPointerMove={(event) => event.buttons === 1 && scrub(event)}
            >
              <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                <div ref={fill} className="size-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${duration > 0 ? time / duration : 0})` }} />
              </div>
            </div>
            <span className="tabular shrink-0 text-sm font-bold text-ink-2">
              {clock(time)} <span className="font-medium text-ink-3">/ {clock(duration)}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else void frame.current?.requestFullscreen?.().catch(() => {});
              }}
              aria-label="Full screen"
              className="hidden size-9 shrink-0 items-center justify-center rounded-md text-ink-2 transition-[background-color,color,transform] duration-150 ease-out hover:bg-sunken hover:text-ink active:scale-[0.94] sm:inline-flex"
            >
              <Maximize className="size-[1.125rem]" strokeWidth={2.25} />
            </button>
          </div>
        )}
      </div>
      {caption && <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">{caption}</figcaption>}
    </figure>
  );
}
