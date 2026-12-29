/*
   0..299   Type the pipeline. All three processes start before either pipe fills.
 300..719   grep passes a batch of rows to cut, which keeps the timestamps.
 720..1139  Pause cut. The first pipe fills and grep blocks in write.
1140..1619  cut resumes. head prints three timestamps and closes its input.
1620..2099  Two more writes, two SIGPIPEs, first cut then grep.
*/
import { interpolate, useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CallToken,
  CaptionBand,
  Cord,
  cordPoint,
  enter,
  FileCard,
  Kernel,
  Lettering,
  MachineRoom,
  NameLabel,
  Pipe,
  ProcessBlock,
  ramp,
  room,
  show,
  SignalFlag,
  Solid,
  Terminal,
} from "../../kit";
import cues from "./captions.json";

const command = "grep gale 2026-12-08.csv | cut -d, -f1 | head -n 3";
const stages = ["grep", "cut", "head"];
const pids = [903, 904, 905];
// Output verified against lab/out/data/readings.
const output = [
  "2026-12-08T12:58:50Z",
  "2026-12-08T13:00:20Z",
  "2026-12-08T13:01:50Z",
];
const xs = [150, 805, 1460];
const y = 464;
const source = { x: 127, y: 265 };
const input = { x: 85, y: y + 28 };
const screen = { x: 1782, y: 106 };
const stdout = { x: 1833, y: y + 87 };

// A train represents a batch. The first bead stops at the outlet until a read.
function batch(incoming: number, outgoing: number, count: number) {
  return Array.from(
    { length: count },
    (_, i) => 1 - i / (count - 1) - 2 * (1 - incoming) + 2 * outgoing,
  ).filter((t) => t >= 0 && t <= 1);
}

function Data({
  a,
  b,
  t,
  sag,
}: {
  a: typeof source;
  b: typeof source;
  t: number;
  sag: number;
}) {
  const { x, y } = cordPoint(a, b, t, sag);
  return t <= 0 || t >= 1 ? null : (
    <g transform={`translate(${x} ${y})`}>
      <Solid
        face={room.panelCyan}
        edge={room.cyan}
        shape={<circle r={21} />}
        depth={6}
        shadow={4}
      />
    </g>
  );
}

function PipeGauge({
  x,
  label,
  closed,
}: {
  x: number;
  label: string;
  closed: boolean;
}) {
  return (
    <g transform={`translate(${x} 626)`}>
      <rect width={254} height={143} rx={24} fill={room.wallEdge} />
      <Lettering x={127} y={42} size={40} colour={room.panelInk}>
        64 KiB
      </Lettering>
      <Lettering
        x={127}
        y={99}
        size={41}
        colour={closed ? room.panelInk : room.panelCyan}
        style="title"
      >
        {label}
      </Lettering>
    </g>
  );
}

function Interrupted({ x, f, start }: { x: number; f: number; start: number }) {
  const flight = ramp(f, start + 50, start + 95);
  return (
    <>
      <CallToken
        text="write(1)"
        x={x + 27}
        y={661}
        progress={show(f, start, start + 50, 12)}
      />
      <SignalFlag
        signal="SIGPIPE"
        x={x + 35}
        y={641 - (x === 150 ? 281 : 317) * flight}
        progress={show(f, start + 50, start + 160, 14)}
      />
    </>
  );
}

function Pipeline() {
  const f = useCurrentFrame();
  const start = enter(f, 121, 20);
  const head = ramp(f, 1460, 1500),
    cut = ramp(f, 1751, 1781),
    grep = ramp(f, 1985, 2015);
  const firstBatch = batch(ramp(f, 390, 446), ramp(f, 489, 542), 2);
  const held = batch(ramp(f, 729, 858), ramp(f, 1144, 1191), 3);
  const throughput = batch(ramp(f, 1221, 1259), 0, 2);
  const first = [...firstBatch, ...held, ...throughput];
  const second = batch(ramp(f, 588, 650), ramp(f, 1295, 1338), 3);
  const read = show(f, 177, 393);
  const waiting = show(f, 906, 1155);
  const printed = f >= 1401;
  const ended = f >= 2056;
  return (
    <MachineRoom title="A shell pipeline">
      <Kernel x={78} y={577} width={1764} height={246}>
        <Lettering
          x={882}
          y={221}
          colour={room.panelInk}
          size={38}
          style="title"
        >
          Kernel
        </Lettering>
      </Kernel>
      <g opacity={start}>
        <FileCard x={107} y={195} width={402} height={122} fold={54}>
          <NameLabel x={-22} y={70} left name="2026-12-08.csv" size={36} />
        </FileCard>
        <Cord a={source} b={input} sag={16} progress={1 - grep} />
        <Data a={source} b={input} t={ramp(f, 310, 355)} sag={16} />
        <Cord a={stdout} b={screen} sag={-8} progress={1 - head} />
        <Data a={stdout} b={screen} t={ramp(f, 1369, 1401)} sag={-8} />
        <g opacity={1 - grep}>
          <Pipe
            x={528}
            y={520}
            width={209}
            beads={first.map((t) => 0.08 + 0.84 * t)}
            beadWidth={49}
            closed={cut}
          />
          <PipeGauge
            x={504}
            label={
              cut
                ? "Closed"
                : waiting > 0
                  ? "Full"
                  : first.length
                    ? "In use"
                    : "Empty"
            }
            closed={!!cut}
          />
        </g>
        <g opacity={1 - cut}>
          <Pipe
            x={1183}
            y={520}
            width={209}
            beads={second.map((t) => 0.04 + 0.92 * t)}
            closed={head}
          />
          <PipeGauge
            x={1159}
            label={head ? "Closed" : second.length ? "In use" : "Empty"}
            closed={!!head}
          />
        </g>
        <Interrupted x={805} f={f} start={1621} />
        <Interrupted x={150} f={f} start={1855} />
        {stages.map((name, i) => (
          <ProcessBlock
            key={name}
            x={xs[i]}
            y={y}
            name={name}
            pid={pids[i]}
            size={40}
            active={
              i === 0
                ? f < 910 || f >= 1144
                : i === 1
                  ? (f >= 489 && f < 720) || f >= 1144
                  : f >= 1295
            }
            tabs={[
              { fd: 0, side: "left", row: 1 },
              ...(i === 0 ? [{ fd: 3, side: "left" as const, row: 0 }] : []),
            ]}
            progress={1 - [grep, cut, head][i]}
          />
        ))}
        <CallToken x={845} y={661} text="read(0)" progress={read} />
        <CallToken
          x={1500}
          y={661}
          text="read(0)"
          progress={show(f, 177, 596)}
        />
        <CallToken x={177} y={661} text="write(1)" progress={waiting} />
      </g>
      <Terminal
        x={565}
        y={25}
        width={1280}
        size={38}
        command={command}
        typed={interpolate(f, [4, 90], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })}
        output={ended ? [...output, "$"] : printed ? output : []}
      />
      <CaptionBand
        frame={f}
        cues={cues}
        code={["grep", "cut", "head", "write", "read", "SIGPIPE"]}
      />
    </MachineRoom>
  );
}
export default {
  component: Pipeline,
  durationInFrames: 2100,
  poster: 842,
} satisfies Film;
