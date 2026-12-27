/*
     0..164   Switch on gull beside empty RAM.
   165..509   Run firmware from the chip. Check RAM and disk, load GRUB.
   510..659   Hand the processor to GRUB and select Debian.
   660..989   Copy vmlinuz and initrd.img from /boot into separate seats.
   990..1169  Pass the command line and jump to the kernel.
  1170..1484  Set up RAM and CPU. Follow root= to a missing driver.
  1485..1814  Find the file on the inaccessible disk, then unpack a second copy.
  1815..2129  Run /init as PID 1. Fill the driver's seat from RAM.
  2130..2294  Mount sda and move the root mark to disk.
  2295..2624  Exec /sbin/init without moving PID 1. Release the early files.
  2625..2969  Start units in groups, with ssh waiting for the network.
  2970..3134  Connect a getty to ttyS0 and print the prompt.
  3135..3449  Hold on the six handovers and the checks for a stalled boot.
*/
import type { ReactNode } from "react";
import { useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  BootSeal as Seal,
  CallToken,
  CaptionBand,
  Cord,
  Disk,
  DriverTile,
  enter,
  FileCard,
  FileTiles,
  FirmwareChip,
  Kernel,
  Lettering,
  MachineRoom,
  NameLabel,
  OpenDisk,
  Place,
  ProcessBlock,
  ProcessorMode,
  ramp,
  room,
  ServerCase,
  Solid,
  Terminal,
  UnitPlate,
} from "../../kit";
import cues from "./captions.json";

type Shot = { t: number };
const blocks = [0, 1, 1, 1, 0, 1, 0, 1, 0];
const command = "root=/dev/sda ro quiet";

function Memory({
  x,
  y,
  width,
  children,
}: {
  x: number;
  y: number;
  width: number;
  children: ReactNode;
}) {
  return (
    <Place x={x} y={y}>
      <Solid
        face={room.bg}
        edge={room.matEdge}
        depth={14}
        shape={<rect width={width} height={236} rx={34} />}
      />
      {children}
    </Place>
  );
}

// This window always names the code the processor is running, not another process.
function Processor({ t }: Shot) {
  const running =
    t < 6.8 ? "" : t < 17 ? "Firmware" : t < 37.3 ? "GRUB" : "Kernel";
  return (
    <>
      <Lettering x={1240} y={80} style="title" size={54}>
        Processor
      </Lettering>
      <rect
        x={1400}
        y={32}
        width={430}
        height={98}
        rx={23}
        fill={running ? room.blue : room.matEdge}
      />
      <Lettering x={1615} y={80} style="title" size={60} colour={room.bg}>
        {running}
      </Lettering>
    </>
  );
}

function Power({ t }: Shot) {
  const on = t >= 1.6;
  const boot = t >= 5.5;
  const load = ramp(t, 14.35, 15.85);
  return (
    <>
      {boot ? (
        <>
          <Solid
            face={room.matEdge}
            edge={room.strong}
            shape={<rect x={100} y={273} width={756} height={490} rx={56} />}
          />
          <g transform="translate(478 514) scale(1.12)">
            <FirmwareChip x={0} y={0} active={t >= 6.8} />
          </g>
          <Cord
            a={{ x: 780, y: 494 }}
            b={{ x: 1080, y: 315 }}
            sag={18}
            progress={ramp(t, 11.1, 11.65)}
          />
          <Cord
            a={{ x: 780, y: 552 }}
            b={{ x: 1190, y: 631 }}
            progress={ramp(t, 12.7, 13.25)}
          />
        </>
      ) : (
        <g transform="translate(483 538) scale(1.56)">
          <ServerCase x={0} y={0} name="gull" active={on} />
          <circle
            cx={128}
            cy={-124}
            r={15}
            fill={on ? room.yellow : room.muted}
          />
          <g
            transform={`translate(0 ${76 + 6 * (ramp(t, 1.1, 1.6) - ramp(t, 2.65, 3.1))})`}
          >
            <circle r={24} fill={room.panel} />
            <path
              d="M-10 -10a14 14 0 1 0 20 0M0 -16V-2"
              stroke={on ? room.panelCyan : room.bg}
              strokeWidth={5}
              strokeLinecap="round"
              fill="none"
            />
          </g>
        </g>
      )}
      <Memory x={1010} y={205} width={780}>
        <Lettering x={186} y={75} size={57} style="title">
          Memory
        </Lettering>
        <Lettering
          x={186}
          y={157}
          size={53}
          style={load > 0.8 ? "code" : "body"}
          colour={room.secondary}
        >
          {load > 0.8 ? "GRUB" : "Empty"}
        </Lettering>
        <FileTiles x={538} y={118} layer="memory" />
      </Memory>
      <Disk x={1400} y={625} blocks={blocks} />
      {boot && (
        <>
          <Seal x={1026} y={315} progress={enter(t, 11.65, 0.24)} />
          <Seal x={1185} y={631} progress={enter(t, 13.25, 0.24)} />
          <Place x={1400} y={606} progress={enter(t, 13.25, 0.24)}>
            <Solid
              face={room.bg}
              edge={room.matEdge}
              shape={<rect x={-136} y={-51} width={272} height={102} rx={20} />}
            />
            <Lettering x={0} y={0} size={62}>
              GRUB
            </Lettering>
          </Place>
          {load > 0 && (
            <FileTiles
              x={1400 + 148 * load}
              y={606 - 283 * load}
              layer="data"
            />
          )}
        </>
      )}
    </>
  );
}

