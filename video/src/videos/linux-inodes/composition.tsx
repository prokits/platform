/*
    0..299   Follow the directory entry to the inode, then to its disk blocks.
  300..659   Type ln, attach a second name and turn the link counter.
  660..959   Make room for a symbolic link with its own inode and path.
  960..1319  Unlink report.csv. The stored path no longer resolves.
 1320..1739  Bash opens fd 3. Remove the final hard link with the file open.
 1740..2099  Close fd 3. Release the inode and its blocks.
*/
import { interpolate, useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CaptionBand,
  Cord,
  Directory,
  Disk,
  enter,
  FileCard,
  InodeTag,
  Kernel,
  Lettering,
  MachineRoom,
  NameLabel,
  ProcessBlock,
  ramp,
  room,
  Socket,
  Terminal,
} from "../../kit";
import cues from "./captions.json";

const commands: [number, number, string][] = [
  [0, 1, ""],
  [310, 386, "ln report.csv backup.csv"],
  [667, 744, "ln -s report.csv latest.csv"],
  [970, 1016, "rm report.csv"],
  [1381, 1437, "exec 3<backup.csv"],
  [1540, 1587, "rm backup.csv"],
  [1750, 1788, "exec 3<&-"],
];

function Shell({ f }: { f: number }) {
  const [a, b, command] = commands.filter(([start]) => start <= f).at(-1)!;
  const typed = interpolate(f, [a, b], [0, 1], { extrapolateRight: "clamp" });
  return (
    <Terminal
      x={830}
      y={25}
      width={994}
      command={command}
      typed={typed}
      cursor={!command || typed < 1}
    />
  );
}

function Bash({ f }: { f: number }) {
  const presence = enter(f, 1320, 26);
  // The three standard streams return to the terminal along the right of the drive.
  return (
    <g opacity={presence}>
      <Kernel x={1325} y={749} width={495} height={78} />
      {[0, 1, 2].map((i) => {
        const x = 1832 + 18 * i,
          y = 646 + 59 * i;
        const d = `M1760 ${y}H${x - 20}Q${x} ${y} ${x} ${y - 20}V${130 - 18 * i}Q${x} ${110 - 18 * i} ${x - 20} ${110 - 18 * i}H1800`;
        return (
          <g key={i} fill="none" strokeWidth={11}>
            <path d={d} stroke={room.shadow} transform="translate(0 6)" />
            <path d={d} stroke={room.cyan} />
          </g>
        );
      })}
      <ProcessBlock
        x={1400}
        y={618}
        name="bash"
        pid={812}
        tabs={[
          {
            fd: 3,
            side: "left",
            row: 1,
            progress: enter(f, 1470) * (1 - ramp(f, 1848, 1858)),
          },
        ]}
      />
    </g>
  );
}

function Inodes() {
  const f = useCurrentFrame();
  const first = enter(f, 18, 22);
  const second = enter(f, 417, 16);
  const symbolic = enter(f, 837, 20);
  const removeFirst = ramp(f, 1048, 1090);
  const removeSecond = ramp(f, 1620, 1662);
  const broken = f >= 1069;
  const release = ramp(f, 1900, 1960);
  const lift = 112 * (1 - ramp(f, 775, 806));
  const cardY = 238 + lift;
  const eye = { x: 816, y: cardY + 155 };
  const diskY = cardY + 129;
  const allocated = enter(f, 215, 23) * (1 - release);
  const links = Number(f < 1069) + Number(f >= 462 && f < 1641);
  const turn = ramp(f, 453, 471) + removeFirst + removeSecond;
  const fd = ramp(f, 1485, 1510),
    close = ramp(f, 1820, 1858);
  return (
    <MachineRoom title="Names, inodes and blocks">
      <Bash f={f} />
      <Shell f={f} />
      <Directory x={105} y={253}>
        <NameLabel
          x={37}
          y={185}
          name="report.csv"
          progress={1 - removeFirst}
        />
        <NameLabel
          x={37}
          y={311}
          name="backup.csv"
          progress={second * (1 - removeSecond)}
        />
        <NameLabel
          x={37}
          y={437}
          name="latest.csv"
          broken={broken}
          progress={symbolic}
        />
      </Directory>
      <Disk
        x={1574}
        y={diskY}
        progress={enter(f, 160, 20)}
        blocks={[0, allocated, 0, allocated, allocated, 0, 0, allocated, 0]}
      />
      <g opacity={1 - release}>
        <FileCard x={819} y={cardY} progress={first}>
          <rect
            x={40}
            y={22}
            width={186}
            height={12}
            rx={8}
            fill={room.matEdge}
          />
          <rect
            x={40}
            y={48}
            width={114}
            height={12}
            rx={8}
            fill={room.matEdge}
          />
          <InodeTag x={-47} y={76} number={131379} links={links} turn={turn} />
        </FileCard>
        <Socket x={1201} y={cardY + 155} progress={first} />
        <Socket x={1403} y={diskY} progress={enter(f, 160, 20)} />
        <Cord
          a={{ x: 1201, y: cardY + 155 }}
          b={{ x: 1403, y: diskY }}
          progress={ramp(f, 181, 215)}
          sag={46}
        />
        <Cord
          a={{ x: 536, y: 438 + 18 * removeFirst }}
          b={eye}
          progress={ramp(f, 74, 123)}
          cut={removeFirst}
          recoil={7}
          sag={48}
        />
        <Cord
          a={{ x: 536, y: 564 + 18 * removeSecond }}
          b={eye}
          progress={ramp(f, 433, 462)}
          cut={removeSecond}
          sag={60}
        />
        <Cord
          a={{ x: 1338, y: 705 }}
          b={{ x: 1191, y: 505 }}
          progress={fd}
          cut={close}
          recoil={14}
          sag={31}
        />
        <Socket x={1191} y={505} progress={fd * (1 - close)} />
      </g>
      <FileCard x={819} y={596} fold={51} height={220} progress={symbolic}>
        <InodeTag x={-47} y={26} links={1} />
        <Lettering
          x={206}
          y={164}
          size={49}
          colour={broken ? room.red : room.ink}
        >
          report.csv
        </Lettering>
      </FileCard>
      <Cord
        a={{ x: 536, y: 690 }}
        b={{ x: 816, y: 665 }}
        progress={ramp(f, 857, 894)}
        sag={44}
      />
      <CaptionBand
        frame={f}
        cues={cues}
        code={["ln", "-s", "rm", "report.csv", "backup.csv"]}
      />
    </MachineRoom>
  );
}
export default {
  component: Inodes,
  durationInFrames: 2100,
  poster: 545,
} satisfies Film;
