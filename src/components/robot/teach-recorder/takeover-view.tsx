"use client";

import { ArrowRight, FastForward, Pause, Play, RotateCcw, SkipForward, Users } from "lucide-react";
import { type FocusEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Readout, Readouts, Stage, type StageStatus, useConst, useFrame, useRedraw } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { SAMPLE } from "@/lib/learn/driver";
import type { Job } from "@/lib/learn/jobs";
import { takeoverStamp } from "@/lib/learn/jobs";
import { type Take, type Version, exampleCount, joined, takeoversTake } from "@/lib/learn/notebook";
import { TakeoverSession, type TestStart } from "@/lib/learn/session";
import type { StartList } from "@/lib/learn/tests";
import { Buttons, Clock, Message, Mover, count, plural } from "./bits";
import { ASPECT, Beams, Bump, CorridorPicture, RoverAt, Stretches, TakeTrail } from "./picture";
import { useWorker } from "./store";
import { SteerHint, SteerSlider, Wheel, keyDown, keyUp } from "./wheel";

const SAMPLE_SPEED = 6;
/** The rover waits this long at a new start, and this long after a start is over, s. */
const READY = 0.8;
const REST = 0.9;

export type TakeoverViewProps = {
  /** The practice starts, in order, and the list they were made from. */
  starts: readonly TestStart[];
  practice: StartList;
  /** The recording's id. */
  id: string;
  take: Take | null;
  draft: Take | null;
  /** The network that drives, taught now if it has to be. */
  ready: () => Job<Version>;
  sample: boolean;
  onScreen: boolean;
  /** Keep the network that had to be taught first. */
  onVersion: (version: Version) => void;
  onTake: (take: Take) => void;
  onDraft: (take: Take) => void;
  next?: { label: string; go: () => void } | null;
  back?: ReactNode;
  caption?: ReactNode;
};

type Round = {
  how: "hand" | "sample";
  driving: Version;
  /** What was recorded before a reload. */
  before: Take | null;
  sessions: TakeoverSession[];
};

