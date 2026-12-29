import type { ReactNode } from "react";
import {
  CallToken,
  Cord,
  enter,
  Kernel,
  Lettering,
  ProcessBlock,
  ramp,
  room,
  show,
  SignalFlag,
  Socket,
  Solid,
  Terminal,
} from "../../kit";

export const display = { x: 302, y: 506 };
export const serial = { x: 340, y: 628 };
export const buffer = { x: 619, y: 717 };
export const readPort = { x: 1201, y: 630 };
export const writePort = { x: 1201, y: 722 };
export const fd0 = { x: 1364, y: 388 };
export const outPort = { x: 1364, y: 447 };
const prompt = "learner@gull:~$";

const keys: [number, string][] = [
  [80, "h"],
  [516, "u"],
  [662, "Backspace"],
  [739, "i"],
  [820, "Enter"],
  [1356, "Ctrl+C"],
  [1773, "l"],
];

export function Keyboard({ f }: { f: number }) {
  const [at, key] = keys.filter(([a]) => a <= f).at(-1) ?? keys[0];
  const width = Math.max(145, key.length * 30 + 78);
  const pressed = show(f, at, at + 16, 6);
  return (
    <g transform={`translate(${1079 - width / 2} ${265 + pressed * 12})`}>
      <Solid
        shape={<rect width={width} height={121} rx={23} />}
        face={room.bg}
        edge={room.matEdge}
        depth={18 - pressed * 12}
        shadow={10}
      />

      <Lettering
        x={width / 2}
        y={59}
        colour={room.ink}
        size={key.length === 1 ? 67 : 50}
      >
        {key}
      </Lettering>
    </g>
  );
}

export function Console({ f }: { f: number }) {
  const echo =
    f < 454 ? "" : f < 622 ? "h" : f < 705 ? "hu" : f < 786 ? "h" : "hi";
  const output = [
    echo,
    f >= 1284 ? "hi" : "",
    f >= 1471 ? "^C" : "",
    f >= 1697 ? prompt + (f >= 2031 ? " l" : " ") : "",
  ];
  const cursorRow = f < 909 ? 1 : f < 1284 ? 2 : f < 1697 ? 3 : 4;
  return (
    <Terminal
      x={105}
      y={190}
      width={694}
      prompt={prompt}
      command="cat"
      size={40}
      output={output}
      cursor={f < 1471 || f >= 1697}
      cursorRow={cursorRow}
    />
  );
}

function Switch({ x, label, off }: { x: number; label: string; off: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <Lettering x={0} y={105} style="title" size={39} align="start">
        {label}
      </Lettering>
      <rect
        x={111}
        y={81}
        width={107}
        height={52}
        rx={26}
        fill={off < 0.5 ? room.green : room.secondary}
      />
      <circle cx={191 - 54 * off} cy={107} r={20} fill={room.bg} />
    </g>
  );
}

function Discipline({ f }: { f: number }) {
  const off = ramp(f, 1680, 1714);
  const line =
    f < 325
      ? ""
      : f < 592
        ? "h"
        : f < 685
          ? "hu"
          : f < 766
            ? "h"
            : f < 909
              ? "hi"
              : f < 963
                ? "hi\\n"
                : "";
  return (
    <g transform="translate(592 539)">
      <Solid
        face={room.crateTape}
        edge={room.crateEdge}
        shape={<rect width={633} height={251} rx={36} />}
        depth={16}
      />
      <Lettering x={317} y={42} style="title" size={47}>
        Line discipline
      </Lettering>
      <Switch x={68} label="Echo" off={off} />
      <Switch x={347} label="Edit" off={off} />
      <rect x={65} y={145} width={503} height={85} rx={20} fill={room.panel} />
      <Lettering x={316} y={185} size={52} colour={room.panelCyan}>
        {line}
      </Lettering>
    </g>
  );
}

export function Machine({ f, children }: { f: number; children: ReactNode }) {
  const bash = f >= 1629;
  // Readline redraws at the prompt on stderr. cat writes to stdout.
  const outFd = bash ? 2 : 1;
  const visible = 1 - ramp(f, 1579, 1597) + enter(f, 1629, 19);
  const sending = ramp(f, 1501, 1546);
  const waiting =
    f < 963 ||
    (f >= 1314 && f < 1597) ||
    (bash && f >= 1697 && f < 1880) ||
    f >= 2031;
  return (
    <>
      <Kernel x={96} y={510} width={1728} height={312}>
        <Lettering
          x={381}
          y={51}
          style="title"
          size={42}
          colour={room.panelInk}
        >
          Kernel
        </Lettering>
      </Kernel>
      <Solid
        face={room.bg}
        edge={room.matEdge}
        shape={<rect x={147} y={591} width={310} height={190} rx={31} />}
      />
      <Lettering x={275} y={721} size={49}>
        ttyS0
      </Lettering>
      <Discipline f={f} />
      <Cord a={display} b={serial} sag={0} />
      <Cord a={serial} b={buffer} sag={12} />
      <Socket {...serial} />
      <Socket {...buffer} />
      <g opacity={visible}>
        <rect
          x={1241}
          y={497}
          width={132}
          height={40}
          rx={20}
          fill={room.wallEdge}
        />
        <Cord a={readPort} b={fd0} sag={23} />
        <Cord a={writePort} b={outPort} sag={25} />
        <Socket {...readPort} />
        <Socket {...writePort} />
        {children}
        <SignalFlag
          signal="SIGINT"
          x={1234 + 238 * sending}
          y={425 - 230 * sending}
          progress={show(f, 1501, 1597)}
        />
        <ProcessBlock
          name={bash ? "bash" : "cat"}
          pid={bash ? 812 : 846}
          active={!waiting}
          x={1430}
          y={360}
          tabs={[
            { fd: 0, row: 0, side: "left" },
            { fd: outFd, row: 1, side: "left" },
            { fd: bash ? 1 : 2, row: 2, side: "right" },
          ]}
        />
        <g transform="translate(1585 0)">
          <Lettering
            x={0}
            y={625}
            style="title"
            colour={room.panelInk}
            size={46}
          >
            {waiting ? "Asleep" : "Awake"}
          </Lettering>
          {f < 1026 ||
          (f >= 1314 && f < 1597) ||
          (f >= 1697 && f < 1930) ||
          f >= 2031 ? (
            <CallToken x={-116} y={674} text="read(0)" />
          ) : (f >= 1080 && f < 1284) ||
            (f >= 1961 && f < 2031) ||
            (bash && f < 1697) ? (
            <CallToken x={-128} y={674} text={bash ? "write(2)" : "write(1)"} />
          ) : null}
        </g>
      </g>
    </>
  );
}
