"use client";

import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useGate } from "@/components/lesson";
import { Stage, World, useConst, useFrame, useRedraw, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import { ASPECT, CorridorScene, VIEW } from "./corridor-art";
import { Drive, EXAMPLE, KEEP, type Outcome, SPEEDS, type Try } from "./stop-model";
import { StopResults } from "./stop-results";

const TRIES = SPEEDS.length;
/** How long the page takes no notice of the space bar after a try, so that a second tap doesn't start the next one, ms. */
const DEAF = 600;
/** The picture goes on for this long after the rover has stopped, for the person to finish their step and wave, s. */
const AFTER = 2.5;

/** The page's clock for the frame being drawn, ms: the one events are stamped with. */
const frameTime = (): number => Number(document.timeline?.currentTime ?? performance.now());

const cm = (metres: number) => fmt(metres * 100, 1);

function saying(outcome: Outcome | null, speed: number): string {
  if (!outcome) return "Press Start and get ready on Stop. Someone steps out 2 to 6 seconds later.";
  switch (outcome.kind) {
    case "try":
      return `You took ${fmt(outcome.made.reaction, 2)}\u00a0s. The rover went ${cm(outcome.made.distance)}\u00a0cm after they stepped out, and only ${cm(outcome.made.braking)}\u00a0cm of that after you pressed.`;
    case "early":
      return "Nobody was there yet. It happens when you are ready to press. This try doesn't count, so run it again.";
    case "guess":
      return "That was quicker than anyone can react, so it was a lucky guess. Run this try again.";
    case "rule":
      return `You didn't press, so the rover's own rule from lesson 4.5 stopped it ${fmt(KEEP * 100, 0)}\u00a0cm short of them. ${speed < 0.4 ? "Nobody was hurt." : "At this speed you have just over a second."} Run this try again.`;
    case "hidden":
      return "The picture stood still for a moment, so your time can't be trusted. Run this try again.";
  }
}

/** Tells the drive which frame first shows the person: the next one to be drawn after they are put on the page. */
function Appeared({ onDrawn }: { onDrawn: (now: number) => void }) {
  useLayoutEffect(() => {
    const id = requestAnimationFrame(onDrawn);
    return () => cancelAnimationFrame(id);
  }, [onDrawn]);
  return null;
}

/**
 * Step 1: the rover drives down a corridor, somebody steps out, and the learner cuts its motors. Three tries at
 * 0.25 m/s and three at 0.5 m/s. Whoever would rather not race can look at an example's six times instead.
 */
export function StopButton() {
  const drive = useConst(() => new Drive());
  const [drawn] = useState(() => (now: number) => drive.drawn(now));
  const redraw = useRedraw();
  const still = useReducedMotion();
  const gate = useGate({ hint: "Stop the rover six times to continue, or use the example times." });
  const [own, setOwn] = useState<readonly Try[]>([]);
  const [example, setExample] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  /** Everybody who has stepped out so far, so that it is somebody else every time. */
  const [people, setPeople] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  const stop = useRef<HTMLButtonElement>(null);

  const { phase } = drive;
  const running = phase === "driving" || phase === "out";
  const tries = example ? EXAMPLE : own;
  const done = tries.length >= TRIES;
  const speed = SPEEDS[Math.min(own.length, TRIES - 1)];

  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);

  // After a try the keyboard goes on to the next Start button. After the last one it goes to the box itself, where Enter
  // continues the lesson.
  useEffect(() => {
    if (!outcome || !box.current?.contains(document.activeElement)) return;
    const next = start.current;
    (next && !next.dataset.last ? next : box.current).focus({ preventScroll: true });
  }, [outcome]);

  const finish = (result: Outcome | null) => {
    if (!result) return;
    if (result.kind === "try") setOwn([...own, result.made]);
    setOutcome(result);
  };

  useFrame(
    () => {
      finish(drive.tick(frameTime()));
      redraw();
    },
    running || (phase === "stopped" && drive.line !== null && drive.since < AFTER),
  );

  const go = (now: number) => {
    if (running || now - drive.endedAt < DEAF) return;
    drive.start(own.length >= TRIES ? SPEEDS[0] : speed, now);
    if (own.length >= TRIES) setOwn([]);
    setOutcome(null);
    setPeople(people + 1);
    stop.current?.focus({ preventScroll: true });
  };
  const press = (at: number) => {
    if (running) finish(drive.press(at));
  };
  const clear = () => {
    drive.reset();
    setOwn([]);
    setExample(false);
    setOutcome(null);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const onStop = event.target === stop.current;
    if (event.key !== " " && !(event.key === "Enter" && onStop)) return;
    if (running) {
      event.preventDefault();
      if (!event.repeat) press(event.timeStamp);
    } else if (onStop || event.timeStamp - drive.endedAt < DEAF) event.preventDefault();
  };
  // Some browsers press a button when the space bar comes back up.
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.key === " " && (running || event.target === stop.current || event.timeStamp - drive.endedAt < DEAF) && event.target !== start.current) event.preventDefault();
  };

  const tryName = `Try ${Math.min(own.length + 1, TRIES)} of ${TRIES}`;
  const status = example
    ? ({ tone: "ink", text: "Example times" } as const)
    : running
      ? ({ tone: "accent", text: `${drive.speed}\u00a0m/s` } as const)
      : done
        ? ({ tone: "green", text: "6 of 6" } as const)
        : ({ tone: "ink", text: tryName } as const);

  return (
    <div ref={box} tabIndex={-1} className="outline-none" onKeyDown={onKeyDown} onKeyUp={onKeyUp} data-stop-button data-phase={phase} data-outcome={outcome?.kind}>
      <Stage
        title="The corridor"
        status={status}
        onReset={clear}
        aspect={ASPECT}
        aspectMobile={ASPECT}
        controlColumns={1}
        readouts={
          <div className="flex items-start gap-4 px-4 py-4 sm:gap-6 sm:px-5">
            <BigStop ref={stop} down={phase === "stopped" && outcome?.kind !== "rule" && outcome?.kind !== "hidden"} live={running} onPress={press} />
            <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
              <p className="text-[0.9375rem] leading-snug font-medium text-ink-2" role="status">
                {example ? "These six times are an example's, not yours." : running ? <Ready /> : saying(outcome, drive.speed)}
              </p>
              {!example && !running && (
                <Button ref={start} data-last={done || undefined} variant={done ? "secondary" : "primary"} onClick={(event) => go(event.timeStamp)}>
                  {done ? "Go again" : outcome?.kind === "try" ? `Start try ${own.length + 1}` : outcome ? "Run it again" : "Start"}
                </Button>
              )}
              {!running && (!done || example) && (
                <Button variant="ghost" size="sm" className="-ml-3.5" onClick={() => setExample(!example)}>
                  {example ? "Try it myself" : "Use an example’s times"}
                </Button>
              )}
            </div>
          </div>
        }
        controls={tries.length > 0 ? <StopResults tries={tries} example={example} /> : undefined}
      >
        <World
          view={VIEW}
          padding={0}
          grid={false}
          scaleBar={false}
          label={`A corridor from above, with doors along its far side. The blue rover ${running ? `drives along it at ${fmt(drive.speed, 2)} metres a second` : "stands in it"}.${drive.line !== null && phase === "stopped" ? " Someone has stepped out of a door ahead of it and waves. Marks on the floor show where each try stopped." : ""}`}
        >
          <CorridorScene drive={drive} tries={tries} person={people} still={still} />
          {phase === "out" && <Appeared onDrawn={drawn} />}
        </World>
      </Stage>
    </div>
  );
}

