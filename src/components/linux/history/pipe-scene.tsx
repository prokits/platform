"use client";

import { Pause, Play, StepForward } from "lucide-react";
import { useRef, useState } from "react";
import { Stage, useFrame } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { Block, Process, Slab, Words } from "./scene";

/** PIPSIZ in the Fourth Edition's dmr/pipe.c, in bytes, and what each program moves at a time here. F-U43 */
const PIPSIZ = 4096;
const CHUNK = 512;
/** What the writer has to say before it exits. Two and a half pipes, so that it has to wait and the reader sees the end. */
const TOTAL = 20 * CHUNK;
const STEPS_PER_SECOND = 2.2;

type Quicker = "writer" | "reader";
type Pipe = {
  /** `i_size1`: how far the writer has got. */
  size: number;
  /** `f_offset[1]` of the reading end. */
  offset: number;
  written: number;
  writer: "running" | "asleep" | "gone";
  reader: "running" | "asleep" | "gone";
  turn: number;
  /** What the last step did, and the line of the kernel that did it. */
  who: "writer" | "reader";
  line: string;
  said: string;
};

/** One call of `writep`, or as much of it as gets done before it sleeps. */
function write(p: Pipe): Pipe {
  const now = { ...p, turn: p.turn + 1, who: "writer" as const };
  if (p.written === TOTAL) {
    return { ...now, writer: "gone", reader: "running", line: "closef(fp);", said: "The writer has written everything and ends. The kernel closes its end of the pipe." };
  }
  if (p.size === PIPSIZ) return { ...now, writer: "asleep", line: "sleep(ip+1, PPIPE);", said: "The pipe is full. The writer cannot write any more, so the kernel lets it sleep." };
  const woke = p.reader === "asleep";
  return {
    ...now,
    size: p.size + CHUNK,
    written: p.written + CHUNK,
    reader: "running",
    line: woke ? "wakeup(ip+2);" : "writei(ip);",
    said: woke ? `The writer puts ${CHUNK} bytes into the pipe, and the kernel wakes the reader.` : `The writer puts ${CHUNK} more bytes into the pipe.`,
  };
}

/** One call of `readp`. */
function read(p: Pipe): Pipe {
  const now = { ...p, turn: p.turn + 1, who: "reader" as const };
  if (p.offset < p.size) return { ...now, offset: p.offset + CHUNK, line: "readi(ip);", said: `The reader takes the next ${CHUNK} bytes out of the pipe.` };
  if (p.writer === "gone") return { ...now, reader: "gone", line: "return;", said: "The pipe is empty and the writer has ended. The reader gets 0 bytes, so it knows that nothing more will come." };
  const waiting = p.writer === "asleep";
  return {
    ...now,
    size: 0,
    offset: 0,
    writer: "running",
    reader: "asleep",
    line: waiting ? "wakeup(ip+1);" : "sleep(ip+2, PPIPE);",
    said: waiting ? "The reader has read everything. The kernel empties the pipe, wakes the writer, and lets the reader sleep." : "There is nothing to read yet, so the kernel lets the reader sleep.",
  };
}

/** The quicker program gets three steps to the other's one. A program that sleeps gets none. */
function step(p: Pipe, quicker: Quicker): Pipe {
  if (p.reader === "gone") return p;
  const turn = p.turn % 4 === 3 ? (quicker === "writer" ? "reader" : "writer") : quicker;
  const who = p[turn] === "running" ? turn : turn === "writer" ? "reader" : "writer";
  return who === "writer" ? write(p) : read(p);
}

const EMPTY: Pipe = { size: 0, offset: 0, written: 0, writer: "running", reader: "running", turn: 0, who: "writer", line: "pipe()", said: "The shell has created a pipe and has started both programs." };
const after = (steps: number, quicker: Quicker) => Array.from({ length: steps }).reduce<Pipe>((p) => step(p, quicker), EMPTY);
/** It opens with the pipe filling up and some of it read. */
const START = after(9, "writer");

const TUBE = { x: 120, y: 268, w: 400, h: 56 };

