/*
     0..149   A stranger sends a SYN to gull's port 22.
   150..524   Inside gull: eth0, prerouting, the local route and input.
   525..1154  Hang the chain. Try state, interface, trusted set and web ports.
  1155..1484  Write one log line, continue to the policy and lose the packet.
  1485..1634  Leave the track empty. Only the waiting clock moves.
  1635..2069  Same port from desk. Stop at rule three and reach sshd's socket.
  2070..2249  SYN, ACK from gull. Keep the connection tuple on the slab.
  2250..2414  The ACK matches that tuple. Stop at rule one.
  2415..2744  Remember gull's DNS question. Admit the reply at rule one.
  2745..2939  Pull back to the other three hooks on the same slab.
*/
import { useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CaptionBand,
  enter,
  HookPlate,
  Kernel,
  Lettering,
  MachineRoom,
  NetworkTrack,
  Place,
  ramp,
  room,
  RuleSheet,
  ServerCase,
  Solid,
} from "../../kit";
import cues from "./captions.json";

const stranger = { name: "stranger", address: "10.20.0.66", port: 49152 };
const desk = { name: "desk", address: "10.20.0.3", port: 45502 };
const gull = { name: "gull", address: "10.20.0.2", port: 22 };
const dns = { name: "Name server", address: "10.20.0.1", port: 53 };
const rules = [
  ["ct state established,related", "accept"],
  ['iif "lo" accept'],
  ["ip saddr @trusted", "tcp dport 22 accept"],
  ["tcp dport { 80, 443 } accept"],
  ['log prefix "dropped: "'],
];
type Shot = { f: number };

function Parcel({
  x,
  y,
  top,
  bottom,
  dropped = false,
}: {
  x: number;
  y: number;
  top: string;
  bottom: string;
  dropped?: boolean;
}) {
  return (
    <Place x={x} y={y}>
      <Solid
        face={dropped ? room.red : room.green}
        edge={dropped ? room.redEdge : room.greenEdge}
        shape={<rect x={-282} y={-101} width={564} height={202} rx={28} />}
      />
      <Lettering x={0} y={-53} size={54} colour={room.bg}>
        {top}
      </Lettering>
      <rect x={-263} y={-7} width={526} height={91} rx={18} fill={room.panel} />
      <Lettering x={0} y={36} size={56} colour={room.bg}>
        {bottom}
      </Lettering>
    </Place>
  );
}

function Wire({
  f,
  peer,
  back = false,
  waiting = false,
  flag = "SYN",
  travel = 65,
}: Shot & {
  peer: typeof desk;
  back?: boolean;
  waiting?: boolean;
  flag?: string;
  travel?: number;
}) {
  const t = ramp(f, 9, travel);
  const src = back ? gull : peer;
  const dst = back ? peer : gull;
  const label =
    peer === dns ? (back ? "DNS query" : "DNS reply") : "TCP port 22";
  const left = 380,
    right = 1540;
  return (
    <>
      <NetworkTrack x={0} y={680} rise={323} sockets={[left, right]} />
      {[peer, gull].map((host, i) => (
        <ServerCase
          key={host.name}
          x={i ? right : left}
          y={357}
          name={host.name}
          address={host.address}
          active={host === src && host !== stranger}
          receiving={!waiting && host === dst && t === 1}
        />
      ))}
      {waiting ? (
        <Place x={960} y={354}>
          <Solid
            face={room.bg}
            edge={room.matEdge}
            shape={<circle r={105} />}
          />
          <g stroke={room.wall} strokeWidth={15} strokeLinecap="round">
            <path d="M0 0l-38 -24" />
            <path
              d="M0 0V-74"
              transform={`rotate(${300 * ramp(f, 12, 116)})`}
            />
          </g>
          <circle r={13} fill={room.blue} />
          <Lettering x={0} y={185} style="title" size={61}>
            Waiting
          </Lettering>
        </Place>
      ) : (
        <>
          <Lettering x={960} y={338} style="title" size={68}>
            {label}
          </Lettering>
          <Parcel
            x={left + (right - left) * (back ? 1 - t : t)}
            y={680}
            top={
              peer === dns && back ? src.address : `${src.address}:${src.port}`
            }
            bottom={
              peer === dns
                ? back
                  ? "10.20.0.1:53"
                  : "DNS reply"
                : `${flag}  :${dst.port}`
            }
          />
        </>
      )}
    </>
  );
}

function Track({ path }: { path: string }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} stroke={room.panel} strokeWidth={60} />
      <path d={path} stroke={room.cyan} strokeWidth={21} />
    </g>
  );
}