function Ready() {
  return (
    <>
      Press Stop when someone steps out
      <span className="max-sm:hidden">
        , or <Kbd>Space</Kbd>
      </span>
      .
    </>
  );
}

/** The red mushroom button on its yellow plate. Like a real one it stays down once it has been pressed. */
function BigStop({ ref, down, live, onPress }: { ref: React.Ref<HTMLButtonElement>; down: boolean; live: boolean; onPress: (at: number) => void }) {
  return (
    <button
      ref={ref}
      type="button"
      aria-disabled={!live}
      onPointerDown={(event) => event.button === 0 && onPress(event.timeStamp)}
      // The press has already moved the focus on; the browser would bring it back here.
      onMouseDown={(event) => event.preventDefault()}
      // Switches and screen readers click without a pointer. After a pointer this finds nothing left to stop.
      onClick={(event) => onPress(event.timeStamp)}
      onContextMenu={(event) => event.preventDefault()}
      className="relative size-32 shrink-0 touch-manipulation rounded-xl bg-[color-mix(in_oklab,var(--yellow)_72%,var(--visor))] pb-1.5 outline-offset-4 select-none sm:size-36"
      data-big-stop
    >
      <span className="relative flex size-full items-center justify-center rounded-xl bg-yellow">
        {[
          "top-2 left-2",
          "top-2 right-2",
          "bottom-2 left-2",
          "bottom-2 right-2",
        ].map((corner) => (
          <span key={corner} aria-hidden className={cn("absolute size-2 rounded-full bg-[color-mix(in_oklab,var(--yellow)_60%,var(--visor))]", corner)} />
        ))}
        {/* the collar the button sits in, and the button: its side, then its top */}
        <span aria-hidden className="absolute size-[84%] rounded-full bg-[color-mix(in_oklab,var(--yellow)_78%,var(--visor))]" />
        <span className="relative size-[72%]">
          <span aria-hidden className="absolute inset-0 rounded-full bg-[color-mix(in_oklab,var(--red-edge)_68%,black)]" />
          <span
            className={cn(
              "display-sm absolute inset-0 flex items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--red)_45%,var(--red-edge))] text-xl text-white sm:text-2xl",
              down ? "-translate-y-px" : "-translate-y-2",
            )}
          >
            <span aria-hidden className="absolute inset-x-[20%] top-[6%] h-[30%] rounded-[50%] bg-white/15" />
            <span className="relative">Stop</span>
          </span>
        </span>
      </span>
    </button>
  );
}
