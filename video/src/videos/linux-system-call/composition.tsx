/*
     0..359   Follow descriptor 3. A closed shutter bars direct disk access.
   360..884   Match read and its arguments to the four processor registers.
   885..1229  Switch modes and seat the drawers at the fixed kernel entry.
  1230..1589  Select read, then check the open file and the destination.
  1590..1949  Copy the cached bytes beside the gate. Return the count in eax.
  1950..2099  Resume cat at the instruction after the call.
  2100..2594  Replay the gate with openat. Refuse access and return -13.
  2595..2774  Translate the error in user space and print the diagnostic.
  2775..2939  Four uses of the same gate.
*/
import { useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CallToken,
  CaptionBand,
  Cord,
  Disk,
  enter,
  FileCard,
  Kernel,
  Lettering,
  MachineRoom,
  NameLabel,
  Place,
  ProcessBlock,
  ramp,
  RegisterGate,
  room,
  Solid,
  Terminal,
} from "../../kit";
import cues from "./captions.json";

const gate = { x: 1300, y: 510 };
const bytes = ["g", "u", "l", "l", "\\n"];

function Seal({ denied = false }: { denied?: boolean }) {
  return (
    <>
      <Solid
        face={denied ? room.red : room.green}
        edge={denied ? room.redEdge : room.greenEdge}
        depth={6}
        shadow={4}
        shape={<circle r={40} />}
      />
      <path
        d={denied ? "M-15 -15L15 15M15 -15L-15 15" : "M-20 0l14 14L21 -16"}
        stroke={room.bg}
        strokeWidth={12}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

function File({ t, shadow }: { t: number; shadow: boolean }) {
  return (
    <>
      {!shadow && (
        <Cord
          a={{ x: 139, y: 289 }}
          b={{ x: 166, y: 653 }}
          sag={0}
          progress={ramp(t, 0.35, 1.8)}
        />
      )}
      <FileCard x={117} y={595} width={555} height={207} fold={60}>
        <g transform="translate(-5 58) scale(1.28)">
          <NameLabel
            x={0}
            y={0}
            left
            name={shadow ? "/etc/shadow" : "/etc/hostname"}
            size={40}
          />
        </g>
        {shadow ? (
          <Lettering x={258} y={162} size={46}>
            root shadow 064<tspan fill={t >= 77 ? room.red : room.ink}>0</tspan>
          </Lettering>
        ) : (
          <Lettering x={275} y={164} style="title" size={48}>
            Open for reading
          </Lettering>
        )}
      </FileCard>
      <Place x={665} y={756} progress={enter(t, shadow ? 78.1 : 47.45, 0.55)}>
        <Seal denied={shadow} />
      </Place>
    </>
  );
}

function CallTable({ t }: { t: number }) {
  const select = ramp(t, 42.2, 43.15);
  return (
    <g transform="translate(100 588)">
      <rect width={600} height={226} rx={28} fill={room.wallEdge} />
      {["exit", "fork", "read", "write", "open", "close"].map((name, i) => (
        <g
          key={name}
          transform={`translate(${14 + 295 * Math.floor(i / 3)} ${40 + 72 * (i % 3)})`}
        >
          {i === 2 && (
            <rect
              y={-33}
              width={275 * select}
              height={66}
              rx={16}
              fill={room.yellow}
            />
          )}
          <Lettering
            x={34}
            y={-2}
            size={50}
            colour={i === 2 && select > 0.15 ? room.ink : room.panelCyan}
          >
            {i + 1}
          </Lettering>
          <Lettering
            x={87}
            y={-2}
            size={50}
            align="start"
            colour={i === 2 && select > 0.4 ? room.ink : room.bg}
          >
            {name}
          </Lettering>
        </g>
      ))}
    </g>
  );
}

// These two rows share centres. The cache retains the original during the copy.
function ByteRow({ y, empty = false }: { y: number; empty?: boolean }) {
  return (
    <g transform={`translate(258 ${y})`}>
      {bytes.map((byte, i) => (
        <g key={i} transform={`translate(${i * 90} 0)`}>
          {empty ? (
            <rect
              x={-40}
              y={-39}
              width={80}
              height={78}
              rx={16}
              fill={room.panel}
            />
          ) : (
            <>
              <Solid
                face={room.panelCyan}
                edge={room.cyan}
                depth={6}
                shadow={4}
                shape={<rect x={-39} y={-38} width={78} height={70} rx={15} />}
              />
              <Lettering x={0} y={-4} size={50}>
                {byte}
              </Lettering>
            </>
          )}
        </g>
      ))}
    </g>
  );
}

function Cat({ t, shadow }: { t: number; shadow: boolean }) {
  const table = t >= 41 && t < 46.5;
  const cache = t >= 53 && !shadow;
  const labels = 1 - ramp(t, 54.3, 54.7) + ramp(t, 56.7, 57.1);
  return (
    <>
      <g opacity={labels}>
        <Lettering
          x={399}
          y={553}
          size={49}
          style="title"
          colour={room.panelInk}
        >
          {table
            ? "System calls"
            : shadow && t >= 76
              ? "File permissions"
              : "Kernel"}
        </Lettering>
      </g>
      {table ? (
        <CallTable t={t} />
      ) : cache ? (
        <>
          <rect
            x={111}
            y={603}
            width={577}
            height={201}
            rx={30}
            fill={room.wallEdge}
          />
          <g opacity={labels}>
            <Lettering x={399} y={653} style="title" size={52} colour={room.bg}>
              Page cache
            </Lettering>
          </g>
          <ByteRow y={745} />
        </>
      ) : (
        <File t={t} shadow={shadow} />
      )}
      <g transform="translate(198 187) scale(1.14)">
        <ProcessBlock
          x={0}
          y={0}
          width={343}
          size={53}
          name="cat"
          pid={1042}
          tabs={shadow ? [] : [{ fd: 3, row: 1, side: "left" }]}
        />
      </g>
      {t < 12 || shadow ? (
        <Lettering x={399} y={460} style={shadow ? "code" : "title"} size={51}>
          {shadow ? "learner" : "User space"}
        </Lettering>
      ) : (
        <>
          <Solid
            face={room.violet}
            edge={room.wallEdge}
            depth={6}
            shadow={5}
            shape={<rect x={104} y={399} width={588} height={98} rx={24} />}
          />
          <Lettering x={161} y={448} size={48} colour={room.bg}>
            buf
          </Lettering>
          <ByteRow y={449} empty />
          {!cache && (
            <Place x={675} y={417} progress={enter(t, 50, 0.55)}>
              <Seal />
            </Place>
          )}
          {cache && <ByteRow y={745 - 296 * ramp(t, 54.7, 56.7)} />}
        </>
      )}
    </>
  );
}

function Header({ t }: { t: number }) {
  if (t < 12 || t >= 70) {
    const error = t >= 89.65;
    return (
      <Terminal
        x={574}
        y={25}
        width={1280}
        size={54}
        prompt={error ? "cat:" : "learner@gull:~$"}
        command={
          error
            ? "/etc/shadow: Permission denied"
            : t < 12
              ? "cat /etc/hostname"
              : "cat /etc/shadow"
        }
      />
    );
  }
  return (
    <g transform="translate(593 79)">
      <Lettering x={0} y={0} size={66} align="start">
        <tspan fill={room.orange}>read</tspan>(3,{" "}
        <tspan fill={room.violet}>buf</tspan>, 262144)
      </Lettering>
      {t >= 65 && (
        <Place x={889} y={0} progress={enter(t, 65, 0.5)}>
          <Lettering x={0} y={0} size={68} colour={room.green}>
            = 5
          </Lettering>
        </Place>
      )}
    </g>
  );
}

function Library({ t }: { t: number }) {
  return (
    <>
      <Lettering x={0} y={-176} style="title" size={50}>
        C library
      </Lettering>
      <Place x={-310} y={-86} progress={enter(t, 86.65, 0.45)}>
        <Solid
          face={room.red}
          edge={room.redEdge}
          shape={<rect x={-160} y={-43} width={320} height={86} rx={21} />}
        />
        <Lettering x={0} y={0} size={51} colour={room.bg}>
          return -1
        </Lettering>
      </Place>
      <Place x={175} y={-86} progress={enter(t, 88.1, 0.45)}>
        <Solid
          face={room.bg}
          edge={room.matEdge}
          shape={<rect x={-295} y={-43} width={590} height={86} rx={21} />}
        />
        <Lettering x={0} y={0} size={47}>
          errno = 13 (EACCES)
        </Lettering>
      </Place>
      <Lettering x={0} y={115} size={51} colour={room.panelInk} style="title">
        Kernel result
      </Lettering>
      <Lettering x={0} y={215} size={65} colour={room.bg}>
        eax = -13
      </Lettering>
    </>
  );
}

function Processor({ t, shadow }: { t: number; shadow: boolean }) {
  const down = shadow ? 72.3 : 30.4;
  const up = shadow ? 82.9 : 61.1;
  const travel = ramp(t, down, down + 1.85) - ramp(t, up, up + 1.85);
  const shutter = (at: number) =>
    ramp(t, at - 0.55, at) - ramp(t, at + 1.85, at + 2.4);
  const result = shadow
    ? t >= 81.65
      ? -13
      : undefined
    : t >= 59.7
      ? 5
      : undefined;
  const intro = t < 12;
  const library = t >= 86.5;
  const resume = !shadow && t >= 66.6;
  return (
    <RegisterGate
      {...gate}
      travel={travel}
      open={shutter(down) + shutter(up)}
      selected={travel === 1 && (shadow || t >= 35.6)}
      result={result}
      registers={
        intro || library || resume
          ? undefined
          : shadow
            ? [
                { label: "Call", value: "295" },
                { label: "Directory", value: "-100" },
                { label: "Address", value: "path" },
                { label: "Flags", value: "32768" },
              ]
            : [
                { label: "Call", value: "3", loaded: enter(t, 18.4, 0.65) },
                {
                  label: "Descriptor",
                  value: "3",
                  loaded: enter(t, 23.65, 0.5),
                },
                {
                  label: "Address",
                  value: "buf",
                  loaded: enter(t, 25.35, 0.5),
                },
                {
                  label: "Bytes",
                  value: "262144",
                  loaded: enter(t, 27.05, 0.5),
                },
              ]
      }
    >
      {intro ? (
        <>
          <g transform="translate(0 130) scale(.84)">
            <Disk x={0} y={0} blocks={[0, 1, 1, 1, 0, 1, 0, 1, 0]} />
          </g>
          <Place
            x={0}
            y={-142 + 72 * ramp(t, 5.7, 6.8)}
            progress={enter(t, 5, 0.45)}
          >
            <Lettering x={0} y={0} style="title" size={56}>
              Direct disk access
            </Lettering>
          </Place>
          <Place x={0} y={0} progress={enter(t, 6.8, 0.4)}>
            <Seal denied />
          </Place>
        </>
      ) : library ? (
        <Library t={t} />
      ) : resume ? (
        <>
          <Place x={0} y={-126} progress={enter(t, 66.6, 0.5)}>
            <Solid
              face={room.green}
              edge={room.greenEdge}
              shape={<rect x={-315} y={-54} width={630} height={108} rx={30} />}
            />
            <Lettering x={0} y={0} size={54} style="title" colour={room.bg}>
              Next instruction
            </Lettering>
          </Place>
          <Lettering
            x={0}
            y={150}
            size={57}
            style="title"
            colour={room.panelInk}
          >
            5 bytes read
          </Lettering>
        </>
      ) : (
        <>
          <g opacity={1 - ramp(travel, 0, 0.05)}>
            <Lettering
              x={0}
              y={132}
              size={56}
              style="title"
              colour={room.panelInk}
            >
              {result !== undefined
                ? "Kernel result"
                : shadow
                  ? "openat"
                  : "System calls"}
            </Lettering>
            <Lettering
              x={0}
              y={201}
              size={46}
              style="body"
              colour={room.panelCyan}
            >
              {result !== undefined
                ? shadow
                  ? "eax = -13"
                  : "5 bytes read"
                : shadow
                  ? "Open for reading"
                  : "About 450 on 32-bit x86"}
            </Lettering>
          </g>
          <g opacity={ramp(travel, 0.95, 1)}>
            <Lettering x={0} y={-161} size={53} style="title">
              {shadow ? "openat" : "System call instruction"}
            </Lettering>
            <rect
              x={-199}
              y={-101}
              width={15}
              height={41}
              rx={5}
              fill={room.secondary}
            />
            <rect
              x={-174}
              y={-101}
              width={15}
              height={41}
              rx={5}
              fill={room.secondary}
            />
            <Lettering
              x={36}
              y={-83}
              size={46}
              style="body"
              colour={room.secondary}
            >
              Next instruction
            </Lettering>
          </g>
        </>
      )}
    </RegisterGate>
  );
}

function OneGate() {
  return (
    <>
      <Kernel x={55} y={510} width={1810} height={327} />
      <g transform="translate(751 221) scale(1.23)">
        <ProcessBlock x={0} y={0} width={343} size={53} name="cat" pid={1042} />
      </g>
      <rect
        x={693}
        y={487}
        width={534}
        height={54}
        rx={27}
        fill={room.wallEdge}
      />
      <g transform="translate(960 507) scale(1.28)">
        <CallToken x={-164} y={-44} text="System call" />
      </g>
      {["Files", "Network", "Processes", "Sleep"].map((label, i) => (
        <g key={label} transform={`translate(${315 + i * 430} 667)`}>
          <Lettering x={0} y={0} style="title" colour={room.bg} size={54}>
            {label}
          </Lettering>
          <Lettering x={0} y={77} colour={room.panelCyan} size={52}>
            {["read", "connect", "fork", "nanosleep"][i]}
          </Lettering>
        </g>
      ))}
    </>
  );
}

function SystemCall() {
  const frame = useCurrentFrame();
  const t = frame / 30;
  return (
    <MachineRoom title="A system call">
      {t < 92.5 ? (
        <>
          <Kernel x={55} y={510} width={1810} height={327} />
          <Header t={t} />
          <Cat t={t} shadow={t >= 70} />
          <Processor t={t} shadow={t >= 70} />
        </>
      ) : (
        <OneGate />
      )}
      <CaptionBand
        cues={cues}
        frame={frame}
        code={[
          "cat",
          "gull",
          "read",
          "eax",
          "learner",
          "openat",
          "/etc/shadow",
          "errno",
          "(EACCES)",
          "3",
          "5",
          "-1",
          "-13",
          "13",
        ]}
      />
    </MachineRoom>
  );
}

export default {
  component: SystemCall,
  durationInFrames: 2940,
  poster: 851,
} satisfies Film;
