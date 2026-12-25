"use client";

import { ArrowUp, ChevronRight, Cog, Radar, Split } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { RoverRoom, roverScene, useOnScreen, useRoverSim } from "@/components/robot";
import { Stage, useConst } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/math/vec";
import { type Behaviour, type BehaviourController, type Rover, createBehaviour } from "@/lib/sim";

const SCENE = roverScene("first-room");
const LOOKS_PER_SECOND = 20;
const SPEED = 0.4; // m/s
/** The rover keeps turning until the way ahead is this much clearer than the point where it started to turn. */
const GAP = 0.25; // m
/** Slowed down, the diagram walks through one pass of the loop in this many looks. */
const SHOWN_EVERY = 10;

type Box = "sense" | "think" | "act";
const BOXES: Box[] = ["sense", "think", "act"];

type Pass = { t: number; reading: number; near: number; clear: number; turning: boolean };

/** What the diagram is showing: the pass it last took a picture of. Lives outside React state so the rover's program can write to it. */
class Loop {
  rule: Extract<Behaviour, { type: "wander" }>;
  brain: BehaviourController | null = null;
  rover: Rover | null = null;
  looks = 0;
  pass: Pass | null = null;
  every = SHOWN_EVERY;

  constructor(near: number) {
    this.rule = { type: "wander", speed: SPEED, near, clear: near + GAP };
  }

  /** Change the number in the rule, and how many passes the diagram shows. Takes hold on the rover's next look. */
  set(near: number, every: number): void {
    this.rule.near = near;
    this.rule.clear = near + GAP;
    this.every = every;
  }

  /** The rover's whole program: one rule, looked at 20 times a second. */
  step(robot: Rover, t: number): void {
    if (this.rover !== robot || !this.brain) {
      this.rover = robot;
      this.brain = createBehaviour(this.rule, LOOKS_PER_SECOND);
      this.looks = 0;
      this.pass = null;
    }
    this.brain.step(robot, t);
    const looks = this.brain.looks();
    if (looks === this.looks) return;
    this.looks = looks;
    if (this.pass === null || (looks - 1) % this.every === 0) {
      this.pass = { t, reading: robot.range(), near: this.rule.near, clear: this.rule.clear, turning: robot.cmdLeft < 0 };
    }
  }
}

const tones: Record<Box, { on: string; icon: string }> = {
  sense: { on: "border-cyan bg-cyan-soft", icon: "text-cyan" },
  think: { on: "border-accent bg-accent-soft", icon: "text-accent" },
  act: { on: "border-orange bg-orange-soft", icon: "text-orange" },
};

const icons: Record<Box, ReactNode> = {
  sense: <Radar className="size-4" strokeWidth={2.5} />,
  think: <Split className="size-4 rotate-90" strokeWidth={2.5} />,
  act: <Cog className="size-4" strokeWidth={2.5} />,
};

const names: Record<Box, string> = { sense: "Sense", think: "Think", act: "Act" };

type RingProps = {
  /** What each box holds: a short value and one line under it. */
  values: Record<Box, { value: ReactNode; note: ReactNode }>;
  /** Which boxes are lit. */
  lit?: Box[];
  /** The words on the arrow that leads from Act back to Sense. */
  again: ReactNode;
};

/** Three boxes in a ring: sense, think, act, and round again. */
export function LoopRing({ values, lit = BOXES, again }: RingProps) {
  return (
    <div className="pb-2">
      <div className="flex items-stretch">
        {BOXES.map((box, i) => (
          <div key={box} className="flex min-w-0 flex-1 items-stretch">
            {i > 0 && <ChevronRight aria-hidden className="mx-0.5 size-4 shrink-0 self-center text-ink-4 sm:mx-1.5 sm:size-5" strokeWidth={2.5} />}
            <div
              className={cn(
                "min-w-0 flex-1 rounded-lg border-2 px-2.5 py-2.5 transition-colors duration-150 ease-out sm:px-3.5 sm:py-3",
                lit.includes(box) ? tones[box].on : "border-line bg-surface",
              )}
            >
              <div className={cn("flex items-center gap-1.5 text-xs font-bold", tones[box].icon)}>
                {icons[box]}
                <span className="text-ink-2">{names[box]}</span>
              </div>
              <div className="tabular mt-1.5 text-[0.9375rem] leading-tight font-bold text-ink sm:text-base">{values[box].value}</div>
              <div className="mt-0.5 text-xs leading-snug text-ink-2">{values[box].note}</div>
            </div>
          </div>
        ))}
      </div>
      {/* the way back from Act to Sense: two halves of a U with the words sitting on the line between them */}
      <div className="mx-[14%] mt-1.5 flex items-end">
        <div className="relative h-3.5 min-w-3 flex-1 rounded-bl-xl border-b-2 border-l-2 border-line-strong" aria-hidden>
          <ArrowUp className="absolute -top-1.5 -left-[9px] size-4 text-ink-3" strokeWidth={2.75} />
        </div>
        <p className="translate-y-1/2 px-2 text-xs font-bold whitespace-nowrap text-ink-3">{again}</p>
        <div className="h-3.5 min-w-3 flex-1 rounded-br-xl border-r-2 border-b-2 border-line-strong" aria-hidden />
      </div>
    </div>
  );
}