function Menu({ t }: Shot) {
  const select = enter(t, 18.7, 0.7);
  return (
    <Place x={960} y={507}>
      <Solid
        face={room.panel}
        edge={room.wall}
        shape={<rect x={-756} y={-238} width={1512} height={476} rx={34} />}
      />
      <Lettering x={0} y={-148} size={69} colour={room.panelCyan}>
        GNU GRUB
      </Lettering>
      <rect
        x={-707}
        y={-65}
        width={1414}
        height={108}
        rx={20}
        fill={room.yellow}
        opacity={select}
      />
      <Lettering
        x={-652}
        y={-12}
        size={58}
        align="start"
        colour={select > 0.4 ? room.ink : room.bg}
      >
        Debian GNU/Linux
      </Lettering>
      <Lettering x={-652} y={128} size={57} align="start" colour={room.bg}>
        Advanced options for Debian GNU/Linux
      </Lettering>
    </Place>
  );
}

function Images({ t }: Shot) {
  const pass = ramp(t, 34, 35.6);
  const jump = ramp(t, 36.65, 37.3);
  return (
    <>
      <Memory x={80} y={205} width={1760}>
        <Lettering x={180} y={117} style="title" size={60}>
          Memory
        </Lettering>
        {[0, 1].map((i) => (
          <FileTiles key={i} x={561 + i * 730} y={118} layer="memory" />
        ))}
      </Memory>
      {t < 33 && (
        <OpenDisk x={80} y={480}>
          <Lettering x={1090} y={330} size={58}>
            /boot
          </Lettering>
        </OpenDisk>
      )}
      {["vmlinuz", "initrd.img"].map((name, i) => {
        const copy = ramp(t, 23.5 + i * 5.5, 25.5 + i * 5.5);
        const x = 641 + i * 730;
        return (
          <g key={name}>
            {t < 33 && (
              <FileCard
                x={x - 481}
                y={502}
                width={i ? 850 : 706}
                height={226}
                fold={49}
              >
                <Lettering x={i ? 425 : 353} y={48} size={47}>
                  {name}-6.1.0-59-686
                </Lettering>
                <Lettering x={i ? 235 : 174} y={151} size={58} style="title">
                  {i ? "16 MB" : "5.7 MB"}
                </Lettering>
                <g transform="translate(481 151) scale(.7)">
                  <FileTiles x={0} y={0} layer="data" />
                </g>
              </FileCard>
            )}
            {copy > 0 && (
              <g
                transform={`translate(${x} ${653 - 330 * copy}) scale(${0.7 + 0.3 * copy})`}
              >
                <FileTiles x={0} y={0} layer="data" />
              </g>
            )}
            {copy === 1 && (
              <Lettering
                x={x + 217}
                y={322}
                align="start"
                size={52}
                style="title"
                colour={!i && jump === 1 ? room.blue : room.ink}
              >
                {i ? "initramfs" : "Kernel"}
              </Lettering>
            )}
          </g>
        );
      })}
      {t >= 33 && (
        <>
          <Place x={960} y={776} progress={1 - jump}>
            <Solid
              face={room.blue}
              edge={room.edge}
              shape={<rect x={-204} y={-47} width={408} height={94} rx={22} />}
            />
            <Lettering x={0} y={0} style="title" size={60} colour={room.bg}>
              GRUB
            </Lettering>
          </Place>
          <Place x={960} y={647 - 119 * pass}>
            <Solid
              face={room.orange}
              edge={room.wallEdge}
              shape={
                <rect x={-548} y={-57} width={1096} height={114} rx={24} />
              }
            />
            <Lettering x={0} y={0} size={66} colour={room.bg}>
              {command}
            </Lettering>
          </Place>
        </>
      )}
    </>
  );
}

