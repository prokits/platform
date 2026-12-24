"use client";

import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Readout, Readouts, Stage, World, useFrame, useReducedMotion } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { BenchLive } from "@/components/robot/arm-explorer/live";
import { HandPath } from "@/components/robot/arm-explorer/art";
import { useOnScreen } from "@/components/robot/use-on-screen";
import { BENCH_ARM, type ArmPart, type Bench, handOf } from "@/lib/sim/bench-arm";
import { armIk, armRun, sortItems, type ArmRun } from "@/lib/sim/bench-programs";
import { BenchSim, type BenchFrame } from "@/lib/sim/bench-sim";

const TABLE = BENCH_ARM.table.y;
const tallBox = [
  { kind: "box" as const, x: 0.2 },
  { kind: "tall box" as const, x: 0.265 },
];

/** Chapter 9's runs: what to build and what the program does with it. */
const PROGRAMS = {
  sort: { label: "Sort ten", make: () => new BenchSim("sorting-bench", { feed: { seed: 1 } }), run: (sim: BenchSim, run: ArmRun) => void sortItems(sim, run) },
  bottle: { label: "With a bottle", make: () => new BenchSim("sorting-bench", { feed: { seed: 1, bottle: 4 } }), run: (sim: BenchSim, run: ArmRun) => void sortItems(sim, run) },
  drop: { label: "Let go too soon", make: () => new BenchSim("sorting-bench", { feed: { seed: 1 } }), run: (sim: BenchSim, run: ArmRun) => void sortItems(sim, run, { place: "set", count: 3 }) },
  joint: {
    label: "Tall box, joint move",
    make: () => new BenchSim({ start: armIk(0.2, 0.15, -1)!, items: tallBox }),
    run: (_: BenchSim, run: ArmRun) => {
      run.sleep(0.5);
      run.moveJoints(armIk(0.2, -0.04, -1)!);
      run.sleep(1);
    },
  },
  straight: {
    label: "Tall box, straight",
    make: () => new BenchSim({ start: armIk(0.2, 0.15, -1)!, items: tallBox }),
    run: (_: BenchSim, run: ArmRun) => {
      run.sleep(0.5);
      run.moveStraight(0.2, -0.04, -1, 0.1);
      run.sleep(1);
    },
  },
  heavy: {
    label: "2 N carried out",
    make: () => new BenchSim({ start: armIk(0.2, 0.05, -1)!, holding: "package" }),
    run: (_: BenchSim, run: ArmRun) => {
      run.sleep(0.5);
      run.moveStraight(0.34, 0.05, -1, 0.1);
      run.sleep(1.5);
    },
  },
  squirt: {
    label: "Bottle, low grip",
    make: () => new BenchSim({ items: [{ kind: "bottle", colour: "blue", x: 0.24 }] }),
    run: (_: BenchSim, run: ArmRun) => {
      run.pick(0.24, TABLE);
      run.sleep(1.5);
    },
  },
} satisfies Record<string, { label: string; make: () => BenchSim; run: (sim: BenchSim, run: ArmRun) => void }>;

type Name = keyof typeof PROGRAMS;
type Recording = { bench: Bench; frames: BenchFrame[]; notes: { t: number; text: string }[]; touches: { t: number; part: ArmPart }[]; dt: number };

const DT = 0.01;
const naming = (item: { kind: string; colour: string }) => (item.kind === "package" ? "package" : `${item.colour} ${item.kind}`);

function record(name: Name): Recording {
  const sim = PROGRAMS[name].make();
  const frames: BenchFrame[] = [sim.frame()];
  const run = armRun(sim, { dt: DT, limit: 120, onStep: (s) => frames.push(s.frame()) });
  PROGRAMS[name].run(sim, run);
  run.sleep(1);
  const notes: Recording["notes"] = [];
  const touches: Recording["touches"] = [];
  for (const event of sim.events) {
    if (event.type === "note") notes.push({ t: event.t, text: event.text });
    if (event.type === "contact") touches.push({ t: event.t, part: event.part });
  }
  return { bench: sim.bench, frames, notes, touches, dt: DT };
}

const VIEW = { x: [-0.47, 0.47] as [number, number], y: [-0.17, 0.37] as [number, number] };