function Floor({ f }: Shot) {
  const wide = f >= 2745;
  const allowed = f >= 2000 && !wide;
  const route = f >= 345;
  const pull = wide ? ramp(f, 2745, 2795) : 0;
  const lift = ramp(f, 2003, 2037);
  const x =
    196 +
    330 * ramp(f, 177, 243) +
    360 * ramp(f, 350, 394) +
    310 * ramp(f, 435, 487) +
    298 * Math.min(1, lift / 0.58);
  const y = 555 - 238 * Math.max(0, (lift - 0.58) / 0.42);
  return (
    <g
      transform={`translate(960 526) scale(${1 - 0.06 * pull}) translate(-960 -526)`}
    >
      <Kernel x={46} y={360} width={1828} height={488} />
      <Lettering x={98} y={280} align="start" style="title" size={66}>
        Kernel on gull
      </Lettering>
      <Track path="M110 555H1494V322" />
      <g opacity={wide ? 0.8 : 0.48}>
        <Track path="M886 555V751H1800" />
      </g>
      <Lettering x={580} y={749} colour={room.matEdge} style="title" size={56}>
        Passing through
      </Lettering>
      {wide && (
        <g opacity={pull}>
          <Track path="M1690 322V625H1310V751" />
          <HookPlate x={1690} y={494} name="output" quiet />
          <HookPlate x={1068} y={751} name="forward" quiet />
          <HookPlate x={1560} y={751} name="postrouting" quiet />
        </g>
      )}
      <Lettering x={189} y={445} colour={room.bg} size={59}>
        eth0
      </Lettering>
      <HookPlate
        x={526}
        y={445}
        name="prerouting"
        selected={f >= 243 && !route}
      />
      <Lettering x={886} y={445} colour={room.bg} size={54} style="title">
        {f >= 435 && !wide ? "For gull" : "For gull?"}
      </Lettering>
      {[196, 526, 886, 1196].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={555} r={46} fill={room.panel} />
          <circle
            cx={cx}
            cy={555}
            r={24}
            fill={cx === 886 && route ? room.yellow : room.panelCyan}
          />
        </g>
      ))}
      {!wide && (
        <g opacity={1 - ramp(f, 2020, 2037)}>
          <Solid
            face={room.green}
            edge={room.greenEdge}
            shape={
              <rect x={x - 143} y={y - 53} width={286} height={106} rx={21} />
            }
          />
          <Lettering x={x} y={y - 2} size={55} colour={room.bg}>
            SYN :22
          </Lettering>
        </g>
      )}
      <HookPlate x={1196} y={445} name="input" selected={f >= 487 && !wide} />
      <Place x={1514} y={263}>
        <Solid
          face={allowed && lift === 1 ? room.green : room.bg}
          edge={allowed && lift === 1 ? room.greenEdge : room.matEdge}
          shape={<rect x={-222} y={-76} width={444} height={152} rx={32} />}
          depth={14}
        />
        <rect
          x={-201}
          y={-51}
          width={402}
          height={102}
          rx={20}
          fill={room.panel}
        />
        <Lettering x={0} y={-1} size={61} colour={room.bg}>
          sshd :22
        </Lettering>
      </Place>
    </g>
  );
}

function Table({ f, nameServer }: Shot & { nameServer: boolean }) {
  const src = nameServer ? gull : desk;
  const dst = nameServer ? dns : gull;
  return (
    <Kernel x={108} y={236} width={1704} height={541}>
      <Lettering
        x={68}
        y={83}
        size={66}
        style="title"
        align="start"
        colour={room.bg}
      >
        Connection table on gull
      </Lettering>
      <rect
        x={46}
        y={161}
        width={1612}
        height={332}
        rx={25}
        fill={room.panel}
      />
      <Place x={104} y={228} progress={enter(f, 4, 22)}>
        <Lettering x={0} y={0} align="start" size={59} colour={room.panelCyan}>
          {nameServer ? "DNS query" : "tcp"}
        </Lettering>
        {[src, dst].map((host, i) => (
          <g key={host.name} transform={`translate(${i * 760} 0)`}>
            <Lettering x={0} y={99} align="start" size={65} colour={room.bg}>
              {i ? "dst" : "src"}={host.address}
            </Lettering>
            {(!nameServer || i === 1) && (
              <Lettering x={0} y={199} align="start" size={65} colour={room.bg}>
                {i ? "dport" : "sport"}={host.port}
              </Lettering>
            )}
          </g>
        ))}
      </Place>
    </Kernel>
  );
}

type Packet = "stranger" | "desk" | "ack" | "dns";

function evidence(packet: Packet, row: number, logged: boolean) {
  if (packet === "ack")
    return [
      "Connection table",
      "tcp ESTABLISHED",
      "10.20.0.3:45502",
      "10.20.0.2:22",
    ];
  if (packet === "dns")
    return ["Connection table", "DNS query", "10.20.0.2", "10.20.0.1:53"];
  if (row === 0) return ["Connection table", "New"];
  if (row === 1) return ["Interface", "eth0"];
  if (row === 2) return ["@trusted", desk.address];
  if (row === 3) return ["Destination port", "22"];
  return [
    "Kernel log",
    logged ? "dropped:" : "",
    logged ? "SRC=10.20.0.66" : "",
  ];
}

