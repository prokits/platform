/*
     0..149   Three processes on gull point to one hostname table.
   150..644   Ask about the name, the process list and the network card.
   645..959   Give the new run its own UTS table. Write box there.
   960..1154  Repeat the first lookup. Two answers return from one kernel.
  1155..1649  Match the single entry inside to the same process outside.
  1650..1859  Follow the new root to the existing folder.
  1860..2174  Find lo, then connect the veth pair to the bridge.
  2175..2729  Keep the view fixed. Set three independent stops, then read usage.
  2730..3059  Compare the guest kernel with a direct request to gull.
  3060..3299  Hold the three answers beside the two jobs and the shared kernel.
*/
import type { ReactNode } from "react";
import { useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CallToken,
  CaptionBand,
  Cord,
  Directory,
  enter,
  Kernel,
  Lettering,
  LimitStop,
  MachineRoom,
  NameLabel,
  NamespaceTable,
  NetworkCard,
  NetworkTrack,
  Place,
  ProcessBlock,
  ramp,
  room,
  Socket,
  Solid,
  VirtualHardware,
} from "../../kit";
import cues from "./captions.json";

type Shot = { t: number };
const api = 1480;
const centres = [330, 875, api];
const names = ["systemd", "sshd", "station-api"];

function Heading({
  children,
  code = false,
}: {
  children: ReactNode;
  code?: boolean;
}) {
  return (
    <Lettering
      x={1824}
      y={81}
      size={56}
      align="end"
      style={code ? "code" : "title"}
      colour={room.orange}
    >
      {children}
    </Lettering>
  );
}

function Host({ closing }: { closing: boolean }) {
  return (
    <Kernel x={55} y={432} width={1810} height={414}>
      <Lettering x={905} y={365} size={58} style="title" colour={room.bg}>
        {closing ? "One kernel shared with everyone else" : "gull's kernel"}
      </Lettering>
    </Kernel>
  );
}

function Processes({ single = false }: { single?: boolean }) {
  return names.map((name, i) => {
    if (single && i !== 2) return null;
    const width = [410, 310, 482][i];
    return (
      <ProcessBlock
        key={name}
        x={centres[i] - width / 2}
        y={193}
        width={width}
        size={58}
        name={name}
        active={i === 2}
        {...(i === 0 ? { pid: 1 } : {})}
      />
    );
  });
}

