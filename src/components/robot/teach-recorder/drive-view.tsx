"use client";

import { ArrowRight, FastForward, Pause, Play, RotateCcw, Users } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Readout, Readouts, Stage, type StageStatus, useConst, useFrame, useRedraw } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { type CorridorName, type Way, corridorOf } from "@/lib/learn/corridors";
import { SAMPLE } from "@/lib/learn/driver";
import { sampleStamp } from "@/lib/learn/jobs";
import { type Take, exampleCount, joined, lapsTake, nearness } from "@/lib/learn/notebook";
import { LapSession } from "@/lib/learn/session";
import { Buttons, Clock, Message, Mover, cm, count, plural } from "./bits";
import { ASPECT, Beams, CorridorPicture, RoverAt, Stretches, TakeTrail, TouchDot } from "./picture";
import { SteerHint, SteerSlider, Wheel, keyDown, keyUp } from "./wheel";

/** The sample driver's laps are watched at this many times their speed. */
const SAMPLE_SPEED = 8;
/** How long "Touched" stays up, in the rover's own seconds. */
const TOUCH_SHOWN = 1.6;
/** Facing further than this from the way round is going the wrong way, rad. */
const WRONG_WAY = 2;

export type LapsWanted = { id: string; way: Way; laps: number; seed: number };

export type DriveViewProps = {
  scene: CorridorName;
  wanted: LapsWanted;
  /** The finished recording, and laps by hand that are not finished yet. */
  take: Take | null;
  draft: Take | null;
  /** Driving recorded before, drawn faintly under this. */
  under?: readonly Take[];
  sample: boolean;
  onScreen: boolean;
  title?: ReactNode;
  caption?: ReactNode;
  /** A finished recording. */
  onTake: (take: Take) => void;
  /** Laps by hand so far: kept, so that a reload does not lose them. */
  onDraft: (take: Take) => void;
  /** The button to press once the laps are recorded, when this widget has a next thing to do. */
  next?: { label: string; go: () => void } | null;
  /** Another way out, for a project: "Back". */
  back?: ReactNode;
  /** What driving again would undo. Asked about before it begins. */
  undoes?: string | null;
};

type Run = {
  session: LapSession;
  how: "hand" | "sample";
  /** Laps by hand that this run carries on from. */
  before: Take | null;
};