function FirstProcess({ t }: Shot) {
  const read = ramp(t, 77, 78.45);
  const replace = ramp(t, 79.45, 80.85);
  return (
    <g transform="translate(1100 285) scale(1.25)">
      <ProcessBlock
        x={0}
        y={0}
        name="/init"
        pid={1}
        width={510}
        size={54}
        image={{ replaceWith: "systemd", progress: replace }}
      >
        <Lettering x={255} y={148} style="title" size={40} colour={room.bg}>
          Process 1
        </Lettering>
      </ProcessBlock>
      {/* Land the disk copy on the program half only. Leave the PID exposed. */}
      {read > 0 && t < 79.65 && (
        <g
          transform={`translate(${179 - 157 * read} ${268 - 193 * read}) scale(${0.8 - 0.2 * read} ${0.8 - 0.1 * read})`}
          opacity={1 - ramp(t, 79.45, 79.65)}
        >
          <NameLabel x={0} y={0} name="/sbin/init" size={51} />
        </g>
      )}
    </g>
  );
}

function Setup({ t }: Shot) {
  return (
    <>
      <Memory x={92} y={223} width={790}>
        <Lettering x={190} y={70} size={54} style="title">
          Memory
        </Lettering>
        <Lettering x={190} y={153} size={50}>
          initrd.img
        </Lettering>
        <FileTiles x={554} y={118} layer="data" />
      </Memory>
      <Lettering x={1460} y={268} style="title" size={56}>
        Processor
      </Lettering>
      <g transform="translate(1198 344) scale(1.25)">
        <ProcessorMode x={0} y={0} kernel />
      </g>
      <Seal x={868} y={420} progress={enter(t, 40.1, 0.55)} />
      <Seal x={1760} y={421} progress={enter(t, 42, 0.55)} />
      <Lettering x={955} y={674} size={65} colour={room.panelInk} style="title">
        Linux kernel
      </Lettering>
    </>
  );
}

function EarlyFiles({ t }: Shot) {
  const open = ramp(t, 56, 57.5);
  const run = ramp(t, 61.4, 63.1);
  const load = ramp(t, 66.2, 67.95);
  const release = ramp(t, 84.1, 85.55);
  const root = ramp(t, 73.45, 75.2);
  return (
    <>
      <g opacity={1 - release}>
        <Memory x={92} y={223} width={790}>
          {open < 1 && (
            <g opacity={1 - ramp(open, 0, 0.45)}>
              <Lettering x={190} y={70} size={54} style="title">
                Memory
              </Lettering>
              <Lettering x={190} y={153} size={50}>
                initrd.img
              </Lettering>
              <FileTiles x={554} y={118} layer="data" />
            </g>
          )}
          <g
            opacity={ramp(open, 0.45, 1)}
            transform={`translate(0 ${31 * (1 - open)})`}
          >
            <Lettering x={395} y={51} style="title" size={52}>
              initramfs in memory
            </Lettering>
            <g transform="translate(427 150) scale(.75 .88)">
              <NameLabel x={0} y={0} name="/init" size={72} />
            </g>
            <DriverTile x={211} y={156} />
          </g>
        </Memory>
      </g>
      {run > 0 && run < 1 && (
        <g
          transform={`translate(${519 + 619 * run} ${373 + 6 * run}) scale(.75 .88)`}
        >
          <NameLabel x={0} y={0} name="/init" size={72} />
        </g>
      )}
      {run === 1 && <FirstProcess t={t} />}
      {load > 0 && <DriverTile x={303 + 547 * load} y={379 + 313 * load} />}
      {t >= 57.5 && (
        <Place
          x={876 + 891 * root}
          y={244 + 475 * root + 135 * Math.sin(Math.PI * root)}
        >
          <Solid
            face={room.yellow}
            edge={room.crateEdge}
            shape={<rect x={-64} y={-42} width={128} height={84} rx={20} />}
          />
          <Lettering x={0} y={-2} size={63}>
            /
          </Lettering>
        </Place>
      )}
    </>
  );
}

