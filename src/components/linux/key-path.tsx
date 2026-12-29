"use client";

import { useEffect, useRef, useState } from "react";
import { Stage } from "@/components/stage";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { Block, Process, Slab } from "./history/scene";
import { Gate, useReading } from "./room/shared";
import { settings } from "./room/queries";
import { initial, press, visibleBytes, type Frame, type Reader } from "./room/keypress";

const keys = ["h", "u", "i", "p", "t", "Backspace", "Tab", "Up", "Ctrl+C", "Ctrl+D", "Enter"];
const positions = { terminal: [55, 118], serial: [55, 144], discipline: [51, 179], process: [267, 122], echo: [55, 118] };
const tail = (s: string, length: number) => (s.length > length ? "…" + s.slice(1 - length) : s);

function Console({ frame }: { frame: Frame }) {
  const { screen, buffer, reader, read, stop, hex } = frame;
  const rows = screen
    .split("\n")
    .flatMap((line) => (line.startsWith("learner@gull:~$ ") && line.length > 20 ? [line.slice(0, 15), line.slice(16)] : [line]))
    .flatMap((line) => line.match(/.{1,20}/g) ?? [""])
    .slice(-4);
  const [x, y] = positions[stop];
  const cat = reader === "cat";
  return (
    <svg aria-hidden viewBox="0 0 340 250" className="mx-auto w-full max-w-[470px] text-[13px] font-bold">
      <Slab x={11} y={145} w={318} h={78} />
      <path d="M55 93V173Q55 195 87 195H247Q267 195 267 175V89" stroke="var(--panel-cyan)" strokeWidth={5} fill="none" />
      <Block x={11} y={15} w={182} h={89} face="var(--panel)" edge="var(--wall-edge)" r={11} depth={5}>
        {rows.map((row, i) => (
          <text className="font-mono" x={20} y={36 + 19 * i} key={i} fill={row.startsWith("learner@") ? "var(--panel-cyan)" : "var(--panel-ink)"}>
            {row}
            {i === rows.length - 1 && "▌"}
          </text>
        ))}
      </Block>
      <Process x={211} y={27} w={112} h={62} name={[reader]} tone="studied">
        <text x={267} y={52} textAnchor="middle" fill="var(--on-accent)" className="font-mono text-[17px]">
          {reader}
        </text>
        <text x={267} y={74} textAnchor="middle" fill="var(--on-accent)" className="font-mono">
          {tail(read, 12)}
        </text>
      </Process>
      <rect x={257} y={88} width={20} height={20} rx={5} fill="var(--panel)" />
      <text x={267} y={103} fill="var(--panel-ink)" textAnchor="middle">
        0
      </text>
      <text x={87} y={133} fill="var(--ink)" className="font-mono">
        /dev/ttyS0
      </text>
      <Block x={79} y={153} w={162} h={57} r={9} depth={4} face="var(--raised)" edge="var(--line-strong)">
        <text x={160} y={172} textAnchor="middle" fill="var(--ink)">
          Line discipline
        </text>
        <rect x={87} y={179} width={146} height={25} rx={6} fill="var(--panel)" />
        <text x={160} y={196} textAnchor="middle" className="font-mono" fill="var(--panel-cyan)">
          {cat ? tail(visibleBytes(buffer), 17) || "Empty buffer" : "Buffer off"}
        </text>
      </Block>
      <rect x={14} y={199} width={55} height={19} rx={7} fill="var(--panel)" />
      <text x={41} textAnchor="middle" y={213} fill="var(--panel-ink)">
        Kernel
      </text>
      {hex && (
        <g className="motion-safe:transition-transform motion-safe:duration-200" style={{ transform: `translate(${x}px,${y}px)` }}>
          <rect x={-27} y={-12} width={54} height={24} rx={8} fill={read === "SIGINT" ? "var(--orange)" : "var(--panel-cyan)"} />
          <text y={5} textAnchor="middle" className="font-mono" fill={read === "SIGINT" ? "var(--bg)" : "var(--panel)"}>
            {read === "SIGINT" ? read : hex}
          </text>
        </g>
      )}
    </svg>
  );
}