/** Two programs and the pipe between them, by the rules of the 1973 kernel. */
export function PipeScene() {
  const [quicker, setQuicker] = useState<Quicker>("writer");
  const [pipe, setPipe] = useState(START);
  const [running, setRunning] = useState(false);
  const owed = useRef(0);
  const over = pipe.reader === "gone";

  useFrame((dt) => {
    owed.current += dt * STEPS_PER_SECOND;
    if (owed.current < 1) return;
    owed.current = 0;
    const next = step(pipe, quicker);
    setPipe(next);
    if (next.reader === "gone") setRunning(false);
  }, running);

  const begin = over ? EMPTY : pipe;
  const cell = TUBE.w / (PIPSIZ / CHUNK);

  return (
    <Stage
      title="A pipe, 1973"
      aspect={640 / 400}
      aspectMobile={640 / 400}
      onReset={() => {
        setRunning(false);
        setPipe(START);
      }}
      controlColumns={1}
      controls={
        <div className="flex flex-col gap-4">
          <div className="min-h-18 rounded-lg bg-sunken px-4 py-3 sm:min-h-0">
            <p className="font-mono text-sm font-semibold">
              <span className={cn("mr-2.5 rounded-xs px-1.5 py-0.5", pipe.who === "writer" ? "bg-accent-soft text-accent" : "bg-cyan-soft text-cyan")}>{pipe.line === "pipe()" ? "shell" : pipe.writer === "gone" && pipe.who === "writer" ? "exit" : pipe.who === "writer" ? "writep" : "readp"}</span>
              {pipe.line}
            </p>
            <p className="mt-1.5 min-h-16 text-[0.9375rem] leading-snug text-ink-2 sm:min-h-11">{pipe.said}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              onClick={() => {
                setPipe(begin);
                setRunning((on) => !on);
              }}
            >
              {running ? <Pause className="size-4" strokeWidth={2.5} aria-hidden /> : <Play className="size-4" strokeWidth={2.5} aria-hidden />}
              {running ? "Pause" : over ? "Run again" : "Run"}
            </Button>
            <Button
              onClick={() => {
                setRunning(false);
                setPipe(over ? EMPTY : step(pipe, quicker));
              }}
            >
              <StepForward className="size-4" strokeWidth={2.5} aria-hidden />
              One step
            </Button>
            <div className="flex items-center gap-2.5 sm:ml-auto">
              <span className="text-sm font-semibold text-ink-2">Faster program</span>
              <Segmented
                aria-label="Which program is faster"
                value={quicker}
                onChange={setQuicker}
                options={[
                  { value: "writer", label: "Writer" },
                  { value: "reader", label: "Reader" },
                ]}
              />
            </div>
          </div>
        </div>
      }
      caption={`This is how the pipe worked in the Fourth Edition of Unix. It has room for ${PIPSIZ.toLocaleString("en")} bytes. In this scene, each step moves ${CHUNK} bytes, and the faster program gets three turns while the other one gets one.`}
    >
      <svg viewBox="0 0 640 400" className="block size-full" role="img" aria-label={`A pipe in the kernel holds ${pipe.size - pipe.offset} bytes that wait to be read. The writer is ${pipe.writer}, the reader is ${pipe.reader}.`}>
        <Slab x={30} y={196} w={580} h={172} />
        <Words lines={["The kernel"]} x={320} y={232} size={20} fill="var(--mat)" />

        <Program name="ls" x={66} state={pipe.writer} calls="write" active={pipe.who === "writer"} />
        <Program name="pr" x={394} state={pipe.reader} calls="read" active={pipe.who === "reader"} />

        {/* the hose: from the writer down into the pipe, and up to the reader */}
        {["M151 150 V296 H172", "M479 150 V296 H458"].map((d) => (
          <g key={d} fill="none" strokeLinejoin="round">
            <path d={d} stroke="var(--panel-line)" strokeWidth={28} />
            <path d={d} stroke="var(--panel)" strokeWidth={22} />
          </g>
        ))}
        <Block x={TUBE.x} y={TUBE.y} w={TUBE.w} h={TUBE.h} r={16} depth={7} shadow={false} face="var(--panel)" edge="var(--panel-line)" />
        {Array.from({ length: PIPSIZ / CHUNK }, (_, i) => {
          const at = i * CHUNK;
          const waiting = at >= pipe.offset && at < pipe.size;
          const done = at < pipe.offset;
          return (
            <rect
              key={i}
              x={TUBE.x + i * cell + 6}
              y={TUBE.y + 9}
              width={cell - 12}
              height={TUBE.h - 18}
              rx={8}
              className="transition-[fill,opacity] duration-150"
              fill={waiting ? "var(--panel-cyan)" : "var(--panel-line)"}
              opacity={waiting ? 1 : done ? 0.75 : 0.35}
            />
          );
        })}
        <Words lines={[`${(pipe.size - pipe.offset).toLocaleString("en")} bytes waiting`]} x={320} y={347} size={19} fill="var(--mat)" />
      </svg>
    </Stage>
  );
}

function Program({ name, x, state, calls, active }: { name: string; x: number; state: Pipe["writer"]; calls: string; active: boolean }) {
  const asleep = state !== "running";
  const ink = active && !asleep ? "var(--on-accent)" : "var(--ink)";
  return (
    <g>
      {asleep ? (
        <Block x={x} y={44} w={180} h={112} face="var(--mat)" edge="var(--mat-edge)" />
      ) : (
        <Process x={x} y={36} w={180} h={120} tone={active ? "studied" : "other"} name={[]}>
          {null}
        </Process>
      )}
      <Words lines={[name]} x={x + 90} y={76} size={32} fill={asleep ? "var(--ink-3)" : ink} mono />
      <Words lines={[state === "gone" ? "finished" : asleep ? `asleep in ${calls}` : "running"]} x={x + 90} y={116} size={20} fill={asleep ? "var(--ink-3)" : ink} weight={600} />
    </g>
  );
}
