/*
   0..209   cat waits in read. A press of h sends 0x68.
 210..509   The line discipline stores h and echoes a copy over ttyS0.
 510..809   Type u, erase it and type i in the kernel's line buffer.
 810..1079  Enter supplies the newline. The read returns the whole line.
1080..1349  cat writes it to the terminal again through descriptor 1.
1350..1679  The interrupt character produces SIGINT and cat exits.
1680..2069  Bash disables kernel editing and echo. Readline draws l.
2070..2249  Compare the serial terminal with a pseudo-terminal over SSH.
*/
import { useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CaptionBand,
  Cord,
  cordPoint,
  enter,
  Kernel,
  Lettering,
  MachineRoom,
  ramp,
  room,
  Solid,
  Terminal,
  type Point,
} from "../../kit";
import {
  Console,
  Keyboard,
  Machine,
  buffer,
  display,
  fd0,
  outPort,
  readPort,
  serial,
  writePort,
} from "./console";
import cues from "./captions.json";

const bufferCentre = { x: 908, y: 724 };

// The time along each path is independent of its direction.
function wire(t: number): Point {
  return t < 0.35
    ? cordPoint(display, serial, t / 0.35, 0)
    : t < 0.7
      ? cordPoint(serial, buffer, (t - 0.35) / 0.35, 12)
      : cordPoint(buffer, bufferCentre, (t - 0.7) / 0.3, 0);
}
function input(t: number) {
  if (t < 0.4) return cordPoint(bufferCentre, writePort, t / 0.4, 0);
  if (t < 0.53) return cordPoint(writePort, readPort, (t - 0.4) / 0.13, 0);
  return cordPoint(readPort, fd0, (t - 0.53) / 0.47, 23);
}
function output(t: number) {
  return t < 0.5
    ? cordPoint(outPort, writePort, t * 2, 25)
    : cordPoint(writePort, bufferCentre, t * 2 - 1, 0);
}

function Byte({ text, x, y }: { text: string } & Point) {
  const width = Math.max(82, 48 + text.length * 27);
  return (
    <g transform={`translate(${x} ${y})`}>
      <Solid
        face={room.panelCyan}
        edge={room.cyan}
        depth={7}
        shadow={6}
        shape={
          <rect x={-width / 2} y={-35} width={width} height={70} rx={23} />
        }
      />
      <Lettering x={0} y={-1} size={45}>
        {text}
      </Lettering>
    </g>
  );
}

function Traffic({ f }: { f: number }) {
  const travel = (
    a: number,
    b: number,
    text: string,
    path: (t: number) => Point,
    reverse = false,
  ) => {
    const t = ramp(f, a, b);
    if (f < a || f >= b) return null;
    return <Byte text={text} {...path(reverse ? 1 - t : t)} />;
  };
  // The first byte pauses on the serial cable while its value is on screen.
  return (
    <>
      {f >= 132 && f < 325 && (
        <Byte
          text="0x68"
          {...wire(0.175 * ramp(f, 132, 175) + 0.825 * ramp(f, 210, 325))}
        />
      )}
      {travel(360, 454, "h", wire, true)}
      {travel(562, 592, "u", wire)}
      {travel(592, 622, "u", wire, true)}
      {travel(674, 685, "0x7f", wire)}
      {travel(685, 705, "⌫", wire, true)}
      {travel(751, 766, "i", wire)}
      {travel(766, 786, "i", wire, true)}
      {travel(871, 909, "\\n", wire)}
      {travel(963, 1026, "hi\\n", input)}
      {travel(1116, 1193, "hi\\n", output)}
      {travel(1193, 1284, "hi\\n", wire, true)}
      {travel(1405, 1442, "0x03", (t) => wire(t * 0.7))}
      {travel(1442, 1471, "^C", (t) => wire(t * 0.7), true)}
      {travel(1817, 1880, "l", wire)}
      {travel(1880, 1930, "l", input)}
      {travel(1961, 1992, "l", output)}
      {travel(1992, 2031, "l", wire, true)}
    </>
  );
}

function TwoTerminals({ f }: { f: number }) {
  return (
    <>
      <Lettering
        x={1815}
        y={82}
        align="end"
        size={46}
        style="body"
        colour={room.secondary}
      >
        Serial and SSH terminals
      </Lettering>
      <Kernel x={96} y={510} width={1728} height={312} />
      {[false, true].map((ssh) => (
        <g
          key={String(ssh)}
          transform={`translate(${ssh ? 1000 : 145} 0)`}
          opacity={ssh ? enter(f, 2070, 24) : 1}
        >
          <Terminal
            x={0}
            y={243}
            width={763}
            prompt="learner@gull:~$"
            command={ssh ? "" : "l"}
            size={46}
            cursor
          />
          <Cord a={{ x: 158, y: 354 }} b={{ x: 158, y: 654 }} sag={0} />
          <Solid
            face={room.bg}
            edge={room.matEdge}
            shape={<rect x={0} y={586} width={315} height={135} rx={30} />}
          />
          <Lettering x={157} y={653} size={42}>
            {ssh ? "/dev/pts/0" : "ttyS0"}
          </Lettering>
          <Cord a={{ x: 301, y: 653 }} b={{ x: 435, y: 653 }} sag={25} />
          <Solid
            face={room.crateTape}
            edge={room.crateEdge}
            shape={<rect x={414} y={556} width={349} height={195} rx={32} />}
          />
          <Lettering x={588} y={612} style="title" size={41}>
            Line discipline
          </Lettering>
          <Lettering x={588} y={684} style="body" size={38}>
            Echo off, edit off
          </Lettering>
        </g>
      ))}
    </>
  );
}

function Keypress() {
  const f = useCurrentFrame();
  return (
    <MachineRoom title="A keypress, end to end">
      {f < 2070 ? (
        <>
          <Lettering
            x={1815}
            y={82}
            align="end"
            size={46}
            style="body"
            colour={room.secondary}
          >
            Canonical mode {f < 1697 ? "on" : "off"}
          </Lettering>
          <Keyboard f={f} />
          <Machine f={f}>
            <Traffic f={f} />
          </Machine>
          <Console f={f} />
        </>
      ) : (
        <TwoTerminals f={f} />
      )}
      <CaptionBand
        frame={f}
        cues={cues}
        code={["cat", "h", "i", "u", "hi", "l", "SIGINT", "0x03"]}
      />
    </MachineRoom>
  );
}
export default {
  component: Keypress,
  durationInFrames: 2250,
  poster: 491,
} satisfies Film;
