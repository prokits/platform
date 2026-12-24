"use client";

import { Check } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useState } from "react";
import { useGate } from "@/components/lesson";
import { poseAt, readings, sensorSpots, steering } from "@/components/robot/line-zoom/model";
import { Dot, Label, Path, Readout, Readouts, RoverGlyph, Stage, World, useFrame, useReducedMotion, useWorld } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { type Pose, stepUnicycle } from "@/lib/sim";
import { FLOOR, MAX_TURN, ORDER, PLACES, TAPE, TURN_STEP, chooseSample, clearAnswers, keepAnswer, signed, useAnswers } from "./answers";

/** What the green line shows: this long at this speed, with the turn held. */
const AHEAD = 0.5;
const SPEED = 0.25;
/** Tall enough for a rover driving on, wide enough for the hardest turn from the furthest place, m. */
const VIEW = { x: [-0.205, 0.205] as [number, number], y: [-0.1, 0.215] as [number, number] };
const ASPECT = 0.41 / 0.315;

const where = (mm: number) => (mm === 0 ? "centred" : `${Math.abs(mm)} mm ${mm > 0 ? "right" : "left"}`);
const turnText = (turn: number) => (turn === 0 ? "0 rad/s, straight on" : `${Math.abs(turn).toFixed(1)} rad/s ${turn > 0 ? "left" : "right"}`);

/**
 * Steps 3 and 4, first half: the rover is set down beside the tape at nine places, and the learner says how hard to turn
 * at each. What the bar reads comes from the simulator's floor sensors. The answers go to `answers.ts`.
 */
export function SteerAtSpots() {
  const answers = useAnswers();
  const gate = useGate({ hint: "Steer at all nine places to continue." });
  const still = useReducedMotion();
  /** Where the learner has gone, as a position in ORDER. Null: the first place with no answer yet. */
  const [chosen, setChosen] = useState<number | null>(null);
  const [draft, setDraft] = useState<number | null>(null);
  /** An answer being driven after it was kept, and for how long so far, s. */
  const [drive, setDrive] = useState<{ turn: number; t: number; next: number } | null>(null);

  const open = ORDER.findIndex((i) => answers.turns[i] === null);
  const at = chosen ?? Math.max(0, open);
  const place = PLACES[ORDER[at]];
  const stored = answers.turns[ORDER[at]];
  const turn = draft ?? stored ?? 0;
  const done = answers.count === PLACES.length;

  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);

  const go = (to: number) => {
    setDrive(null);
    setDraft(null);
    setChosen(to);
  };

  useFrame((dt) => {
    if (!drive) return;
    const t = drive.t + dt;
    if (t >= AHEAD) go(drive.next);
    else setDrive({ ...drive, t });
  }, drive !== null);

  /** Keep the answer, let the rover drive it, and set it down at the next place that has none. */
  const keep = () => {
    if (drive) return;
    const fresh = !answers.sample && (stored === null || turn !== stored);
    if (fresh) keepAnswer(ORDER[at], turn);
    const after = ORDER.map((_, n) => (at + 1 + n) % ORDER.length);
    const empty = after.find((n) => n !== at && answers.turns[ORDER[n]] === null);
    // The last answer: stay, so the learner sees it drive and can go on.
    const next = empty ?? (fresh ? at : after[0]);
    if (fresh && !still) {
      setChosen(at);
      setDraft(turn);
      setDrive({ turn, t: 0, next });
    } else go(next);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.repeat) return;
    event.preventDefault();
    keep();
  };

  const start = poseAt(place.mm / 1000, 0);
  const pose = drive ? stepUnicycle(start, SPEED, drive.turn, drive.t) : start;
  const line = readings(FLOOR, pose);
  const error = drive ? steering(line) : place.error;

  return (
    <Stage
      title="Beside the tape"
      status={done ? { tone: "green", text: answers.sample ? "Sample answers" : "9 of 9 answered" } : { tone: "ink", text: `${answers.count} of 9 answered` }}
      onReset={() => {
        clearAnswers();
        setDrive(null);
        setDraft(null);
        setChosen(0);
      }}
      aspect={ASPECT}
      aspectMobile={ASPECT}
      readouts={
        <Readouts>
          <Readout label="Rover is" value={where(place.mm)} />
          <Readout label="Reading" value={signed(error, 2)} tone="cyan" code="line_error()" />
        </Readouts>
      }
      controlColumns={1}
      controls={
        <>
          <div onKeyDown={onKey}>
            <Slider
              label="Your turn"
              // The knob goes the way the rover turns: left of the middle is a left turn, which is a positive one.
              value={-turn + 0}
              onChange={(value) => {
                setDrive(null);
                setChosen(at);
                setDraft(Math.round(-value * 10) / 10 + 0);
              }}
              min={-MAX_TURN}
              max={MAX_TURN}
              step={TURN_STEP}
              origin={0}
              tone="green"
              disabled={answers.sample}
              format={(value) => turnText(Math.round(-value * 10) / 10 + 0)}
            />
            <div aria-hidden className="flex justify-between text-xs font-semibold text-ink-3">
              <span>Left</span>
              <span>Right</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
            <Button variant={done ? "secondary" : "primary"} onClick={keep} data-steer-keep>
              {answers.sample || (stored !== null && turn === stored) ? "Next place" : stored === null ? "Keep this answer" : "Change this answer"}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setDrive(null);
                setDraft(null);
                if (answers.sample) setChosen(null);
                chooseSample(!answers.sample);
              }}
              data-steer-sample
            >
              {answers.sample ? (answers.own ? "Use my own answers" : "Steer it myself") : "Use the sample answers"}
            </Button>
          </div>
          <div className="grid grid-cols-9 gap-1.5 sm:max-w-[26rem]" role="group" aria-label="The nine places">
            {ORDER.map((i, n) => {
              const given = answers.turns[i];
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => go(n)}
                  aria-current={n === at ? "step" : undefined}
                  aria-label={`Place ${n + 1}, ${given === null ? "no answer yet" : `answered: ${turnText(given)}`}`}
                  className={cn(
                    "tabular inline-flex h-9 items-center justify-center rounded-sm text-sm font-bold transition-transform duration-150 ease-out active:scale-[0.95]",
                    given === null ? "bg-sunken text-ink-3" : "bg-green-soft text-green",
                    n === at && "ring-2 ring-ink",
                  )}
                >
                  {given === null ? n + 1 : <Check aria-hidden className="size-4" strokeWidth={3} />}
                </button>
              );
            })}
          </div>
        </>
      }
    >
      <World
        view={VIEW}
        padding={0}
        grid={0.02}
        scaleBar={false}
        label={`The rover from above, facing up along a strip of dark tape. ${place.mm === 0 ? "It is centred on the tape" : `Its middle is ${where(place.mm)} of the tape's middle`}. Its left floor sensor reads ${line[0].toFixed(2)} and its right one ${line[line.length - 1].toFixed(2)}. A green line shows where it goes in the next half second: ${turnText(turn)}.`}
      >
        <Tape />
        <Ahead start={start} turn={turn} faint={drive !== null} />
        <WindowedRover pose={pose} />
        <Way start={start} turn={turn} />
        <OuterSensors pose={pose} line={line} />
      </World>
    </Stage>
  );
}

