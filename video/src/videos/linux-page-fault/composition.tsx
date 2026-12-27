/*
     0..344   Ask for 60 MB. Extend the virtual strip, leaving RAM alone.
   345..509   Seat four empty entries opposite the free frames.
   510..869   Follow page 2 into the processor. Pause on the missing frame.
   870..1259  Check the address, zero frame 42 and fill the row.
  1260..1439  Retry the suspended write, replacing the first zero with A.
  1440..1619  Pull back to all 15,360 first writes.
  1620..1979  Fork a second table, with two sets of leads to one bank.
  1980..2159  Replay the processor close-up on the child's read-only row.
  2160..2519  Copy 42 into 43. Move one lead, then change only the copy.
  2520..2879  Count the cost of writing 10 MB. Contrast an immediate exec.
  2880..3239  Compare the two recoverable faults and an invalid address.
*/
import { useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CallToken,
  CaptionBand,
  Cord,
  enter,
  FrameData,
  Kernel,
  Lettering,
  MachineRoom,
  PageEntry,
  PageFrame,
  PageStrip,
  Place,
  ProcessBlock,
  ProcessorMode,
  ramp,
  RegisterGate,
  room,
  Solid,
} from "../../kit";
import cues from "./captions.json";

const parent = 354;
const child = 1920 - parent;
const frames = [41, 42, 43, 44, 45];
const slots = [0, 1, 3, 4];
const rowY = (i: number) => 553 + 84 * i;
const slotY = (i: number) => 546 + 66 * i;

function Program({
  x,
  role,
  selected,
  pages = 1,
}: {
  x: number;
  role?: string;
  selected?: number;
  pages?: number;
}) {
  return (
    <g transform={`translate(${x} 0)`}>
      {pages > 0 && (
        <PageStrip x={-18} y={212} selected={selected} progress={pages} />
      )}
      <ProcessBlock x={-210} y={258} name="report" width={356} size={59}>
        {role && (
          <Lettering x={178} y={151} style="title" colour={room.bg} size={40}>
            {role}
          </Lettering>
        )}
      </ProcessBlock>
    </g>
  );
}

function Reading({
  y,
  name,
  value,
  label,
}: {
  y: number;
  name: string;
  value: string;
  label: string;
}) {
  return (
    <Place x={child} y={y}>
      <Solid
        face={room.panel}
        edge={room.wallEdge}
        shape={<rect x={-256} y={-92} width={512} height={184} rx={26} />}
      />
      <Lettering x={0} y={-45} colour={room.panelCyan} size={50}>
        {name}
      </Lettering>
      <Lettering x={0} y={34} style="title" size={78} colour={room.bg}>
        {value}
      </Lettering>
      <Lettering
        x={0}
        y={-122}
        style="title"
        size={50}
        colour={y > 430 ? room.bg : room.ink}
      >
        {label}
      </Lettering>
    </Place>
  );
}