/** Laps driven for a network to learn from: by the learner, with keys or a slider, or by the sample driver. */
export function DriveView({ scene, wanted, take, draft, under = [], sample, onScreen, title, caption, onTake, onDraft, next, back, undoes }: DriveViewProps) {
  const corridor = corridorOf(scene, wanted.way);
  const redraw = useRedraw();
  const wheel = useConst(() => new Wheel());
  const clock = useConst(() => new Clock());
  const mover = useConst(() => new Mover());
  const picture = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [paused, setPaused] = useState(false);
  const [slow, setSlow] = useState(false);
  const [kept, setKept] = useState(0);
  const [asked, setAsked] = useState<Run["how"] | null>(null);

  const session = run?.session ?? null;
  const byHand = run?.how === "hand";
  const driving = run !== null && !paused;
  const lapsBefore = run?.before?.count ?? 0;

  const begin = (how: Run["how"]) => {
    // Somebody already driving has said yes to this.
    if (take && undoes && asked === null && !run) return setAsked(how);
    setAsked(null);
    const before = how === "hand" ? draft : null;
    const laps = wanted.laps - (before?.count ?? 0);
    const made = new LapSession(corridor, { laps, seed: wanted.seed + (before?.count ?? 0), sample: how === "sample" ? SAMPLE : null });
    wheel.clear();
    clock.clear();
    mover.clear();
    mover.moved(made.drive.rover.pose);
    setRun({ session: made, how, before });
    setPaused(false);
    setKept(before?.count ?? 0);
    frame.current?.scrollIntoView({ block: "nearest" });
    if (how === "hand") picture.current?.focus({ preventScroll: true });
  };
  const carryOn = () => {
    setPaused(false);
    picture.current?.focus({ preventScroll: true });
  };
  /** The laps are done: write them down. */
  const finished = (over: Run) => {
    const made = { id: wanted.id, by: over.how, stamp: over.how === "sample" ? sampleStamp(wanted.seed, wanted.laps) : `hand ${Date.now().toString(36)}` };
    const recorded = lapsTake(over.session, wanted.way, made);
    setRun(null);
    wheel.clear();
    onTake(over.before ? joined(over.before, recorded) : recorded);
  };

  useFrame((dt) => {
    if (!run) return;
    const speed = run.how === "sample" ? SAMPLE_SPEED : slow ? 0.5 : 1;
    for (let due = clock.take(dt, speed); due > 0 && !run.session.done; due--) {
      run.session.step(wheel.turn ?? 0);
      mover.moved(run.session.drive.rover.pose);
    }
    if (run.session.done) return finished(run);
    const laps = (run.before?.count ?? 0) + run.session.lapsDone;
    if (run.how === "hand" && laps > kept) {
      setKept(laps);
      const part = lapsTake(run.session, wanted.way, { id: wanted.id, by: "hand", stamp: "draft" });
      onDraft(run.before ? joined(run.before, part) : part);
    }
    redraw();
  }, driving && onScreen);

  // The keys belong to the picture while it has the focus. When it loses it, the rover waits.
  const lost = (event: React.FocusEvent) => {
    if ((event.relatedTarget as HTMLElement | null)?.closest?.("[data-teach-hands]") || wheel.sliding) return;
    wheel.clear();
    if (byHand && driving) setPaused(true);
  };
  const steered = () => {
    if (!run && !take && wheel.turn !== null) begin("hand");
    else if (byHand && paused && wheel.turn !== null) carryOn();
    else redraw();
  };

  // Leaving the step's part of the page with a key down must not leave the rover turning.
  useEffect(() => () => wheel.clear(), [wheel]);

  // The nearest wall of what is already written down: a recording, finished or not, or the laps this run carries on from.
  const written = run ? run.before : (take ?? draft);
  const nearBefore = useMemo(() => (written ? nearness([written]).nearest : null), [written]);
  const shown = session ?? null;
  const pose = shown ? (mover.at(clock.share) ?? shown.drive.rover.pose) : corridor.route.start;
  const touches = shown ? shown.touches : [];
  const last = touches[touches.length - 1];
  const justTouched = shown !== null && last !== undefined && shown.drive.time - last.at < TOUCH_SHOWN;
  const wrongWay = shown !== null && byHand && Math.abs(shown.drive.heading) > WRONG_WAY;
  const examples = shown ? shown.examples.count + (run?.before ? exampleCount(run.before) : 0) : take ? exampleCount(take) : draft ? exampleCount(draft) : 0;
  const laps = shown ? lapsBefore + shown.lapsDone : (take?.count ?? draft?.count ?? 0);
  const lapNow = Math.min(wanted.laps, laps + 1);
  const nearest = shown ? nearestOf(shown, nearBefore) : nearBefore;
  const round = wanted.way === "clockwise" ? "clockwise" : "anticlockwise";

  const status: StageStatus | null = shown
    ? justTouched
      ? { tone: "red", text: "Touched: 30 cm back" }
      : wrongWay
        ? { tone: "red", text: `Turn round: the laps go ${round}` }
        : paused
          ? { tone: "ink", text: "Paused" }
          : { tone: "accent", text: byHand ? `Lap ${lapNow} of ${wanted.laps}` : `Sample driver, lap ${lapNow} of ${wanted.laps}` }
    : take
      ? { tone: "green", text: `${plural(take.count, "lap")} recorded` }
      : null;

  const poor = take !== null && take.by === "hand" && take.touches > take.count;

  return (
    <div ref={frame} className="scroll-mb-32 scroll-mt-24" data-teach="drive" data-teach-state={shown ? (paused ? "paused" : run?.how) : take ? "recorded" : "waiting"}>
      <Stage
        title={title ?? (wanted.way === "clockwise" ? `${corridor.title}, clockwise` : corridor.title)}
        status={status}
        aspect={ASPECT.wide}
        aspectMobile={ASPECT.phone}
        caption={caption}
        controlColumns={1}
        readouts={
          <Readouts>
            <Readout label="Laps" value={`${laps} of ${wanted.laps}`} />
            <Readout label="Examples" value={count(examples)} tone="cyan" />
            <Readout label="Nearest wall" value={nearest === null ? "–" : cm(nearest)} unit={nearest === null ? undefined : "cm"} />
          </Readouts>
        }
        controls={
          shown ? (
            byHand ? (
              <>
                <SteerSlider wheel={wheel} turn={0} steered={steered} onBlur={lost} />
                <Buttons>
                  {paused ? (
                    <Button variant="primary" onClick={carryOn} data-teach-carry-on>
                      <Play aria-hidden className="size-4 fill-current" strokeWidth={2.5} /> Carry on
                    </Button>
                  ) : (
                    // The press must not take the focus from the picture, or the rover would pause and carry on at once.
                    <Button onPointerDown={(event) => event.preventDefault()} onClick={() => setPaused(true)} data-teach-pause>
                      <Pause aria-hidden className="size-4" strokeWidth={2.5} /> Pause
                    </Button>
                  )}
                  {paused && (
                    <Button variant="ghost" onClick={() => begin("hand")} data-teach-restart>
                      <RotateCcw aria-hidden className="size-4" strokeWidth={2.5} /> {lapsBefore > 0 || kept > 0 ? "This lap again" : "Start again"}
                    </Button>
                  )}
                  {paused && sample && (
                    <Button variant="ghost" onClick={() => begin("sample")} data-teach-sample>
                      <Users aria-hidden className="size-4" strokeWidth={2.5} /> Use the sample driving
                    </Button>
                  )}
                  <span onPointerDown={(event) => event.preventDefault()}>
                    <Switch checked={slow} onChange={setSlow} label="Half speed" />
                  </span>
                </Buttons>
                {touches.length >= 3 && !slow && <Message live={false}>{plural(touches.length, "touch", "touches")} so far. Half speed gives you twice as long to steer.</Message>}
              </>
            ) : (
              <Buttons>
                <Button variant="primary" onClick={() => run && skip(run, finished)} data-teach-skip>
                  <FastForward aria-hidden className="size-4 fill-current" strokeWidth={2.5} /> Skip to the end
                </Button>
                <Message>A modelled driver steers for the middle, shown {SAMPLE_SPEED} times as fast.</Message>
              </Buttons>
            )
          ) : (
            <>
              {asked ? (
                <Message tone="warning">{undoes}</Message>
              ) : take ? (
                <Message tone={poor ? "warning" : "plain"}>
                  {poor ? (
                    <>
                      You touched a wall {take.touches} times. A network copies what it is shown, so this one may touch walls too. Drive again at half speed, or use the sample driving.
                    </>
                  ) : (
                    <>
                      <b className="tabular font-bold text-ink">{count(exampleCount(take))} examples</b> from {take.by === "sample" ? "the sample driver's" : "your"} {plural(take.count, "lap")}
                      {take.way === "clockwise" ? " clockwise" : ""}.
                      {take.touches > 0 && ` ${take.touches === 1 ? "One touch" : `${take.touches} touches`}: the second before each was left out.`}
                    </>
                  )}
                </Message>
              ) : (
                <SteerHint>{draft ? `${plural(draft.count, "lap")} of ${wanted.laps} kept.` : "The rover keeps a steady speed; only the steering is yours."}</SteerHint>
              )}
              {asked && (
                <Buttons>
                  <Button variant="primary" onClick={() => setAsked(null)}>
                    Keep these laps
                  </Button>
                  <Button onClick={() => begin(asked)} data-teach-drive-anyway>
                    {asked === "hand" ? "Drive new ones" : "Use the sample driving"}
                  </Button>
                </Buttons>
              )}
              {!asked && (<Buttons>
                {take && next && (
                  <Button variant="primary" onClick={next.go} data-teach-next>
                    {next.label} <ArrowRight aria-hidden className="size-4" strokeWidth={2.5} />
                  </Button>
                )}
                <Button variant={take ? "secondary" : "primary"} onClick={() => begin("hand")} data-teach-drive>
                  {take ? <RotateCcw aria-hidden className="size-4" strokeWidth={2.5} /> : <Play aria-hidden className="size-4 fill-current" strokeWidth={2.5} />}
                  {take ? "Drive again" : draft ? `Carry on with lap ${draft.count + 1}` : "Start driving"}
                </Button>
                {sample && take?.by !== "sample" && (
                  <Button onClick={() => begin("sample")} data-teach-sample>
                    <Users aria-hidden className="size-4" strokeWidth={2.5} /> Use the sample driving
                  </Button>
                )}
                {back}
              </Buttons>)}
            </>
          )
        }
      >
        <div
          ref={picture}
          tabIndex={0}
          role="group"
          aria-label={`The corridor. While it has the focus, the left and right arrow keys, or A and D, steer the rover.`}
          data-teach-hands=""
          data-teach-picture=""
          onKeyDown={(event) => {
            if (keyDown(wheel, event)) steered();
          }}
          onKeyUp={(event) => keyUp(wheel, event)}
          onBlur={lost}
          className="absolute inset-0 outline-none after:pointer-events-none after:absolute after:inset-0 after:border-[3px] after:border-transparent focus:after:border-accent"
        >
          <CorridorPicture corridor={corridor} label={`${corridor.title} seen from above. ${shown ? `Lap ${lapNow} of ${wanted.laps}.` : take ? `${plural(take.count, "lap")} recorded.` : "The rover is at the start."}`}>
            {under.map((one) => (
              <TakeTrail key={one.stamp} trail={one.trail} tone="green" opacity={0.22} width={2.5} />
            ))}
            {!shown && take && <TakeTrail trail={take.trail} tone="green" opacity={0.7} width={3} />}
            {!take && draft && !shown && <TakeTrail trail={draft.trail} tone="green" opacity={0.7} width={3} />}
            {run?.before && <TakeTrail trail={run.before.trail} tone="green" opacity={0.7} width={3} />}
            {shown && (
              <g opacity={0.85}>
                <Stretches stretches={shown.trail.stretches} />
              </g>
            )}
            {shown?.drive.seen && byHand && <Beams pose={pose} seen={shown.drive.seen} />}
            {touches.map((touch, i) => (
              <TouchDot key={i} at={touch} world={corridor.world} />
            ))}
            <RoverAt pose={pose} touching={justTouched} />
          </CorridorPicture>
        </div>
      </Stage>
    </div>
  );
}

/** Drive the rest at once. */
function skip(run: Run, finished: (run: Run) => void): void {
  run.session.finish();
  finished(run);
}

function nearestOf(session: LapSession, before: number | null): number | null {
  let nearest = before ?? Infinity;
  for (const near of session.examples.near) if (near < nearest) nearest = near;
  return Number.isFinite(nearest) ? nearest : null;
}
