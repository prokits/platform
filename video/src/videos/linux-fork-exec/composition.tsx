/*
    0..179   Type ls /etc/station at the shell prompt.
  180..509   Fork a second bash, then follow its three cords to the same tty.
  510..839   Compare the two fork results. The parent sleeps in wait.
  840..1169  Roll just the child's program and memory. Hold on its PID and tabs.
 1170..1469  Follow stdout to the terminal. The child exits and leaves status 0.
 1470..1799  Hold the zombie, collect its status and return to the prompt.
*/
import { Easing, useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CallToken,
  CaptionBand,
  Kernel,
  Lettering,
  MachineRoom,
  ProcessBlock,
  ramp,
  room,
  show,
  Terminal,
  ZombieEntry,
} from "../../kit";
import cues from "./captions.json";

const parent = 560;
const child = 1360;
const top = 390;
const scale = 1.4;
const tabs = [0, 1, 2].map((fd) => ({ fd, side: "left" as const, row: fd }));

// Route the two looms round the outside, leaving the middle clear for fork.
function Leads({
  right = false,
  progress = 1,
  write = 0,
}: {
  right?: boolean;
  progress?: number;
  write?: number;
}) {
  return (
    <g transform={right ? "translate(1920 0) scale(-1 1)" : undefined}>
      {tabs.map(({ fd }) => {
        const y = top + scale * (28 + fd * 59);
        const x = 146 - fd * 32;
        const rail = 249 - fd * 31;
        const end = 678 - fd * 32;
        const d = `M210 ${y}H${x + 28}q-28 0 -28 -28V${rail + 28}q0 -28 28 -28H${end - 28}q28 0 28 -28V110`;
        return (
          <g key={fd} fill="none" strokeWidth={17} strokeLinecap="round">
            <g strokeDasharray={`${progress} 2`}>
              <path
                d={d}
                pathLength={1}
                stroke={room.shadow}
                transform="translate(0 9)"
              />
              <path
                d={d}
                pathLength={1}
                stroke={room.wallEdge}
                transform="translate(0 4)"
              />
              <path d={d} pathLength={1} stroke={room.cyan} />
            </g>
            {fd === 1 && write > 0 && write < 1 && (
              <path
                d={d}
                pathLength={1}
                stroke={room.panelCyan}
                strokeWidth={33}
                strokeDasharray="0.045 2"
                strokeDashoffset={-write}
              />
            )}
          </g>
        );
      })}
    </g>
  );
}

function Block({
  x,
  original,
  f,
}: {
  x: number;
  original: boolean;
  f: number;
}) {
  const asleep = original && f >= 741 && f < 1620;
  return (
    <g transform={`translate(${x - 280} ${top}) scale(${scale})`}>
      <ProcessBlock
        x={0}
        y={0}
        width={400}
        size={52}
        name="bash"
        pid={original ? 526 : 709}
        tabs={original ? tabs : undefined}
        active={!asleep}
        image={
          original ? {} : { replaceWith: "ls", progress: ramp(f, 922, 967) }
        }
      >
        {asleep && (
          <g fill={room.ink} transform="translate(0 -5)">
            <rect x={105} y={141} width={9} height={27} rx={3} />
            <rect x={119} y={141} width={9} height={27} rx={3} />
          </g>
        )}
        <Lettering
          x={asleep ? 220 : 200}
          y={148}
          size={34}
          style="title"
          colour={asleep ? room.ink : room.bg}
        >
          {asleep ? "Sleeping" : original ? "Parent" : "Child"}
        </Lettering>
      </ProcessBlock>
    </g>
  );
}

function Call({
  x,
  text,
  progress,
  result = false,
}: {
  x: number;
  text: string;
  progress: number;
  result?: boolean;
}) {
  return (
    <g
      opacity={progress}
      transform={`translate(${x} ${739 + (result ? 1 : -1) * 64 * (1 - progress)}) scale(1.3)`}
    >
      <CallToken
        x={-32 - text.length * 12}
        y={-44}
        text={text}
        state={result ? "success" : "request"}
      />
    </g>
  );
}

function ForkExec() {
  const f = useCurrentFrame();
  const copy = ramp(f, 242, 296);
  const connected = ramp(f, 360, 423) * (1 - ramp(f, 1320, 1346));
  const write = ramp(f, 1183, 1248);
  const exit = ramp(f, 1376, 1418);
  const collect = ramp(f, 1620, 1660);
  const prompt = f >= 1736;
  const output = "api.d  station.conf";
  return (
    <MachineRoom title="Fork and exec">
      <Kernel x={64} y={546} width={1792} height={290}>
        <Lettering
          x={896}
          y={63}
          style="title"
          size={46}
          colour={room.panelInk}
        >
          Kernel
        </Lettering>
      </Kernel>
      <Leads />
      {connected > 0 && <Leads right progress={connected} write={write} />}
      <Lettering x={1615} y={80} size={50}>
        /dev/ttyS0
      </Lettering>
      <Terminal
        x={565}
        y={25}
        width={790}
        size={56}
        command="ls /etc/station"
        typed={ramp(f, 12, 100, Easing.linear)}
        output={prompt ? [output, "$ "] : write === 1 ? [output] : []}
        cursor={f < 116 || prompt}
        cursorRow={prompt ? 2 : 0}
      />
      <Call x={parent} text="fork" progress={show(f, 185, 510, 20)} />
      <Call
        x={parent}
        text="fork = 709"
        result
        progress={show(f, 510, 680, 18)}
      />
      <Call x={child} text="fork = 0" result progress={show(f, 562, 680, 18)} />
      {f < 1620 && <Call x={parent} text="wait" progress={ramp(f, 711, 741)} />}
      <Call x={child} text="exec" progress={show(f, 852, 1020, 21)} />
      <ZombieEntry
        x={child - 280}
        y={588}
        pid={709}
        progress={show(f, 1470, 1706, 16)}
      />
      <Call
        x={child + (parent - child) * collect}
        text="status 0"
        result
        progress={exit}
      />
      {copy > 0 && exit < 1 && (
        <svg width={1920} height={680} overflow="hidden">
          <g transform={`translate(0 ${380 * exit})`}>
            <Block
              x={parent + (child - parent) * copy}
              original={false}
              f={f}
            />
          </g>
        </svg>
      )}
      {/* Keep the copy behind the parent's memory, including the gaps between tiles. */}
      <rect x={280} y={300} width={560} height={90} fill={room.stage} />
      <Block x={parent} original f={f} />
      <CaptionBand
        frame={f}
        cues={cues}
        code={["bash", "ls", "fork", "wait", "exec", "709", "0", "1"]}
      />
    </MachineRoom>
  );
}

export default {
  component: ForkExec,
  durationInFrames: 1800,
  poster: 986,
} satisfies Film;