function Overview({ t }: { t: number }) {
  const asked = t >= 5.5;
  const fork = t >= 54;
  const born = enter(t, 56.1, 0.75);
  const cow = t >= 72;
  const copy = ramp(t, 73.1, 74.6);
  const redirect = ramp(t, 75.7, 76.9);
  const wrote = t >= 81.3;
  const table = enter(t, 11.6, 0.8);
  // Page 2 is already resident when we return from the first close-up.
  const filled = [48.2, 45.6, 49.6, 51];
  const complete = t >= 52.5;
  const count = !complete
    ? "15,360 pages of 4 KB"
    : !fork
      ? "15,360 page faults"
      : cow
        ? "Copy-on-write"
        : "60 MB shared";
  return (
    <>
      <Kernel x={55} y={430} width={1810} height={420} />
      <Lettering
        x={1818}
        y={80}
        size={58}
        style={asked ? "title" : "code"}
        align="end"
        colour={room.violet}
      >
        {!asked || (fork && t < 57) ? "gull" : count}
      </Lettering>
      <Program
        x={parent}
        pages={ramp(t, 5.6, 7)}
        role={born > 0 ? "Parent" : undefined}
      />
      {!fork ? (
        <>
          <Reading
            y={333}
            label={asked ? "Virtual memory" : "Request"}
            name={asked ? "VmSize" : "report"}
            value={asked ? "64 MB" : "60 MB"}
          />
          <Reading
            y={680}
            label="In RAM"
            name="VmRSS"
            value={complete ? "62 MB" : "1 MB"}
          />
          {t < 11.5 && (
            <Lettering
              x={parent}
              y={637}
              size={56}
              style="title"
              colour={room.bg}
            >
              Kernel
            </Lettering>
          )}
          {t < 5.5 ? (
            <g
              transform={`translate(960 ${262 + 92 * ramp(t, 1.2, 2.6)}) scale(1.45)`}
            >
              <CallToken x={-104} y={-44} text="malloc" />
            </g>
          ) : (
            <>
              <Lettering x={960} y={232} size={52} style="title">
                {complete ? "Written" : "Start address"}
              </Lettering>
              <Solid
                face={room.violet}
                edge={room.wall}
                shape={
                  <rect x={781} y={287} width={358} height={103} rx={24} />
                }
              />
              <Lettering x={960} y={337} size={64} colour={room.bg}>
                {complete ? "60 MB" : "buf"}
              </Lettering>
            </>
          )}
        </>
      ) : (
        <>
          <g opacity={born}>
            <Program x={child} role="Child" selected={cow ? 2 : undefined} />
          </g>
          {cow ? (
            <>
              <ProcessorMode x={750} y={212} kernel={t < 78.5} />
              <Lettering
                x={960}
                y={346}
                style="title"
                size={56}
                colour={wrote ? room.green : room.ink}
              >
                {t < 78.5
                  ? "Copy 4 KB"
                  : wrote
                    ? "B written"
                    : "Write B to page 2"}
              </Lettering>
            </>
          ) : (
            <g
              transform={`translate(960 ${261 + 86 * ramp(t, 54.1, 55)}) scale(1.45)`}
            >
              <CallToken x={-80} y={-44} text="fork" />
            </g>
          )}
        </>
      )}
      <Lettering x={960} y={483} size={51} style="title" colour={room.bg}>
        Page frames
      </Lettering>
      {[parent, child].map((x, side) => {
        const right = side === 1;
        const visible = right ? born : table;
        return (
          <g key={side} opacity={visible}>
            <Lettering x={x} y={483} size={51} style="title" colour={room.bg}>
              Page table
            </Lettering>
            {slots.map((slot, i) => {
              const moving = right && i === 1;
              const mapped = t >= filled[i];
              const target = moving && redirect === 1 ? 2 : slot;
              const y = rowY(i);
              const link = right
                ? ramp(t, 57.9, 59)
                : ramp(t, filled[i], filled[i] + 0.4);
              return (
                <g key={i}>
                  <Cord
                    a={{ x: x + (right ? -251 : 251), y }}
                    b={{
                      x: right ? 1140 : 780,
                      y: slotY(slot + (moving ? redirect : 0)),
                    }}
                    progress={link}
                    sag={10}
                    width={19}
                    colour={cow && moving ? room.yellow : room.panelCyan}
                  />
                  <PageEntry
                    x={x}
                    y={y}
                    page={i + 1}
                    frame={mapped ? frames[target] : undefined}
                    reverse={right}
                    readOnly={born > 0 && target !== 2}
                    selected={cow && moving}
                  />
                </g>
              );
            })}
          </g>
        );
      })}
      {/* The duplicate emerges from behind 42 without obscuring the original. */}
      <PageFrame
        x={960}
        y={slotY(2)}
        number={43}
        data={wrote ? "B" : copy === 1 ? "A" : copy > 0 ? "" : undefined}
        changed={wrote}
      />
      {copy > 0 && copy < 1 && (
        <FrameData x={1015} y={slotY(1 + copy)} text="A" />
      )}
      {slots.map((slot, i) => {
        const data = t >= filled[i] ? "PAGE"[i] : undefined;
        return (
          <PageFrame
            key={slot}
            x={960}
            y={slotY(slot)}
            number={frames[slot]}
            data={data}
          />
        );
      })}
    </>
  );
}