/** The tape, running up the picture and off both ends of it. */
function Tape() {
  const w = useWorld();
  // The thin edge keeps the tape apart from the floor in the dark theme, where both are nearly black.
  return <rect x={w.x(-TAPE / 2)} y={-4} width={w.s(TAPE)} height={w.height + 8} fill="var(--tape)" stroke="var(--line-strong)" strokeWidth={2} />;
}

/** Where the rover ends up if it holds this turn for the next 0.5 s. */
function Ahead({ start, turn, faint }: { start: Pose; turn: number; faint: boolean }) {
  return <RoverGlyph pose={stepUnicycle(start, SPEED, turn, AHEAD)} ghost tone="green" opacity={faint ? 0.35 : 0.9} />;
}

/** The way its middle takes to get there. */
function Way({ start, turn }: { start: Pose; turn: number }) {
  const points = Array.from({ length: 26 }, (_, i) => stepUnicycle(start, SPEED, turn, (AHEAD * i) / 25));
  const end = points[points.length - 1];
  return (
    <g>
      <Path points={points} tone="bg" width={9} />
      <Path points={points} tone="green" width={5} />
      <Dot at={end} r={8} tone="bg" />
      <Dot at={end} r={6} tone="green" />
    </g>
  );
}

/** Half the width of the window in the rover's nose, and how far ahead of its middle the window starts and ends, m. */
const WINDOW = { half: 0.042, from: 0.0655, to: 0.0885 };

/** The course's rover with a window in its nose, so that the floor under its sensors can be seen. */
function WindowedRover({ pose }: { pose: Pose }) {
  const w = useWorld();
  const id = useId();
  const turn = `translate(${w.x(pose.x)} ${w.y(pose.y)}) rotate(${(-pose.theta * 180) / Math.PI})`;
  const pane = { x: w.s(WINDOW.from), y: -w.s(WINDOW.half), width: w.s(WINDOW.to - WINDOW.from), height: w.s(2 * WINDOW.half), rx: w.s(0.009) };
  return (
    <g>
      <mask id={id} maskUnits="userSpaceOnUse" x={0} y={-w.height} width={w.width} height={w.height * 3}>
        <rect y={-w.height} width={w.width} height={w.height * 3} fill="white" />
        <rect {...pane} transform={turn} fill="black" />
      </mask>
      <g mask={`url(#${id})`}>
        <RoverGlyph pose={pose} />
      </g>
      <rect {...pane} transform={turn} fill="none" stroke="var(--accent-edge)" strokeWidth={3} />
    </g>
  );
}

/** The two outer floor sensors, each a spot filled with the floor it sees, with its reading beside the rover's nose. */
function OuterSensors({ pose, line }: { pose: Pose; line: number[] }) {
  const w = useWorld();
  const spots = sensorSpots(pose);
  const r = w.s(0.0075);
  return (
    <g>
      {[0, spots.length - 1].map((i) => {
        const p = w.p(spots[i]);
        return (
          <g key={i}>
            <Label at={spots[i]} dx={(i === 0 ? -1 : 1) * w.s(0.02)} dy={-w.s(0.012)} anchor={i === 0 ? "end" : "start"} tone="ink">
              {line[i].toFixed(2)}
            </Label>
            <circle cx={p.x} cy={p.y} r={r} fill={`color-mix(in oklab, var(--mat) ${Math.round(line[i] * 100)}%, var(--tape))`} stroke="var(--cyan)" strokeWidth={3} />
          </g>
        );
      })}
    </g>
  );
}