type LoopRoomProps = {
  /** Let the learner change the number in the Think box. */
  editable?: boolean;
  caption?: ReactNode;
};

/**
 * The autopilot from the step before, with its loop opened up beside it: the reading it took, the branch
 * its one rule chose, and the wheel commands that came out.
 */
export function LoopRoom({ editable = false, caption }: LoopRoomProps) {
  const [near, setNear] = useState(0.35);
  const [everyPass, setEveryPass] = useState(editable);
  const loop = useConst(() => new Loop(0.35));
  const [frame, onScreen] = useOnScreen();

  // The rule reads these numbers at every look, so a change takes hold on the rover's next pass.
  useEffect(() => {
    loop.set(near, everyPass ? 1 : SHOWN_EVERY);
  }, [loop, near, everyPass]);

  const sim = useRoverSim({
    world: SCENE.world,
    params: SCENE.rover,
    running: onScreen,
    controller: (robot, t) => loop.step(robot, t),
  });

  const rover = sim.rover;
  const pass = loop.rover === rover ? loop.pass : null;
  // Slowed down, each shown pass is walked through box by box over half a second.
  const window = SHOWN_EVERY / LOOKS_PER_SECOND;
  const stage = pass ? Math.min(2, Math.floor(((rover.time - pass.t) / window) * 3)) : 0;
  const lit: Box[] = everyPass ? BOXES : [BOXES[stage]];

  const reading = pass?.reading ?? rover.range();
  const turning = pass?.turning ?? false;
  const limit = pass?.near ?? near;
  const clear = pass?.clear ?? near + GAP;
  // Once it has started a turn it carries on until the way ahead is properly clear, not just over the limit.
  const finishing = turning && reading >= limit;

  return (
    <div ref={frame}>
      <Stage
        title={SCENE.title}
        status={rover.bumper ? { tone: "red", text: "Contact" } : null}
        onReset={sim.reset}
        caption={caption}
        controlColumns={1}
        controls={
          <div className="flex flex-col gap-4">
            <LoopRing
              lit={lit}
              again={`again, ${LOOKS_PER_SECOND} times a second`}
              values={{
                sense: { value: `${fmt(reading, 2)} m`, note: "distance ahead" },
                think: {
                  value: finishing ? "Keep turning" : turning ? "Turn left" : "Drive on",
                  note: finishing
                    ? `until it reads over ${fmt(clear, 2)}`
                    : `${fmt(reading, 2)} is ${turning ? "under" : "not under"} ${fmt(limit, 2)}`,
                },
                act: { value: turning ? "−0.5, 0.5" : "0.8, 0.8", note: "left wheel, right wheel" },
              }}
            />
            {editable ? (
              <Slider label="Turn when closer than" value={near} onChange={setNear} min={0.1} max={0.8} step={0.05} unit="m" decimals={2} tone="accent" />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p className="text-[0.8125rem] text-ink-3">{everyPass ? "Showing every pass." : "Slowed down: showing one pass in every ten."}</p>
                <Switch checked={everyPass} onChange={setEveryPass} label="Show every pass" />
              </div>
            )}
          </div>
        }
      >
        <RoverRoom sim={sim} beam markReached={false} label="The rover drives itself round a room with a crate in it, turning away whenever the distance ahead gets small." />
      </Stage>
    </div>
  );
}