function Token({
  x,
  y,
  text,
  result = false,
}: {
  x: number;
  y: number;
  text: string;
  result?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(1.28)`}>
      <CallToken
        x={-Math.max(58, text.length * 12 + 32)}
        y={-44}
        text={text}
        state={result ? "success" : "request"}
      />
    </g>
  );
}

function Value({
  children,
  selected = false,
}: {
  children: ReactNode;
  selected?: boolean;
}) {
  return (
    <>
      {selected && (
        <rect
          x={-145}
          y={91}
          width={290}
          height={84}
          rx={20}
          fill={room.yellow}
        />
      )}
      <Lettering x={0} y={131} size={68} colour={selected ? room.ink : room.bg}>
        {children}
      </Lettering>
    </>
  );
}

function Lookup({ t }: Shot) {
  const list = t >= 10.5 && t < 16;
  const card = t >= 16 && t < 21.5;
  const setup = t >= 21.5 && t < 32;
  const start = t >= 32 ? 32 : card ? 16 : list ? 10.5 : 5;
  const elapsed = t - start;
  const question = list ? "List?" : card ? "Card?" : "Name?";
  const answer = list ? "Full list" : card ? "eth0" : "gull";
  const down = ramp(elapsed, 0.35, 1.35);
  const up = ramp(elapsed, 2.5, 3.55);
  const selected = elapsed >= 1.35 && elapsed < 2.5;
  const split = ramp(t, 22, 23.25);
  const privateTable = enter(t, 24.3, 0.7);
  const change = ramp(t, 28.2, 29.2);
  const left = 960 - 350 * split;
  const tableY = 550;
  const sockets = [left - 200, left + 160 * split, 1160 + (api - 1160) * split];
  return (
    <>
      {t < 5 ? (
        <Heading code>gull</Heading>
      ) : setup ? (
        <Heading code>{t < 27.5 ? "unshare --uts" : "hostname box"}</Heading>
      ) : (
        <Heading>
          {list
            ? "Which processes?"
            : card
              ? "Which network card?"
              : "What is this computer called?"}
        </Heading>
      )}
      <NamespaceTable
        x={left}
        y={tableY}
        width={1720 - 700 * split}
        label={list ? "Processes" : card ? "Network" : "Hostname"}
      >
        {list ? (
          names.map((name, i) => (
            <Lettering
              key={name}
              x={centres[i] - left}
              y={131}
              size={57}
              colour={selected ? room.yellow : room.bg}
            >
              {name}
            </Lettering>
          ))
        ) : (
          <Value selected={selected}>{answer}</Value>
        )}
      </NamespaceTable>
      <NamespaceTable
        x={api}
        y={tableY}
        width={640}
        label="Hostname"
        progress={privateTable}
      >
        <svg x={-160} y={86} width={320} height={100} overflow="hidden">
          <g transform={`translate(160 ${-86 - change * 100})`}>
            <Value>gull</Value>
            <g transform="translate(0 100)">
              <Value selected={selected && t >= 32}>box</Value>
            </g>
          </g>
        </svg>
      </NamespaceTable>
      {centres.map((x, i) => {
        const own = i === 2;
        const end = sockets[i];
        const progress =
          own && setup
            ? 1 - ramp(t, 22, 23.25) + ramp(t, 26, 26.9)
            : ramp(t, 0.45, 1.9);
        return (
          <g key={x}>
            <Cord
              a={{ x, y: 350 }}
              b={{ x: end, y: tableY - 9 }}
              progress={progress}
              sag={18}
              width={19}
              colour={room.panelCyan}
            />
            <Socket x={end} y={tableY - 9} progress={progress} />
          </g>
        );
      })}
      <Processes />
      {!setup &&
        t >= 5 &&
        centres.map((x, i) => (
          <Token
            key={x}
            x={x + (sockets[i] - x) * 0.42 * (down - up)}
            y={406 + 48 * (down - up)}
            result={elapsed >= 2.5}
            text={
              elapsed < 2.5 ? question : t >= 32 && i === 2 ? "box" : answer
            }
          />
        ))}
    </>
  );
}

function Pids({ t }: Shot) {
  const inside = enter(t, 39.4, 0.8);
  const match = ramp(t, 44.8, 46.1);
  const outside = enter(t, 47.15, 0.7);
  const focusInside = t >= 52;
  return (
    <>
      {t < 47.85 ? (
        <Heading>Which processes?</Heading>
      ) : (
        <Heading code>NSpid: 865 1</Heading>
      )}
      <Processes />
      {[false, true].map((inner) => (
        <NamespaceTable
          key={String(inner)}
          x={inner ? 1390 : 530}
          y={425}
          width={760}
          height={321}
          label={inner ? "Inside box" : "On gull"}
        >
          {!inner && (
            <>
              <Lettering
                x={-295}
                y={118}
                align="start"
                size={54}
                colour={room.panelCyan}
              >
                1
              </Lettering>
              <Lettering
                x={-118}
                y={118}
                align="start"
                size={54}
                colour={room.bg}
              >
                systemd
              </Lettering>
              <Lettering
                x={-118}
                y={184}
                align="start"
                size={54}
                colour={room.bg}
              >
                sshd
              </Lettering>
              {inside > 0 && outside < 1 && (
                <g opacity={inside * (1 - outside)}>
                  <Lettering
                    x={-118}
                    y={263}
                    align="start"
                    size={54}
                    colour={room.bg}
                  >
                    station-api
                  </Lettering>
                </g>
              )}
            </>
          )}
          <Place x={0} y={263} progress={inner ? inside : outside}>
            <Solid
              face={room.blue}
              edge={room.edge}
              depth={6}
              shape={<rect x={-338} y={-43} width={676} height={86} rx={20} />}
            />
            <Lettering x={-245} y={0} size={62} colour={room.bg}>
              {inner ? 1 : 865}
            </Lettering>
            <Lettering x={-118} y={0} align="start" size={54} colour={room.bg}>
              station-api
            </Lettering>
          </Place>
          {t >= 49.5 && inner === focusInside && (
            <rect
              x={-201}
              y={64}
              width={402}
              height={10}
              rx={5}
              fill={room.yellow}
            />
          )}
        </NamespaceTable>
      ))}
      <Cord
        a={{ x: 1052, y: 688 }}
        b={{ x: 868, y: 688 }}
        sag={14}
        progress={match}
        colour={room.panelCyan}
        width={20}
      />
      <Socket x={1052} y={688} progress={inside} />
      <Socket x={868} y={688} progress={match} />
    </>
  );
}

function Mounts({ t }: Shot) {
  return (
    <>
      <Heading code>pivot_root</Heading>
      <Directory x={194} y={205}>
        <NameLabel x={36} y={248} name="/srv/box" size={56} />
        <Lettering x={253} y={400} size={68} style="title">
          4.6 MB
        </Lettering>
      </Directory>
      <NamespaceTable x={api} y={509} width={640} label="Mounts">
        <Lettering x={-54} y={131} size={58} style="title" colour={room.bg}>
          Root
        </Lettering>
        <Lettering x={91} y={131} size={71} colour={room.yellow}>
          /
        </Lettering>
      </NamespaceTable>
      <Cord
        a={{ x: api, y: 365 }}
        b={{ x: api, y: 500 }}
        sag={0}
        colour={room.panelCyan}
      />
      <Socket x={api} y={500} />
      <Processes single />
      <Cord
        a={{ x: 1190, y: 640 }}
        b={{ x: 624, y: 453 }}
        sag={78}
        width={21}
        colour={room.panelCyan}
        progress={ramp(t, 56.15, 58.25)}
      />
      <Socket x={1190} y={640} />
      <Socket x={624} y={453} />
    </>
  );
}

function Network({ t }: Shot) {
  const pair = enter(t, 67.2, 0.75);
  return (
    <>
      {t < 67 ? (
        <Heading>Which network cards?</Heading>
      ) : (
        <Heading code>veth pair</Heading>
      )}
      <NamespaceTable
        x={540}
        y={462}
        width={870}
        height={270}
        label="Network on gull"
      >
        <Lettering x={-207} y={123} size={52} colour={room.bg}>
          br0
        </Lettering>
        <NetworkTrack x={-350} y={199} sockets={[0, 143, 286]} rise={0} />
      </NamespaceTable>
      <NamespaceTable
        x={1420}
        y={462}
        width={782}
        height={270}
        label="Network in box"
      >
        <NetworkCard x={177} y={155} name="lo" />
      </NamespaceTable>
      {[540, api].map((x) => (
        <g key={x}>
          <Cord
            a={{ x, y: 370 }}
            b={{ x, y: 453 }}
            sag={0}
            colour={room.panelCyan}
          />
          <Socket x={x} y={453} />
        </g>
      ))}
      <ProcessBlock
        x={335}
        y={193}
        width={410}
        size={58}
        name="systemd"
        pid={1}
        active={false}
      />
      <Processes single />
      <Cord
        a={{ x: 476, y: 661 }}
        b={{ x: 641, y: 617 }}
        progress={pair}
        sag={12}
        width={20}
        colour={room.panelCyan}
      />
      <NetworkCard x={752} y={617} name="box0" socket="right" progress={pair} />
      <NetworkCard x={1245} y={617} name="eth0" socket="left" progress={pair} />
      <Cord
        a={{ x: 1100, y: 617 }}
        b={{ x: 897, y: 617 }}
        progress={ramp(t, 69, 70.2)}
        colour={room.panelCyan}
        width={24}
        sag={64}
      />
    </>
  );
}

function Answers() {
  return (
    <NamespaceTable x={523} y={431} width={832} height={310} label="Namespaces">
      {["Name?", "Processes?", "Network?"].map((question, i) => (
        <g key={question} transform={`translate(0 ${119 + 72 * i})`}>
          <Lettering
            x={-354}
            y={0}
            align="start"
            size={53}
            colour={room.bg}
            style="body"
          >
            {question}
          </Lettering>
          <Lettering
            x={355}
            y={0}
            align="end"
            size={52}
            colour={room.panelCyan}
          >
            {["box", "station-api", "lo, eth0"][i]}
          </Lettering>
        </g>
      ))}
    </NamespaceTable>
  );
}

function Limits({ t }: Shot) {
  const use = enter(t, 87.2, 0.8);
  return (
    <>
      <Heading>{t < 78.5 ? "What can it use?" : "Control group"}</Heading>
      <Processes single />
      <Lettering x={523} y={288} size={64} style="title">
        What it sees
      </Lettering>
      <Answers />
      {["Memory", "Processes", "Processor"].map((label, i) => {
        const stop = enter(t, [79.05, 81.4, 84.85][i], 0.8);
        return (
          <Place key={label} x={1017} y={501 + 98 * i}>
            <Lettering
              x={0}
              y={0}
              align="start"
              style="title"
              size={49}
              colour={room.bg}
            >
              {label}
            </Lettering>
            <LimitStop
              x={264}
              y={0}
              width={289}
              limit={i === 2 ? 0.2 : 1}
              progress={stop}
              used={i === 0 ? (use * 0.4) / 16 : 0}
            />
            <Lettering
              x={785}
              y={0}
              align="end"
              size={49}
              colour={stop ? room.yellow : room.bg}
              style="title"
            >
              {stop ? ["16 MB", "20", "1/5"][i] : "No limit"}
            </Lettering>
          </Place>
        );
      })}
      <Place x={1520} y={796} progress={use}>
        <Lettering x={0} y={0} size={52} style="title" colour={room.panelCyan}>
          Memory in use: 0.4 MB
        </Lettering>
      </Place>
    </>
  );
}

function Comparison({ t }: Shot) {
  const request = ramp(t, 97.2, 98.5) - ramp(t, 99.5, 100.7);
  return (
    <>
      <Heading>Virtual machine or container?</Heading>
      {[false, true].map((container) => (
        <Place key={String(container)} x={container ? api : 477} y={228}>
          <Lettering x={0} y={0} size={65} style="title">
            {container ? "Container" : "Virtual machine"}
          </Lettering>
          <ProcessBlock
            x={-241}
            y={66}
            width={482}
            name="station-api"
            size={58}
            active={container}
          />
          <Kernel x={-397} y={container ? 440 : 270} width={794} height={146}>
            <Lettering x={397} y={71} style="title" size={62} colour={room.bg}>
              {container ? "gull's kernel" : "Guest kernel"}
            </Lettering>
          </Kernel>
          {!container && (
            <VirtualHardware x={0} y={524} progress={enter(t, 92.1, 0.9)} />
          )}
        </Place>
      ))}
      {t >= 97 && (
        <Token
          x={api}
          y={535 + request * 87}
          text={t < 99.5 ? "Name?" : "box"}
          result={t >= 99.5}
        />
      )}
    </>
  );
}

function Closing() {
  return (
    <>
      <Heading>What makes a container?</Heading>
      <Processes single />
      <Lettering x={523} y={288} size={64} style="title">
        What it sees
      </Lettering>
      <Answers />
      <Lettering x={1400} y={533} size={58} style="body" colour={room.bg}>
        What it may use
      </Lettering>
      <Lettering x={1400} y={618} size={66} style="title" colour={room.yellow}>
        Control groups
      </Lettering>
      <LimitStop x={1150} y={703} width={500} limit={0.2} />
    </>
  );
}

function Namespaces() {
  const frame = useCurrentFrame();
  const t = frame / 30;
  return (
    <MachineRoom title="One kernel, several views of it">
      {(t < 91 || t >= 102) && <Host closing={t >= 102} />}
      {t < 38.5 ? (
        <Lookup t={t} />
      ) : t < 55 ? (
        <Pids t={t} />
      ) : t < 62 ? (
        <Mounts t={t} />
      ) : t < 72.5 ? (
        <Network t={t} />
      ) : t < 91 ? (
        <Limits t={t} />
      ) : t < 102 ? (
        <Comparison t={t} />
      ) : (
        <Closing />
      )}
      <CaptionBand
        cues={cues}
        frame={frame}
        code={[
          "gull",
          "station-api",
          "box",
          "eth0",
          "lo",
          "veth",
          "1",
          "865",
          "/srv/box",
        ]}
      />
    </MachineRoom>
  );
}

export default {
  component: Namespaces,
  durationInFrames: 3300,
  poster: 1095,
} satisfies Film;