function RootDisk({ t }: Shot) {
  const stop = enter(t, 46.8, 0.4);
  const connected = ramp(t, 69, 69.8);
  const mounted = t >= 72.35;
  return (
    <>
      <Lettering x={321} y={684} style="title" size={65} colour={room.bg}>
        Kernel
      </Lettering>
      <Cord
        a={{ x: 1030, y: 692 }}
        b={{ x: 1330, y: 651 }}
        sag={16}
        width={23}
        colour={room.panelCyan}
        progress={0.47 * ramp(t, 45.15, 46.8) + 0.53 * connected}
      />
      <DriverTile x={850} y={692} empty />
      <Disk
        x={1540}
        y={624}
        blocks={blocks}
        label={connected === 1 ? "sda" : "Disk"}
      />
      <Seal x={1182} y={686} stop progress={stop * (1 - connected)} />
      {t >= 49.5 && !mounted && (
        <Place x={1540} y={659} progress={enter(t, 50.3, 0.85)}>
          <FileCard x={-209} y={-110} width={418} height={160} fold={45}>
            <DriverTile x={209} y={88} />
          </FileCard>
        </Place>
      )}
      {mounted && <NameLabel x={1324} y={620} name="/sbin/init" size={51} />}
      {t >= 76.5 && t < 82 && (
        <g transform="translate(321 779) scale(1.12)">
          <CallToken x={-80} y={-44} text="exec" />
        </g>
      )}
    </>
  );
}

function Linux({ t }: Shot) {
  const focus =
    t < 55
      ? command
      : t < 60.5
        ? "initramfs: 532 files"
        : t < 65.5
          ? "Run /init as init process"
          : t < 69.8
            ? "root=/dev/sda"
            : t < 71
              ? "/dev/sda"
              : t < 76.5
                ? t < 72.35
                  ? "mount"
                  : "ext4 on /dev/sda"
                : t < 82
                  ? "exec /sbin/init"
                  : "PID 1";
  return (
    <>
      <Lettering
        x={1820}
        y={80}
        align="end"
        size={59}
        colour={t < 55 ? room.orange : room.blue}
      >
        {focus}
      </Lettering>
      <Kernel x={55} y={516} width={1810} height={332} />
      {t < 44 ? (
        <Setup t={t} />
      ) : (
        <>
          <RootDisk t={t} />
          <EarlyFiles t={t} />
        </>
      )}
    </>
  );
}

function Services({ t }: Shot) {
  const login = t >= 99;
  const ready = t >= 97.3;
  const tty = ramp(t, 100, 101.3);
  const base = enter(t, 88.5, 0.6);
  const services = enter(t, 94.65, 0.6);
  return (
    <>
      <Lettering
        x={1820}
        y={80}
        align="end"
        size={55}
        colour={ready ? room.green : room.ink}
      >
        {login
          ? "ttyS0"
          : ready
            ? "Reached target multi-user.target"
            : t >= 90.6
              ? "Reached target sysinit.target"
              : "systemd 257.13-1~deb13u1"}
      </Lettering>
      <Kernel x={55} y={693} width={1810} height={155}>
        <Lettering x={905} y={76} style="title" size={62} colour={room.bg}>
          Kernel
        </Lettering>
      </Kernel>
      <g transform="translate(0 182)">
        <FirstProcess t={t} />
      </g>
      {!login ? (
        <>
          <UnitPlate
            name="Filesystems"
            x={62}
            y={233}
            width={379}
            started={base}
          />
          <UnitPlate
            name="Journal"
            x={463}
            y={233}
            width={275}
            started={base}
          />
          <UnitPlate
            name="Devices"
            x={760}
            y={233}
            width={291}
            started={base}
          />
          <UnitPlate
            name="Network"
            x={62}
            y={390}
            width={420}
            started={enter(t, 91.7, 0.6)}
          />
          <UnitPlate
            name="ssh"
            x={730}
            y={390}
            width={321}
            code
            started={services}
          />
          <Cord
            a={{ x: 482, y: 443 }}
            b={{ x: 730, y: 443 }}
            sag={15}
            progress={ramp(t, 93.35, 94.65)}
          />
          <UnitPlate
            name="station-collect"
            x={62}
            y={548}
            width={538}
            code
            started={services}
          />
          <UnitPlate
            name="station-api"
            x={622}
            y={548}
            width={429}
            code
            started={services}
          />
        </>
      ) : (
        <>
          <Cord
            a={{ x: 842, y: 577 }}
            b={{ x: 977, y: 317 }}
            sag={25}
            progress={tty}
          />
          <g transform="translate(304 464) scale(1.3)">
            <ProcessBlock
              x={0}
              y={0}
              name="getty"
              width={347}
              size={57}
              active={false}
            >
              <Lettering x={173} y={149} size={43}>
                ttyS0
              </Lettering>
            </ProcessBlock>
          </g>
          <g transform="translate(137 240) scale(1.37)">
            <Terminal
              x={0}
              y={0}
              width={638}
              size={62}
              prompt={t >= 102.35 ? "gull login:" : ""}
              command=""
              cursor={t >= 102.35}
            />
          </g>
        </>
      )}
    </>
  );
}