/** Plays one of chapter 9's programs on the live arm bench, with a scrub bar. For looking at the simulator and its picture. */
export function ArmSimPlayer({ initial = "sort" }: { initial?: Name }) {
  const [name, setName] = useState<Name>(initial);
  const [kept, setKept] = useState(() => ({ name: initial, recording: record(initial) }));
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<"1" | "2" | "4">("2");
  const [frame, onScreen] = useOnScreen();
  const reduced = useReducedMotion();
  if (kept.name !== name) setKept({ name, recording: record(name) });
  // For scripted checks of this page: jump to a moment of a program.
  useEffect(() => {
    const seek = (event: Event) => {
      const detail = (event as CustomEvent<{ name?: Name; time: number }>).detail;
      if (detail.name && detail.name in PROGRAMS) setName(detail.name);
      setPlaying(false);
      setTime(detail.time);
    };
    window.addEventListener("arm-sim:seek", seek);
    return () => window.removeEventListener("arm-sim:seek", seek);
  }, []);

  const { bench, frames, notes, touches, dt } = kept.recording;
  const end = (frames.length - 1) * dt;
  useFrame(
    (elapsed) => {
      setTime((now) => {
        const next = Math.min(end, now + elapsed * Number(speed));
        if (next >= end) setPlaying(false);
        return next;
      });
    },
    playing && onScreen,
  );

  const index = Math.min(frames.length - 1, Math.max(0, Math.round(time / dt)));
  const now = frames[index];
  const path = [];
  for (let i = Math.max(0, index - 150); i <= index; i += 3) path.push(handOf(frames[i].q));
  const touching = touches.filter((touch) => touch.t <= now.t + 1e-9 && touch.t > now.t - 0.6).map((touch) => touch.part);
  const said = notes.filter((note) => note.t <= now.t + 1e-9);
  const held = now.items.find((item) => item.id === now.held);
  const choose = (next: Name) => {
    setName(next);
    setTime(0);
    setPlaying(false);
  };
  const toggle = () => {
    if (reduced) {
      // With reduced motion, show the end of the run instead of playing it.
      setTime(end);
      return;
    }
    if (time >= end) setTime(0);
    setPlaying((on) => !on);
  };

  return (
    <div ref={frame} data-arm-sim={name} data-arm-sim-time={now.t.toFixed(2)}>
      <div className="mb-3 overflow-x-auto">
        <Segmented value={name} onChange={choose} options={(Object.keys(PROGRAMS) as Name[]).map((key) => ({ value: key, label: PROGRAMS[key].label }))} size="sm" className="w-max whitespace-nowrap" aria-label="Program" />
      </div>
      <Stage
        title={bench.title}
        status={touching.length > 0 ? { tone: "red", text: "Touching" } : time >= end ? { tone: "ink", text: "Run over" } : null}
        aspect={1.74}
        aspectMobile={1.5}
        controlColumns={1}
        onReset={time > 0 ? () => choose(name) : undefined}
        readouts={
          <Readouts>
            <Readout label="Time" value={now.t.toFixed(2)} unit="s" />
            <Readout label="Holding" value={held ? naming(held) : "nothing"} />
            {bench.tray && <Readout label="Sorted" value={String(now.sorted)} tone={now.sorted > 0 ? "green" : undefined} />}
            {bench.tray && <Readout label="Dropped" value={String(now.dropped + now.wrong)} tone={now.dropped + now.wrong > 0 ? "red" : undefined} />}
            <Readout label="Touches" value={String(touches.filter((touch) => touch.t <= now.t + 1e-9).length)} tone={touching.length > 0 ? "red" : undefined} />
          </Readouts>
        }
        controls={
          <div className="flex flex-wrap items-center gap-3 sm:col-span-full">
            <Button variant="primary" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
              {playing ? <Pause size={16} aria-hidden /> : time >= end ? <RotateCcw size={16} aria-hidden /> : <Play size={16} aria-hidden />}
              {playing ? "Pause" : time >= end ? "Play again" : "Play"}
            </Button>
            <Slider
              className="min-w-[180px] flex-1"
              aria-label="Time in the run"
              value={Number(time.toFixed(2))}
              onChange={(value) => {
                setPlaying(false);
                setTime(value);
              }}
              min={0}
              max={Number(end.toFixed(2))}
              step={0.01}
              format={(value) => `${value.toFixed(1)} of ${end.toFixed(1)} s`}
            />
            <Segmented value={speed} onChange={setSpeed} options={[{ value: "1", label: "1×" }, { value: "2", label: "2×" }, { value: "4", label: "4×" }]} size="sm" aria-label="Speed" />
          </div>
        }
      >
        <World view={VIEW} grid={false} scaleBar={false} padding={8} label={`The arm bench at ${now.t.toFixed(1)} s. ${held ? `The fingers hold the ${naming(held)}.` : "The fingers hold nothing."}`}>
          <BenchLive bench={bench} frame={now} touching={touching} />
          <HandPath points={path} />
        </World>
      </Stage>
      {said.length > 0 && (
        <ul className="mt-3 space-y-1 font-mono text-sm text-ink-2" data-arm-sim-notes>
          {said.map((note, i) => (
            <li key={i}>
              <span className="text-ink-3">{note.t.toFixed(2)}</span> {note.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