/** Practice starts, one after another: the network drives, and the learner takes the wheel when it gets into trouble. */
export function TakeoverView({ starts, practice, id, take, draft, ready, sample, onScreen, onVersion, onTake, onDraft, next, back, caption }: TakeoverViewProps) {
  const redraw = useRedraw();
  const worker = useWorker(onScreen);
  const wheel = useConst(() => new Wheel());
  const clock = useConst(() => new Clock());
  const mover = useConst(() => new Mover());
  const picture = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [round, setRound] = useState<Round | null>(null);
  const [paused, setPaused] = useState(false);
  const [slow, setSlow] = useState(false);
  /** Seconds until the rover sets off, or until the next start: below 0 it is driving. */
  const [wait, setWait] = useState(0);
  const [empty, setEmpty] = useState(false);

  const total = starts.length;
  const session = round ? round.sessions[round.sessions.length - 1] : null;
  const gone = (round?.before?.starts ?? 0) + (round ? round.sessions.length : 0);
  const byHand = round?.how === "hand";

  const open = (round: Round, index: number): Round => {
    const { corridor, start, seed } = starts[index];
    const made = new TakeoverSession(corridor, round.driving.knobs, { start, seed, sample: round.how === "sample" ? SAMPLE : null });
    mover.clear();
    mover.moved(made.drive.rover.pose);
    clock.clear();
    setWait(READY);
    return { ...round, sessions: [...round.sessions, made] };
  };

  const begin = (how: Round["how"]) => {
    setEmpty(false);
    setPaused(false);
    frame.current?.scrollIntoView({ block: "nearest" });
    if (how === "hand") picture.current?.focus({ preventScroll: true });
    worker.start(ready(), (driving) => {
      onVersion(driving);
      const before = how === "hand" ? draft : null;
      setRound(open({ how, driving, before, sessions: [] }, before?.starts ?? 0));
    });
  };

  /** Write down what has been recorded so far. */
  const written = (over: Round, stamp: string): Take => {
    const recorded = takeoversTake(over.sessions, { id, stamp, by: over.how });
    return over.before ? joined(over.before, recorded) : recorded;
  };
  const finished = (over: Round) => {
    setRound(null);
    wheel.clear();
    const made = written(over, over.how === "sample" ? takeoverStamp(over.driving.takes, practice) : `hand ${Date.now().toString(36)}`);
    if (exampleCount(made) === 0) return setEmpty(true);
    onTake(made);
  };
  /** The next practice start, or the end of the round. */
  const goOn = (over: Round) => {
    wheel.clear();
    if (gone >= total) return finished(over);
    if (over.how === "hand") onDraft(written(over, "draft"));
    setRound(open(over, gone));
  };

  useFrame((dt) => {
    if (!round || !session) return;
    const speed = round.how === "sample" ? SAMPLE_SPEED : slow ? 0.5 : 1;
    if (wait > 0) {
      const left = wait - dt * (round.how === "sample" ? 3 : 1);
      setWait(left);
      if (left <= 0 && session.outcome) goOn(round);
      return;
    }
    for (let due = clock.take(dt, speed); due > 0 && !session.outcome; due--) {
      session.step(wheel.turn);
      mover.moved(session.drive.rover.pose);
    }
    if (session.outcome) setWait(REST);
    redraw();
  }, round !== null && !paused && onScreen);

  const lost = (event: FocusEvent) => {
    if ((event.relatedTarget as HTMLElement | null)?.closest?.("[data-teach-hands]") || wheel.sliding) return;
    wheel.clear();
    if (byHand && !paused) setPaused(true);
  };
  const carryOn = () => {
    setPaused(false);
    picture.current?.focus({ preventScroll: true });
  };
  const steered = () => {
    if (byHand && paused && wheel.turn !== null) carryOn();
    else redraw();
  };
  useEffect(() => () => wheel.clear(), [wheel]);

  const recorded = round ? round.sessions.reduce((sum, one) => sum + one.examples.count, 0) + (round.before ? exampleCount(round.before) : 0) : take ? exampleCount(take) : draft ? exampleCount(draft) : 0;
  const takeovers = round ? round.sessions.reduce((sum, one) => sum + one.takeovers, 0) + (round.before?.count ?? 0) : (take?.count ?? draft?.count ?? 0);
  const corridor = (round ? starts[gone - 1] : starts[0]).corridor;
  const pose = session ? (mover.at(clock.share) ?? session.drive.rover.pose) : starts[draft?.starts ?? 0].start;
  const person = session?.hand === "person";
  const long = take !== null && take.count > 0 && exampleCount(take) / take.count > 60;

  const status: StageStatus | null = worker.busy
    ? { tone: "accent", text: "Getting the network ready" }
    : session
      ? paused
        ? { tone: "ink", text: "Paused" }
        : session.outcome === "touched"
          ? { tone: "red", text: "Touched a wall" }
          : session.outcome === "calm"
            ? { tone: "green", text: "It drives well again" }
            : session.outcome
              ? { tone: "green", text: "All the way round" }
              : person
                ? { tone: "ink", text: byHand ? "You have the wheel" : "The sample driver steers" }
                : { tone: "accent", text: "The network is driving" }
      : take
        ? { tone: "green", text: `${plural(take.count, "takeover")} recorded` }
        : null;

  return (
    <div ref={frame} className="scroll-mb-32 scroll-mt-24" data-teach="takeover" data-teach-state={round ? (paused ? "paused" : round.how) : take ? "recorded" : "waiting"}>
      <Stage
        title={round && practice.way === "both" ? (corridor.name.endsWith("clockwise") ? "Clockwise" : "Anticlockwise") : corridor.title}
        status={status}
        aspect={ASPECT.wide}
        aspectMobile={ASPECT.phone}
        caption={caption}
        controlColumns={1}
        readouts={
          <Readouts>
            <Readout label="Start" value={`${round ? gone : (take?.starts ?? draft?.starts ?? 0)} of ${total}`} />
            <Readout label="Takeovers" value={count(takeovers)} tone="orange" />
            <Readout label="Examples" value={count(recorded)} tone="cyan" />
          </Readouts>
        }
        controls={
          round && session ? (
            byHand ? (
              <>
                <SteerSlider wheel={wheel} turn={session.drive.turn} steered={steered} onBlur={lost} />
                <Buttons>
                  {paused ? (
                    <Button variant="primary" onClick={carryOn} data-teach-carry-on>
                      <Play aria-hidden className="size-4 fill-current" strokeWidth={2.5} /> Carry on
                    </Button>
                  ) : (
                    <Button onPointerDown={(event) => event.preventDefault()} onClick={() => goOn(round)} data-teach-next-start>
                      <SkipForward aria-hidden className="size-4" strokeWidth={2.5} /> {gone >= total ? "Finish" : "Next start"}
                    </Button>
                  )}
                  {!paused && (
                    <Button variant="ghost" onPointerDown={(event) => event.preventDefault()} onClick={() => setPaused(true)} data-teach-pause>
                      <Pause aria-hidden className="size-4" strokeWidth={2.5} /> Pause
                    </Button>
                  )}
                  {paused && takeovers > 0 && (
                    <Button variant="ghost" onClick={() => finished(round)} data-teach-finish>
                      Finish here
                    </Button>
                  )}
                  <span onPointerDown={(event) => event.preventDefault()}>
                    <Switch checked={slow} onChange={setSlow} label="Half speed" />
                  </span>
                </Buttons>
                <Message live={false}>{person ? "Let go once it is back in the middle: the network carries on." : "Steer as soon as it heads for a wall. The wheel is yours until you let go."}</Message>
              </>
            ) : (
              <Buttons>
                <Button
                  variant="primary"
                  onClick={() => {
                    const all = [...round.sessions];
                    for (const one of all) one.finish();
                    for (let i = gone; i < total; i++) {
                      const { corridor, start, seed } = starts[i];
                      const made = new TakeoverSession(corridor, round.driving.knobs, { start, seed, sample: SAMPLE });
                      made.finish();
                      all.push(made);
                    }
                    finished({ ...round, sessions: all });
                  }}
                  data-teach-skip
                >
                  <FastForward aria-hidden className="size-4 fill-current" strokeWidth={2.5} /> Skip to the end
                </Button>
                <Message>The sample driver takes the wheel when the rover is near a wall or turned toward one, shown {SAMPLE_SPEED} times as fast.</Message>
              </Buttons>
            )
          ) : (
            <>
              {empty ? (
                <Message tone="warning">You never took the wheel, so there is nothing new to learn from. Go round again and steer when it heads for a wall, or let the sample driver do it.</Message>
              ) : take ? (
                <Message tone={long && take.by === "hand" ? "warning" : "plain"}>
                  <b className="tabular font-bold text-ink">{plural(take.count, "takeover")}</b> by {take.by === "sample" ? "the sample driver" : "you"}, <b className="tabular font-bold text-ink">{plural(exampleCount(take), "example")}</b> of getting back to the middle.
                  {long && take.by === "hand" && " Some of them were long. Short ones teach recovering; long ones teach your driving over again."}
                </Message>
              ) : (
                <SteerHint>{draft ? `${plural(draft.starts ?? 0, "practice start")} of ${total} kept.` : "The network drives; you take over when it heads for a wall."}</SteerHint>
              )}
              <Buttons>
                {take && next && (
                  <Button variant="primary" onClick={next.go} data-teach-next>
                    {next.label} <ArrowRight aria-hidden className="size-4" strokeWidth={2.5} />
                  </Button>
                )}
                <Button variant={take ? "secondary" : "primary"} disabled={worker.busy} onClick={() => begin("hand")} data-teach-takeover>
                  {take ? <RotateCcw aria-hidden className="size-4" strokeWidth={2.5} /> : <Play aria-hidden className="size-4 fill-current" strokeWidth={2.5} />}
                  {take ? "Do it again" : draft ? `Carry on with start ${(draft.starts ?? 0) + 1}` : "Let it drive"}
                </Button>
                {sample && take?.by !== "sample" && (
                  <Button disabled={worker.busy} onClick={() => begin("sample")} data-teach-sample>
                    <Users aria-hidden className="size-4" strokeWidth={2.5} /> Use the sample driver
                  </Button>
                )}
                {!worker.busy && back}
              </Buttons>
            </>
          )
        }
      >
        <div
          ref={picture}
          tabIndex={0}
          role="group"
          aria-label="The corridor. While it has the focus, the left and right arrow keys, or A and D, take the wheel from the network."
          data-teach-hands=""
          data-teach-picture=""
          onKeyDown={(event) => {
            if (keyDown(wheel, event)) steered();
          }}
          onKeyUp={(event) => keyUp(wheel, event)}
          onBlur={lost}
          className="absolute inset-0 outline-none after:pointer-events-none after:absolute after:inset-0 after:border-[3px] after:border-transparent focus:after:border-accent"
        >
          <CorridorPicture corridor={corridor} label={`${corridor.title} seen from above. ${session ? (person ? "A person has the wheel." : "The network is driving.") : "The rover waits at a practice start."}`}>
            {!session && take && <TakeTrail trail={take.trail} tone="orange" width={4.5} />}
            {!session && !take && draft && <TakeTrail trail={draft.trail} tone="orange" width={4.5} />}
            {session && <Stretches stretches={session.trail.stretches} person="orange" />}
            {session?.drive.seen && byHand && <Beams pose={pose} seen={session.drive.seen} />}
            {(session || !take) && <RoverAt pose={pose} held={person && !session?.outcome} touching={session?.outcome === "touched"} />}
            {session?.outcome === "touched" && <Bump at={pose} world={corridor.world} />}
          </CorridorPicture>
        </div>
      </Stage>
    </div>
  );
}