const checks = [
  ["Firmware", "Boot", "device?"],
  ["Boot loader", "GRUB", "menu?"],
  ["Kernel", "Any", "output?"],
  ["/init", "Root", "found?"],
  ["systemd", "Which unit", "failed?"],
  ["Login", "Login", "prompt?"],
];

function Checks() {
  return (
    <>
      <Lettering x={1818} y={81} align="end" style="title" size={56}>
        Where did boot stop?
      </Lettering>
      <Cord a={{ x: 200, y: 456 }} b={{ x: 1720, y: 456 }} sag={0} width={24} />
      {checks.map(([name, first, second], i) => (
        <Place key={name} x={200 + 304 * i} y={456}>
          <Lettering
            x={0}
            y={-187}
            size={i === 1 ? 49 : 55}
            style={i === 3 || i === 4 ? "code" : "title"}
          >
            {name}
          </Lettering>
          {i === 0 ? (
            <g transform="scale(.45)">
              <FirmwareChip x={0} y={0} active compact />
            </g>
          ) : i === 2 ? (
            <Kernel x={-124} y={-63} width={248} height={126}>
              <Lettering
                x={124}
                y={61}
                size={54}
                style="title"
                colour={room.bg}
              >
                Linux
              </Lettering>
            </Kernel>
          ) : (
            <>
              <Solid
                face={i === 3 || i === 4 ? room.blue : room.panel}
                edge={room.wallEdge}
                shape={
                  <rect x={-124} y={-65} width={248} height={130} rx={26} />
                }
              />
              <Lettering
                x={0}
                y={0}
                size={i === 5 ? 51 : 56}
                colour={i === 1 ? room.yellow : room.bg}
              >
                {i === 1 ? "GRUB" : i === 5 ? "login:" : "PID 1"}
              </Lettering>
            </>
          )}
          <Lettering x={0} y={202} size={52} style="body">
            {first}
          </Lettering>
          <Lettering x={0} y={270} size={52} style="body">
            {second}
          </Lettering>
        </Place>
      ))}
    </>
  );
}

function Boot() {
  const frame = useCurrentFrame();
  const t = frame / 30;
  return (
    <MachineRoom title="From power to prompt">
      {t >= 5.5 && t < 39 && <Processor t={t} />}
      {t < 17 ? (
        <Power t={t} />
      ) : t < 22 ? (
        <Menu t={t} />
      ) : t < 39 ? (
        <Images t={t} />
      ) : t < 87.5 ? (
        <Linux t={t} />
      ) : t < 104.5 ? (
        <Services t={t} />
      ) : (
        <Checks />
      )}
      <CaptionBand
        frame={frame}
        cues={cues}
        code={[
          "gull",
          "/boot",
          "/init",
          "1",
          "sda",
          "/dev/sda",
          "/sbin/init",
          "systemd",
          "ssh",
          "exec",
          "fork",
        ]}
      />
    </MachineRoom>
  );
}

export default {
  component: Boot,
  durationInFrames: 3450,
  poster: 1930,
} satisfies Film;
