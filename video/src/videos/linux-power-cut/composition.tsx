/*
    0..329   Type seq. Its output stops in kernel memory. The prompt returns.
  330..689   Nothing at 2 s. Journal the name and zero-length inode at 5 s.
  690..1064  Hold at 7 s, then cut power. Lose only the in-memory copy.
 1065..1379  Replay into the books. Count the bytes in the recovered file.
 1380..1709  Repeat on a fresh image. Run sync and leave fsync outstanding.
 1710..2039  Write the blocks, record the full size, commit, return the prompt.
 2040..2249  Cut power again, replay and count the same file.
*/
import { Easing, useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CallToken,
  CaptionBand,
  enter,
  FileTiles,
  JournalEntry,
  Kernel,
  Ledger,
  Lettering,
  MachineRoom,
  OpenDisk,
  ramp,
  room,
  Terminal,
} from "../../kit";
import cues from "./captions.json";

const prompt = "learner@gull:~$";
const write = "seq 20000 > new.txt";
const count = "wc -c new.txt";
const bytes = 108894;
const memory = 314;
const disk = 575;
const journal = 960;
const books = 420;
const blocks = 1490;

function Shell({ f, blank }: { f: number; blank: boolean }) {
  const [start, end, command]: [number, number, string] =
    f >= 2090
      ? [2090, 2169, count]
      : f >= 1523
        ? [1523, 1552, "sync new.txt"]
        : f >= 1380
          ? [1384, 1428, write]
          : f >= 1065
            ? [1224, 1265, count]
            : [12, 86, write];
  const typed = ramp(f, start, end, Easing.linear);
  const ready = (f >= 274 && f < 958) || (f >= 2019 && f < 2049);
  const result = (f >= 1296 && f < 1380) || f >= 2200;
  return (
    <Terminal
      x={778}
      y={17}
      width={1082}
      size={47}
      prompt={blank ? "" : prompt}
      command={blank ? "" : command}
      typed={typed}
      cursor={!blank && (typed < 1 || ready)}
      cursorRow={ready ? 1 : 0}
      output={[
        blank
          ? ""
          : ready
            ? `${prompt} `
            : result
              ? `${f >= 2200 ? bytes : 0} new.txt`
              : "",
      ]}
    />
  );
}

function Status({ f, dark }: { f: number; dark: boolean }) {
  const time = f >= 690 ? 7 : f >= 495 ? 5 : 2;
  const waiting = f >= 1584 && f < 2049;
  const success = (f >= 241 && f < 330) || f >= 1987;
  const label = waiting ? (success ? "fsync = 0" : "fsync") : "write";
  return (
    <>
      <Lettering x={380} y={257} size={54} style="title" colour={room.panelInk}>
        Kernel memory
      </Lettering>
      {dark ? null : f >= 330 && f < 1065 ? (
        <g>
          <rect
            x={261}
            y={309}
            width={238}
            height={76}
            rx={19}
            fill={room.panel}
          />
          <Lettering x={380} y={345} size={58} colour={room.panelCyan}>
            {time} s
          </Lettering>
        </g>
      ) : (
        (waiting || (f >= 151 && f < 330)) && (
          <g transform="translate(380 343) scale(1.11)">
            <CallToken
              x={-32 - 12 * label.length}
              y={-44}
              text={label}
              state={success ? "success" : "request"}
              progress={waiting ? enter(f, 1584, 23) : 1}
            />
          </g>
        )
      )}
    </>
  );
}

function PowerCut() {
  const f = useCurrentFrame();
  const again = f >= 1380;
  const cut = again ? 2049 : 958;
  const restart = again ? 2090 : 1065;
  const dark = f >= cut && f < restart;
  const written = again ? ramp(f, 1458, 1493) : ramp(f, 154, 210);
  const down = again ? ramp(f, 1719, 1803) : 0;
  const entry = again ? ramp(f, 1866, 1913) : ramp(f, 536, 599);
  const commit = enter(f, again ? 1945 : 636, 12);
  const replay = again ? ramp(f, 2121, 2169) : ramp(f, 1101, 1183);
  const cached = f < cut && written > 0;
  const cacheY = memory - 230 * (1 - written);
  return (
    <MachineRoom title="What a power cut leaves">
      <Kernel x={80} y={215} width={1760} height={196} />
      <Status f={f} dark={dark} />
      <FileTiles layer="memory" x={blocks} y={memory} />
      <OpenDisk x={80} y={482}>
        <Ledger x={books - 80} y={disk - 482} />
        <Ledger
          journal
          x={journal - 80}
          y={disk - 482}
          committed={replay === 1 ? 0 : commit}
        />
        <Lettering x={blocks - 80} y={disk - 482 + 114} size={55} style="title">
          Blocks
        </Lettering>
        <FileTiles layer="disk" x={blocks - 80} y={disk - 482} />
      </OpenDisk>
      {/* Writeback copies the data. The cache itself lasts until power fails. */}
      {down > 0 && (
        <FileTiles
          layer="data"
          x={blocks}
          y={memory + (disk - memory) * down}
        />
      )}
      {entry > 0 && (
        <JournalEntry
          x={journal + (books - journal) * replay}
          y={memory + (disk - memory) * entry - 22 * Math.sin(Math.PI * replay)}
          name="new.txt"
          bytes={again ? bytes : 0}
        />
      )}
      {cached && (
        <svg
          y={184}
          width={1920}
          height={245}
          viewBox="0 184 1920 245"
          overflow="hidden"
        >
          <JournalEntry x={journal} y={cacheY} name="new.txt" bytes={bytes} />
          <FileTiles layer="data" x={blocks} y={cacheY} />
        </svg>
      )}
      <Shell f={f} blank={f >= cut && (again ? f < 2200 : replay < 1)} />
      {dark && (
        <rect width={1920} height={896} fill={room.panel} opacity={0.47} />
      )}
      <CaptionBand
        frame={f}
        cues={cues}
        code={["seq", "gull", "ext4", "new.txt", "sync", "fsync"]}
      />
    </MachineRoom>
  );
}

export default {
  component: PowerCut,
  durationInFrames: 2250,
  poster: 790,
} satisfies Film;
