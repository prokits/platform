"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { useGate } from "@/components/lesson";
import { Block, Words } from "@/components/linux/history/scene";
import { Stage } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/cn";
import { exchange, thinks } from "./exchange";

const start = { behind: 200, there: 40, back: 40 };
const goals = {
  slow: "Both ways take 100 ms or more, and the offset is right",
  wrong: "The offset is wrong by 50 ms",
};
type Goal = keyof typeof goals;

// gull sends when its clock says 20 seconds past the minute.
const clock = (ms: number) => (20 + ms / 1000).toFixed(3);
const signed = (ms: number) => `${ms < 0 ? "−" : ms > 0 ? "+" : ""}${Math.abs(ms)} ms`;
const gullX = 98;
const serverX = 262;
const top = 74;
const y = (ms: number) => top + ms * 0.5;

function Message({ from, to, label, above }: { from: [number, number]; to: [number, number]; label: string; above: boolean }) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  // Clear of the line even where that is steep.
  const gap = Math.abs((y2 - y1) / (x2 - x1)) * 24;
  const turn = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2 - Math.sign(x2 - x1) * 9} y2={y2 - ((y2 - y1) / Math.abs(x2 - x1)) * 9} stroke="var(--ink-2)" strokeWidth={3} />
      <path d="M-5 0L-17 -6V6Z" fill="var(--ink-2)" transform={`translate(${x2} ${y2}) rotate(${turn})`} />
      <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 + (above ? -8 - gap : 18 + gap)} textAnchor="middle" fontSize={13} fontWeight={700} fill="var(--ink-2)" stroke="var(--stage)" strokeWidth={4} paintOrder="stroke" className="tabular">
        {label}
      </text>
    </g>
  );
}

function Moment({ n, at, side, ms }: { n: number; at: number; side: "gull" | "server"; ms: number }) {
  const gull = side === "gull";
  return (
    <g>
      <circle cx={gull ? gullX : serverX} cy={at} r={5} fill={gull ? "var(--accent)" : "var(--ink)"} stroke="var(--stage)" strokeWidth={2} />
      <text x={gull ? gullX - 12 : serverX + 12} y={at + 5} textAnchor={gull ? "end" : "start"} fontSize={14} fontWeight={700} fill={gull ? "var(--accent-ink)" : "var(--ink)"} className="tabular">
        <tspan fontWeight={500}>{`T${n} `}</tspan>
        {clock(ms)}
      </text>
    </g>
  );
}