function Check({ f, packet }: Shot & { packet: Packet }) {
  const first = packet === "stranger";
  const known = packet === "ack" || packet === "dns";
  const reply = packet === "dns";
  const source = first ? stranger : reply ? dns : desk;
  const moves = first
    ? [765, 860, 1010, 1160, 1327]
    : known
      ? []
      : [1831, 1906];
  const cursor =
    f < 610
      ? -1
      : moves.reduce((n, start) => n + ramp(f, start, start + 22), 0);
  const row = Math.round(cursor);
  const accept = !first && f >= (known ? (reply ? 2699 : 2372) : 1963);
  const drop = cursor === 5;
  const gone = first ? ramp(f, 1380, 1428) : 0;
  const logging = row >= 4;
  const logged = logging && f >= 1220;
  const clue = evidence(packet, row, logged);
  let result = known || (!first && row === 2) ? "Match" : "No match";
  if (logging) result = logged ? "Continue" : "";
  if (accept) result = "accept";
  if (drop) result = "drop";
  return (
    <>
      <Lettering x={1458} y={80} size={56} align="end">
        gull
      </Lettering>
      <HookPlate x={1686} y={77} name="input" selected />
      <Kernel x={43} y={190} width={1834} height={666} />
      <RuleSheet
        x={696}
        y={223}
        rules={rules}
        policy="policy drop"
        cursor={cursor}
        accepted={accept}
        progress={first ? enter(f, 538, 32) : 1}
      />
      <svg x={70} y={227} width={598} height={236} overflow="hidden">
        <Parcel
          x={299}
          y={104 + 242 * gone}
          top={`${source.address}:${source.port}`}
          bottom={
            reply ? "DNS reply" : `${packet === "ack" ? "ACK" : "SYN"}  gull:22`
          }
          dropped={drop}
        />
      </svg>
      {f >= 690 && (
        <Place x={369} y={known ? 464 : 490}>
          <rect
            x={-282}
            width={564}
            height={known ? 257 : logging ? 217 : 190}
            rx={25}
            fill={room.panel}
          />
          {clue.map((text, i) => (
            <Lettering
              key={i}
              x={0}
              y={known ? 34 + 62 * i : logging ? 39 + 68 * i : 48 + 85 * i}
              size={known ? 52 : logging || i === 0 ? 55 : 62}
              style={
                (i === 0 && row !== 2) || text === "New" ? "title" : "code"
              }
              colour={i === 0 ? room.panelCyan : room.bg}
            >
              {text}
            </Lettering>
          ))}
          <Place x={0} y={known ? 322 : logging ? 292 : 274}>
            {(accept || drop) && (
              <Solid
                face={accept ? room.green : room.red}
                edge={accept ? room.greenEdge : room.redEdge}
                depth={5}
                shape={
                  <rect x={-185} y={-41} width={370} height={82} rx={20} />
                }
              />
            )}
            <Lettering
              x={0}
              y={-2}
              size={60}
              colour={room.bg}
              style={accept || drop ? "code" : "title"}
            >
              {result}
            </Lettering>
          </Place>
        </Place>
      )}
    </>
  );
}

function Journey({ f }: Shot) {
  if (f < 150) return <Wire f={f} peer={stranger} travel={111} />;
  if (f < 525) return <Floor f={f} />;
  if (f < 1485) return <Check f={f} packet="stranger" />;
  if (f < 1635) return <Wire f={f - 1485} peer={stranger} waiting />;
  if (f < 1770) return <Wire f={f - 1635} peer={desk} travel={99} />;
  if (f < 2000) return <Check f={f} packet="desk" />;
  if (f < 2070) return <Floor f={f} />;
  if (f < 2155)
    return <Wire f={f - 2070} peer={desk} back flag="SYN ACK" travel={54} />;
  if (f < 2250) return <Table f={f - 2155} nameServer={false} />;
  if (f < 2328) return <Wire f={f - 2250} peer={desk} flag="ACK" travel={47} />;
  if (f < 2415) return <Check f={f} packet="ack" />;
  if (f < 2499) return <Wire f={f - 2415} peer={dns} back travel={53} />;
  if (f < 2580) return <Table f={f - 2499} nameServer />;
  if (f < 2655) return <Wire f={f - 2580} peer={dns} travel={44} />;
  if (f < 2745) return <Check f={f} packet="dns" />;
  return <Floor f={f} />;
}

function Netfilter() {
  const f = useCurrentFrame();
  return (
    <MachineRoom title="A packet through netfilter">
      <Journey f={f} />
      <CaptionBand
        frame={f}
        cues={cues}
        code={["gull", "desk", "sshd", "input", "prerouting", "eth0", "lo"]}
      />
    </MachineRoom>
  );
}

export default {
  component: Netfilter,
  durationInFrames: 2940,
  poster: 1980,
} satisfies Film;