// Keep the instruction on the user side. Only the fault passes the shutter.
function Fault({ t, shared }: { t: number; shared: boolean }) {
  const lookup = shared ? 66.6 : 19;
  const stop = shared ? 68.1 : 23.3;
  const down = shared ? 69.7 : 29.6;
  const up = 42.6;
  const travel =
    ramp(t, down, down + 0.95) - (shared ? 0 : ramp(t, up, up + 0.95));
  const shutter = (at: number) =>
    ramp(t, at - 0.45, at) - ramp(t, at + 0.95, at + 1.4);
  const paused = t >= stop && (shared || t < 43.55);
  const mapped = shared || t >= 39.3;
  const written = !shared && t >= 45.6;
  const check = !shared && t >= 32 && t < 42;
  const value = shared ? "B" : "A";
  return (
    <>
      <Kernel x={55} y={510} width={1810} height={327} />
      <Lettering
        x={1818}
        y={80}
        size={54}
        style="title"
        align="end"
        colour={room.violet}
      >
        Page 2 of 15,360
      </Lettering>
      <Program
        x={parent}
        selected={t >= lookup ? 2 : undefined}
        role={shared ? "Child" : undefined}
      />
      <Lettering x={parent} y={559} style="title" size={50} colour={room.bg}>
        Page table
      </Lettering>
      <Cord
        a={{ x: parent + 197, y: 639 }}
        b={{ x: parent + 145, y: 760 }}
        colour={room.panelCyan}
        sag={0}
        width={19}
        progress={shared ? 1 : ramp(t, 39.3, 40.2)}
      />
      <PageEntry
        x={parent}
        y={638}
        page={2}
        frame={mapped ? 42 : undefined}
        selected={t >= lookup}
        readOnly={shared}
      />
      <g transform={`translate(${parent} 766) scale(1.28)`}>
        <PageFrame
          x={0}
          y={0}
          number={42}
          data={shared || written ? "A" : t >= 36.9 ? "000000" : undefined}
          changed={written}
        />
      </g>
      <RegisterGate
        x={1300}
        y={510}
        travel={travel}
        open={shutter(down) + (shared ? 0 : shutter(up))}
      >
        <Solid
          face={written ? room.green : paused ? room.bg : room.blue}
          edge={written ? room.greenEdge : paused ? room.matEdge : room.edge}
          depth={7}
          shadow={5}
          shape={<rect x={-383} y={-218} width={766} height={95} rx={23} />}
        />
        {paused && (
          <g fill={room.ink}>
            <rect x={-315} y={-191} width={16} height={46} rx={5} />
            <rect x={-286} y={-191} width={16} height={46} rx={5} />
          </g>
        )}
        <Lettering
          x={paused ? 35 : 0}
          y={-169}
          size={62}
          style="title"
          colour={paused ? room.ink : room.bg}
        >
          Write {value} to page 2
        </Lettering>
        {!paused && (
          <Lettering
            x={0}
            y={-65}
            size={49}
            style="title"
            colour={written ? room.green : room.secondary}
          >
            {written
              ? "Write complete"
              : t > 42
                ? "Retry"
                : t >= lookup
                  ? "Check page table"
                  : "Instruction"}
          </Lettering>
        )}
        <g
          opacity={
            enter(t, stop, 0.45) * (shared ? 1 : 1 - ramp(t, 43.2, 43.55))
          }
          transform={`translate(0 ${-70 + 172 * travel})`}
        >
          <Solid
            face={room.yellow}
            edge={room.crateEdge}
            depth={6}
            shadow={4}
            shape={<rect x={-189} y={-34} width={378} height={68} rx={34} />}
          />
          <Lettering x={0} y={-2} size={51} style="title">
            Page fault
          </Lettering>
        </g>
        <Lettering x={0} y={215} size={54} style="title" colour={room.bg}>
          {check
            ? t < 35.5
              ? "Address in range?"
              : t < 36.9
                ? "Address in range"
                : mapped
                  ? "Frame 42 mapped"
                  : "4,096 zero bytes"
            : "Kernel"}
        </Lettering>
        {check && t >= 35.5 && (
          <path
            d="M-317 211l18 18 38 -41"
            fill="none"
            stroke={room.panelCyan}
            strokeWidth={14}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </RegisterGate>
    </>
  );
}

function Cost({ t }: { t: number }) {
  const exec = t >= 90;
  const replace = ramp(t, 92.5, 93.8);
  const copied = ramp(t, 85, 86.5);
  return (
    <>
      <Kernel x={55} y={510} width={1810} height={327} />
      <Lettering x={1818} y={80} size={56} align="end" style="title">
        {exec ? "Another fork" : "On gull"}
      </Lettering>
      {exec ? (
        <>
          <Cord
            a={{ x: 688, y: 726 }}
            b={{ x: 414, y: 478 }}
            sag={35}
            width={22}
            colour={room.panelCyan}
          />
          <Cord
            a={{ x: 1232, y: 726 }}
            b={{ x: 1424, y: 478 }}
            sag={35}
            width={22}
            progress={1 - replace}
            colour={room.panelCyan}
          />
          <g transform="translate(167 278) scale(1.22)">
            <ProcessBlock
              x={0}
              y={0}
              width={400}
              size={52}
              name="bash"
              pid={526}
              image={{}}
            />
          </g>
          <g transform="translate(1180 278) scale(1.22)">
            <ProcessBlock
              x={0}
              y={0}
              width={400}
              size={52}
              name="bash"
              pid={709}
              image={{ replaceWith: "ls", progress: replace }}
            />
          </g>
          <g transform="translate(960 480) scale(1.4)">
            <CallToken x={-80} y={-44} text="exec" />
          </g>
          <Solid
            face={room.panel}
            edge={room.ink}
            shape={<rect x={624} y={656} width={672} height={128} rx={26} />}
          />
          <Lettering x={960} y={718} size={61} style="title" colour={room.bg}>
            {replace === 1 ? "Parent's frames" : "Shared frames"}
          </Lettering>
        </>
      ) : (
        <>
          <Program x={parent} role="Child" />
          <Lettering x={965} y={270} style="title" size={54}>
            Pages written
          </Lettering>
          <Lettering
            x={965}
            y={371}
            style="title"
            size={98}
            colour={room.violet}
          >
            2,560
          </Lettering>
          <Lettering x={child} y={270} style="title" size={54}>
            Page faults
          </Lettering>
          <Lettering x={child} y={371} style="title" size={98}>
            2,561
          </Lettering>
          <rect
            x={180}
            y={583}
            width={1560}
            height={104}
            rx={22}
            fill={room.panelCyan}
          />
          <rect
            x={180}
            y={583}
            width={260 * copied}
            height={104}
            rx={22}
            fill={room.yellow}
          />
          <Lettering x={310} y={635} size={60} style="title">
            10 MB
          </Lettering>
          <Lettering x={1090} y={635} size={60} style="title">
            50 MB
          </Lettering>
          <Lettering x={310} y={758} size={56} style="title" colour={room.bg}>
            Copied
          </Lettering>
          <Lettering x={1090} y={758} size={56} style="title" colour={room.bg}>
            Still shared
          </Lettering>
        </>
      )}
    </>
  );
}

function Compare({ t }: { t: number }) {
  return (
    <>
      <Kernel x={55} y={462} width={1810} height={380} />
      {[false, true].map((shared, i) => (
        <g key={i} transform={`translate(${515 + i * 890} 0)`}>
          <Lettering x={0} y={246} size={61} style="title">
            {shared ? "Shared and read-only" : "No frame yet"}
          </Lettering>
          <g transform="translate(0 368) scale(1.22)">
            <PageEntry
              x={0}
              y={0}
              page={2}
              frame={shared ? 42 : undefined}
              readOnly={shared}
            />
          </g>
          <Lettering x={0} y={519} size={57} colour={room.bg} style="title">
            {shared ? "Copy one frame" : "Zero a free frame"}
          </Lettering>
          {t >= 102 && (
            <Place x={0} y={618} progress={enter(t, 102.3, 0.6)}>
              <Solid
                face={room.green}
                edge={room.greenEdge}
                shape={
                  <rect x={-300} y={-43} width={600} height={86} rx={25} />
                }
              />
              <Lettering x={0} y={-2} size={56} style="title" colour={room.bg}>
                Retry the write
              </Lettering>
            </Place>
          )}
        </g>
      ))}
      <Place x={960} y={754} progress={enter(t, 96.4, 0.6)}>
        <Solid
          face={t < 102 ? room.red : room.wallEdge}
          edge={t < 102 ? room.redEdge : room.ink}
          shape={<rect x={-764} y={-53} width={1528} height={106} rx={27} />}
        />
        <Lettering x={0} y={-2} size={56} style="title" colour={room.bg}>
          Address outside the process: segmentation fault
        </Lettering>
      </Place>
    </>
  );
}

function PageFault() {
  const frame = useCurrentFrame();
  const t = frame / 30;
  return (
    <MachineRoom title="A page fault, then copy-on-write">
      {t >= 96 ? (
        <Compare t={t} />
      ) : t >= 84 ? (
        <Cost t={t} />
      ) : (t >= 17 && t < 48) || (t >= 66 && t < 72) ? (
        <Fault t={t} shared={t >= 66} />
      ) : (
        <Overview t={t} />
      )}
      <CaptionBand
        cues={cues}
        frame={frame}
        code={["report", "fork", "exec", "A", "2"]}
      />
    </MachineRoom>
  );
}

export default {
  component: PageFault,
  durationInFrames: 3240,
  poster: 1890,
} satisfies Film;