export function NtpExchange() {
  const [{ behind, there, back }, setWays] = useState(start);
  const [found, setFound] = useState<Record<Goal, boolean>>({ slow: false, wrong: false });
  const gate = useGate({ hint: "Under the picture there are two goals. Reach both of them to continue." });
  const { times, out, home, delay, offset, error } = exchange(behind, there, back);

  function change(next: Partial<typeof start>) {
    const ways = { behind, there, back, ...next };
    const result = exchange(ways.behind, ways.there, ways.back);
    setWays(ways);
    setFound((was) => ({
      slow: was.slow || (ways.there >= 100 && ways.back >= 100 && result.error === 0),
      wrong: was.wrong || Math.abs(result.error) === 50,
    }));
  }

  const done = found.slow && found.wrong;
  useEffect(() => {
    if (done) gate.pass();
  }, [done, gate]);

  // Where the four moments are in the picture: down is later, for both computers alike.
  const at = [0, there, there + thinks, there + thinks + back].map(y);
  const really = behind === 0 ? "right" : `${Math.abs(behind)} ms ${behind > 0 ? "behind" : "ahead"}`;
  const verdict = error === 0 ? "The offset is right" : `The offset is ${Math.abs(error)} ms too ${error > 0 ? "large" : "small"}`;
  const working = [
    { name: "Way there", sum: "T2 − T1", value: signed(out) },
    { name: "Way back", sum: "T4 − T3", value: signed(home) },
    { name: "Delay", sum: "both ways together", value: signed(delay) },
    { name: "Offset", sum: "half of the difference", value: signed(offset) },
  ];

  return (
    <Stage
      title="NTP"
      status={{ tone: error === 0 ? "green" : "red", text: verdict }}
      aspect="auto"
      onReset={() => change(start)}
      controlColumns={1}
      controls={
        <>
          <Slider label="The clock of gull is behind by" min={-300} max={300} step={10} origin={0} tone="accent" unit="ms" value={behind} onChange={(v) => change({ behind: v })} />
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <Slider label="The way there takes" min={10} max={150} step={10} unit="ms" value={there} onChange={(v) => change({ there: v })} />
            <Slider label="The way back takes" min={10} max={150} step={10} unit="ms" value={back} onChange={(v) => change({ back: v })} />
          </div>
          <ul className="flex flex-wrap gap-2 text-sm font-semibold" aria-label="Goals">
            {(Object.keys(goals) as Goal[]).map((goal) => (
              <li key={goal} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1", found[goal] ? "bg-green-soft text-green" : "bg-sunken text-ink-2")}>
                {found[goal] && <Check className="size-4 shrink-0" strokeWidth={2.75} aria-hidden />}
                {goals[goal]}
                {found[goal] && <span className="sr-only">: reached</span>}
              </li>
            ))}
          </ul>
        </>
      }
      caption={`Time runs from top to bottom. Each number is the time in seconds on the clock of that computer. The server needs ${thinks} ms for its answer.`}
    >
      <div className="@container">
        <div className="grid @min-[36rem]:grid-cols-[1fr_15rem]">
          <svg
            viewBox="0 0 360 256"
            className="mx-auto block w-full max-w-[26rem] py-2"
            role="img"
            aria-label={`gull sends the question at ${clock(times[0])}. It arrives at the server at ${clock(times[1])}, and the server sends its answer at ${clock(times[2])}. The answer arrives at gull at ${clock(times[3])}, on the clock of gull. The clock of gull is ${really}.`}
          >
            <line x1={gullX} y1={40} x2={gullX} y2={248} stroke="var(--accent)" strokeWidth={3} />
            <line x1={serverX} y1={40} x2={serverX} y2={248} stroke="var(--ink-3)" strokeWidth={3} />
            <Block x={28} y={6} w={140} h={40} r={10} depth={5} face="var(--accent)" edge="var(--accent-edge)" />
            <Words lines={["gull", really]} x={98} y={18} size={14} fill="var(--on-accent)" />
            <Block x={192} y={6} w={140} h={40} r={10} depth={5} face="var(--raised)" edge="var(--line-strong)" />
            <Words lines={["Time server", "right"]} x={262} y={18} size={14} fill="var(--ink)" />
            <Message from={[gullX, at[0]]} to={[serverX, at[1]]} label={`${there} ms`} above />
            <Message from={[serverX, at[2]]} to={[gullX, at[3]]} label={`${back} ms`} above={false} />
            <Moment n={1} side="gull" at={at[0]} ms={times[0]} />
            <Moment n={2} side="server" at={at[1]} ms={times[1]} />
            <Moment n={3} side="server" at={at[2]} ms={times[2]} />
            <Moment n={4} side="gull" at={at[3]} ms={times[3]} />
          </svg>
          <div className="border-t-2 border-line bg-surface px-4 py-3 text-sm @min-[36rem]:border-t-0 @min-[36rem]:border-l-2">
            <p className="mb-2 font-bold">What gull calculates</p>
            <dl className="grid gap-y-1.5">
              {working.map(({ name, sum, value }, i) => (
                <div key={name} className={cn("flex items-baseline gap-2", i === 2 && "border-t border-line pt-1.5")}>
                  <dt className="min-w-0 flex-1">
                    <span className="font-semibold">{name}</span> <span className="tabular text-ink-3">{sum}</span>
                  </dt>
                  <dd className={cn("tabular shrink-0 font-bold", name === "Offset" && "text-violet")}>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </Stage>
  );
}