export function KeyPath({ start = "cat", gate = false }: { start?: Reader; gate?: boolean }) {
  const { ref, text } = useReading(settings);
  const [queue, setQueue] = useState(() => [initial(start)]);
  const [manual, setManual] = useState(false);
  const target = useRef<HTMLDivElement>(null);
  const frame = queue[0];
  const waiting = queue.length > 1;
  const reset = (reader: Reader) => setQueue([initial(reader)]);
  function next() {
    setQueue((q) => (q.length > 1 ? q.slice(1) : q));
  }
  useEffect(() => {
    if (manual || !waiting) return;
    const timer = window.setTimeout(next, queue.length > 6 ? 300 : 620);
    return () => window.clearTimeout(timer);
  }, [manual, waiting, queue.length]);
  function send(key: string) {
    setQueue((q) => {
      const frames = press(q[q.length - 1], key);
      if (!frames.length || q.length > 160) return q;
      return q.length > 1 ? q.concat(frames) : frames;
    });
  }
  function keycap(key: string) {
    return (
      <Button
        key={key}
        size="sm"
        disabled={frame.ended}
        className="px-0"
        variant={key === "Enter" ? "primary" : "secondary"}
        onClick={(e) => {
          send(key);
          if (e.detail) target.current?.focus({ preventScroll: true });
        }}
      >
        {key}
      </Button>
    );
  }
  // From gull at the prompt, stty -a -F /dev/ttyS0.
  const flags = (text ?? "isig -icanon -iexten -echo echoe echok").split(/\s+/);
  return (
    <div ref={ref} data-enter-passthrough>
      {gate && <Gate done={frame.delivered} hint="Type a word and press Enter. Follow it to the end." />}
      <Stage
        title="A keypress"
        aspect="auto"
        onReset={() => reset(frame.reader)}
        controlColumns={1}
        readouts={
          <div className="min-h-16 px-4 py-3 text-sm font-semibold" role="status">
            <span className="sr-only">
              {frame.hex}. Screen {frame.screen}. {frame.reader} {frame.read}. Buffer {frame.buffer || "empty"}.{" "}
            </span>
            {frame.note}
          </div>
        }
        controls={
          <div className="grid gap-2">
            <div className="grid grid-cols-[repeat(5,minmax(0,1fr))] gap-x-1.5 gap-y-2.5">
              <div className="col-span-5 grid grid-cols-[repeat(5,minmax(0,1fr))_2.6fr] gap-x-1.5">{keys.slice(0, 6).map(keycap)}</div>
              {keys.slice(6).map(keycap)}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1">
              <Switch label="One step at a time" checked={manual} onChange={setManual} />
              {manual && (
                <Button size="sm" onClick={next} disabled={!waiting}>
                  Next step
                </Button>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm">
              <strong>{text ? "On your machine now" : "Recorded at the bash prompt"}</strong>
              <span className="flex gap-3">
                {["icanon", "echo"].map((flag) => (
                  <span key={flag}>
                    <code>{flag}</code> <b className={flags.includes(flag) ? "text-green" : "text-ink-2"}>{flags.includes(flag) ? "on" : "off"}</b>
                  </span>
                ))}
              </span>
            </div>
          </div>
        }
        caption="Select the picture to type in the model. Press Escape to leave it. The settings below the keys come from gull."
      >
        <div className="flex justify-center pt-3">
          <Segmented<Reader>
            size="sm"
            aria-label="Who is reading?"
            value={frame.reader}
            onChange={reset}
            options={[
              { value: "cat", label: "cat is reading" },
              { value: "bash", label: "bash is at its prompt" },
            ]}
          />
        </div>
        <div
          ref={target}
          tabIndex={0}
          role="group"
          aria-label="Model terminal. Type here or use the keys below. Press Escape to leave."
          className="cursor-text rounded-md focus-visible:-outline-offset-4"
          onClick={(e) => e.currentTarget.focus()}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.currentTarget.blur();
              return;
            }
            if (e.metaKey || e.altKey || (e.key === "Tab" && (e.shiftKey || frame.ended))) return;
            const key = e.ctrlKey ? "Ctrl+" + e.key.toUpperCase() : e.key === "ArrowUp" ? "Up" : e.key;
            if (keys.includes(key) || /^[ -~]$/.test(key)) {
              e.preventDefault();
              e.stopPropagation();
              send(key);
            }
          }}
        >
          <Console frame={frame} />
        </div>
      </Stage>
    </div>
  );
}
