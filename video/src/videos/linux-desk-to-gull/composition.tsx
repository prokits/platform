/*
     0..329   Type curl on desk. Pick the connected route before sending.
   330..704   Deliver the ARP question to both neighbours. Only gull replies.
   705..1049  Seat the packet in the frame. Cross the track to gull.
  1050..1379  Try outside.test. This time the default route wins.
  1380..1559  Ask for the router's hardware address on the local network.
  1560..1889  Send to the router. Slide the frame out from under the packet.
  1890..2219  Turn the TTL counter, fit the next frame and forward it.
  2220..2399  Compare the same IP destination on the two stretches.
*/
import { Easing, useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CaptionBand,
  enter,
  EthernetFrame,
  IpPacket,
  Kernel,
  Lettering,
  MachineRoom,
  NetworkTrack,
  Place,
  ramp,
  room,
  ServerCase,
  Solid,
  Terminal,
} from "../../kit";
import cues from "./captions.json";

const desk = { name: "desk", address: "10.20.0.3", mac: "00:22:15:39:3a:1d" };
const gull = { name: "gull", address: "10.20.0.2", mac: "00:22:15:6e:7a:d4" };
const router = { name: "gw", address: "10.20.0.1", mac: "02:00:0a:14:00:01" };
const outside = { name: "outside.test", address: "192.0.2.10" };
const left = 320;
const middle = 960;
const right = 1600;
const rail = 654;

function Machines({
  routed = false,
  receiver,
}: {
  routed?: boolean;
  receiver?: string;
}) {
  return (
    <>
      {routed ? (
        <>
          <NetworkTrack
            x={0}
            y={rail}
            rise={278}
            sockets={[left, middle - 99]}
          />
          <NetworkTrack
            x={0}
            y={rail}
            rise={278}
            sockets={[middle + 99, right]}
          />
        </>
      ) : (
        <NetworkTrack
          x={0}
          y={rail}
          rise={278}
          sockets={[left, middle, right]}
        />
      )}
      {[desk, router, routed ? outside : gull].map((host, i) => (
        <ServerCase
          key={host.name}
          x={[left, middle, right][i]}
          y={330}
          name={host === router ? "Router (gw)" : host.name}
          address={host.address}
          active={host === desk}
          receiving={
            receiver === host.name || (receiver === "all" && host !== desk)
          }
        />
      ))}
    </>
  );
}

function RoutingTable({ f, remote }: { f: number; remote: boolean }) {
  const destination = remote ? outside : gull;
  const choose = ramp(f, 34, 76);
  const rows = ["default via 10.20.0.1 dev eth0", "10.20.0.0/24 dev eth0"];
  return (
    <Kernel x={106} y={225} width={1708} height={558}>
      <Lettering
        x={74}
        y={77}
        size={62}
        colour={room.bg}
        align="start"
        style="title"
      >
        Routing table on desk
      </Lettering>
      <Lettering x={1634} y={77} size={57} colour={room.panelCyan} align="end">
        {destination.name} {destination.address}
      </Lettering>
      <rect
        x={52}
        y={146}
        width={1604}
        height={260}
        rx={26}
        fill={room.panel}
      />
      {rows.map((row, i) => {
        const selected = i === (remote ? 0 : 1);
        return (
          <g key={row} transform={`translate(72 ${216 + 120 * i})`}>
            {selected && (
              <rect
                y={-52}
                width={1564 * choose}
                height={104}
                rx={18}
                fill={room.yellow}
              />
            )}
            <Lettering
              x={42}
              y={0}
              size={69}
              align="start"
              colour={room.panelInk}
            >
              {row}
            </Lettering>
            {selected && (
              <svg width={1564 * choose} height={104} y={-52} overflow="hidden">
                <Lettering x={42} y={52} size={69} align="start">
                  {row}
                </Lettering>
              </svg>
            )}
          </g>
        );
      })}
      <Place x={854} y={480} progress={enter(f, 108, 18)}>
        <Lettering x={0} y={0} size={59} style="title" colour={room.bg}>
          {remote ? "Via 10.20.0.1 on eth0" : "On eth0, no router"}
        </Lettering>
      </Place>
    </Kernel>
  );
}

function Ticket({
  x,
  host,
  answer = false,
}: {
  x: number;
  host: typeof gull;
  answer?: boolean;
}) {
  const width = answer ? 688 : 552;
  return (
    <Place x={x} y={rail}>
      <Solid
        face={answer ? room.bg : room.panelCyan}
        edge={room.cyan}
        shape={
          <rect x={-width / 2} y={-115} width={width} height={230} rx={32} />
        }
        depth={13}
      />
      <Lettering
        x={0}
        y={-49}
        size={answer ? 57 : 64}
        style={answer ? "code" : "title"}
      >
        {answer ? `${host.address} is at` : "Who has"}
      </Lettering>
      <Lettering x={0} y={47} size={answer ? 60 : 69}>
        {answer ? host.mac : `${host.address}?`}
      </Lettering>
    </Place>
  );
}

function Arp({ f, remote }: { f: number; remote: boolean }) {
  const host = remote ? router : gull;
  const reply = remote ? 95 : 180;
  const outward = ramp(f, remote ? 4 : 33, remote ? 62 : 132);
  const back = ramp(f, reply + (remote ? 9 : 33), remote ? 147 : 312);
  const from = remote ? middle : right - 90;
  const x = left + (right - left) * outward;
  return (
    <>
      <Machines
        receiver={f >= reply ? host.name : outward === 1 ? "all" : undefined}
      />
      {f < reply ? (
        <>
          {/* Reveal the other copy once the moving ticket clears its socket. */}
          <g opacity={ramp(x, middle + 552, right)}>
            <Ticket x={middle} host={host} />
          </g>
          <Ticket x={x} host={host} />
        </>
      ) : (
        <Ticket x={from + (410 - from) * back} host={host} answer />
      )}
    </>
  );
}

function Packet({
  remote,
  decrement = 0,
}: {
  remote: boolean;
  decrement?: number;
}) {
  const host = remote ? outside : gull;
  return (
    <IpPacket
      x={0}
      y={0}
      name={host.name}
      address={host.address}
      ttl={64}
      decrement={decrement}
    >
      <Lettering
        x={-405}
        y={79}
        size={49}
        align="start"
        style="title"
        colour={room.bg}
      >
        TCP port 80
      </Lettering>
    </IpPacket>
  );
}

function Packing({ f }: { f: number }) {
  const seat = ramp(f, 755, 826);
  return (
    <>
      <ServerCase
        x={427}
        y={384}
        active
        name={desk.name}
        address={desk.address}
      />
      <Place x={427} y={662}>
        <Solid
          face={room.panel}
          edge={room.wall}
          shape={<rect x={-336} y={-96} width={672} height={192} rx={27} />}
        />
        <Lettering x={0} y={-48} size={56} colour={room.panelCyan}>
          eth0
        </Lettering>
        <Lettering x={0} y={39} size={56} colour={room.bg}>
          {desk.mac}
        </Lettering>
      </Place>
      <EthernetFrame x={1346} y={654} name={gull.name} mac={gull.mac}>
        <g transform={`translate(0 ${-385 * (1 - seat)})`}>
          <Packet remote={false} />
        </g>
      </EthernetFrame>
    </>
  );
}

function Delivery({ f, remote }: { f: number; remote: boolean }) {
  const arrive = remote ? ramp(f, 1610, 1698) : ramp(f, 899, 1005);
  const remove = ramp(f, 1777, 1844);
  const fit = ramp(f, 2044, 2090);
  const forward = ramp(f, 2121, 2188);
  const x = remote ? 540 + 420 * (arrive + forward) : 540 + 840 * arrive;
  const receiver = !remote ? gull : forward === 1 ? outside : router;
  return (
    <>
      <Machines
        routed={remote}
        receiver={arrive === 1 ? receiver.name : undefined}
      />
      <Place x={x} y={rail}>
        {remove < 1 && (
          <EthernetFrame
            x={-1450 * remove}
            y={0}
            name={remote ? router.name : gull.name}
            mac={remote ? router.mac : gull.mac}
          />
        )}
        {fit > 0 && (
          <EthernetFrame x={1450 * (1 - fit)} y={0} name="next hop" />
        )}
        <Packet remote={remote} decrement={ramp(f, 1942, 1967)} />
      </Place>
    </>
  );
}

function Comparison() {
  return (
    <>
      {["At desk", "At the router"].map((label, i) => (
        <g key={label} transform={`translate(${502 + i * 916} 558) scale(.92)`}>
          <Lettering x={0} y={-266} size={68} style="title">
            {label}
          </Lettering>
          <EthernetFrame
            x={0}
            y={0}
            name={i ? "next hop" : router.name}
            mac={i ? undefined : router.mac}
          >
            <Packet remote decrement={i} />
          </EthernetFrame>
        </g>
      ))}
    </>
  );
}

function DeskToGull() {
  const f = useCurrentFrame();
  const remote = f >= 1050;
  const t = remote ? f - 1050 : f;
  return (
    <MachineRoom title="A request from desk to gull">
      <Terminal
        x={864}
        y={25}
        width={992}
        size={55}
        command={remote ? "curl http://outside.test/" : "curl http://gull/"}
        typed={ramp(t, 12, 96, Easing.linear)}
      />
      {t < 150 ? (
        <Machines routed={remote} />
      ) : t < 330 ? (
        <RoutingTable f={t - 150} remote={remote} />
      ) : f < (remote ? 1560 : 705) ? (
        <Arp f={t - 330} remote={remote} />
      ) : f < 870 ? (
        <Packing f={f} />
      ) : f < 2220 ? (
        <Delivery f={f} remote={remote} />
      ) : (
        <Comparison />
      )}
      <CaptionBand
        frame={f}
        cues={cues}
        code={["desk", "gull", "outside.test", "10.20.0.2?", "80"]}
      />
    </MachineRoom>
  );
}

export default {
  component: DeskToGull,
  durationInFrames: 2400,
  poster: 1710,
} satisfies Film;
