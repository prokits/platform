import type { ReactNode } from "react";
import { Lettering, Place, type Placement, room, Solid } from "./stage";

export function ServerCase({
  name,
  address,
  active = false,
  receiving = false,
  ...place
}: Placement & {
  name: string;
  address?: string;
  active?: boolean;
  receiving?: boolean;
}) {
  return (
    <Place {...place}>
      <Solid
        face={active ? room.blue : room.bg}
        edge={active ? room.edge : room.matEdge}
        shape={<rect x={-231} y={-106} width={462} height={212} rx={32} />}
        depth={15}
      />
      <rect
        x={-210}
        y={address ? -85 : -47}
        width={420}
        height={94}
        rx={19}
        fill={room.panel}
      />
      <Lettering x={0} y={address ? -40 : -2} size={54} colour={room.panelInk}>
        {name}
      </Lettering>
      {address && (
        <Lettering x={0} y={55} size={57} colour={active ? room.bg : room.ink}>
          {address}
        </Lettering>
      )}
      <g transform="translate(0 -124)">
        <Solid
          face={room.wall}
          edge={room.wallEdge}
          shape={<rect x={-167} y={-23} width={334} height={46} rx={14} />}
          depth={6}
          shadow={4}
        />
        {Array.from({ length: 8 }, (_, i) => (
          <rect
            key={i}
            x={-140 + 23 * i}
            y={-12}
            width={10}
            height={24}
            rx={4}
            fill={room.matEdge}
          />
        ))}
        <circle
          cx={128}
          r={14}
          fill={receiving ? room.yellow : room.panelCyan}
        />
      </g>
    </Place>
  );
}

// Each run is one local network. End the drops behind the server cases.
export function NetworkTrack({
  sockets,
  rise,
  ...place
}: Placement & { sockets: number[]; rise: number }) {
  const end = sockets[sockets.length - 1];
  const track = `M${sockets[0]} 0H${end} ${sockets.map((x) => `M${x} 0v${-rise}`).join(" ")}`;
  return (
    <Place {...place}>
      <g fill="none" strokeWidth={54} strokeLinecap="round">
        <path d={track} stroke={room.shadow} transform="translate(0 15)" />
        <path d={track} stroke={room.wallEdge} transform="translate(0 7)" />
        <path d={track} stroke={room.wall} />
        <path d={track} stroke={room.cyan} strokeWidth={19} />
      </g>
      {sockets.map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <Solid
            face={room.panel}
            edge={room.wallEdge}
            shape={<circle r={46} />}
            depth={7}
          />
          <circle r={24} fill={room.panelCyan} />
        </g>
      ))}
    </Place>
  );
}

export function TlsMessage({
  name,
  bytes,
  ...place
}: Placement & { name: string; bytes?: number }) {
  const handshake = bytes !== undefined;
  const width = Math.max(handshake ? 378 : 276, name.length * 31 + 62);
  return (
    <Place {...place}>
      <Solid
        face={handshake ? room.bg : room.orange}
        edge={handshake ? room.matEdge : room.wallEdge}
        depth={7}
        shadow={6}
        shape={
          <rect x={-width / 2} y={-74} width={width} height={148} rx={24} />
        }
      />
      <Lettering
        x={0}
        y={handshake ? -31 : 0}
        size={handshake ? 51 : 64}
        colour={handshake ? room.ink : room.bg}
      >
        {name}
      </Lettering>
      {handshake && (
        <Lettering x={0} y={33} size={51} style="title" colour={room.cyan}>
          {bytes} bytes
        </Lettering>
      )}
    </Place>
  );
}

// The two parts share an origin so a film can exchange the frame independently.
export function EthernetFrame({
  name,
  mac,
  children,
  ...place
}: Placement & { name: string; mac?: string; children?: ReactNode }) {
  return (
    <Place {...place}>
      <Solid
        face={room.orange}
        edge={room.wallEdge}
        shape={<rect x={-476} y={-178} width={952} height={356} rx={40} />}
        depth={15}
        shadow={12}
      />
      <Lettering
        x={-435}
        y={-120}
        align="start"
        style="title"
        size={57}
        colour={room.bg}
      >
        MAC
      </Lettering>
      <Lettering x={-277} y={-120} align="start" size={55} colour={room.bg}>
        {name}
      </Lettering>
      {mac && (
        <Lettering x={435} y={-120} align="end" size={52} colour={room.bg}>
          {mac}
        </Lettering>
      )}
      <rect
        x={-448}
        y={-67}
        width={896}
        height={218}
        rx={28}
        fill={room.wallEdge}
      />
      <rect
        x={-448}
        y={-55}
        width={896}
        height={206}
        rx={28}
        fill={room.wall}
      />
      {children}
    </Place>
  );
}

export function IpPacket({
  name,
  address,
  ttl,
  decrement = 0,
  children,
  ...place
}: Placement & {
  name: string;
  address: string;
  ttl: number;
  decrement?: number;
  children?: ReactNode;
}) {
  return (
    <Place {...place}>
      <Solid
        face={room.green}
        edge={room.greenEdge}
        shape={<rect x={-435} y={-57} width={870} height={185} rx={23} />}
        depth={14}
        shadow={7}
      />
      <Lettering
        x={-405}
        y={-6}
        size={56}
        align="start"
        style="title"
        colour={room.bg}
      >
        IP
      </Lettering>
      <Lettering x={-328} y={-6} size={50} align="start" colour={room.bg}>
        {name}
      </Lettering>
      <Lettering x={405} y={-6} size={54} align="end" colour={room.bg}>
        {address}
      </Lettering>
      {children}
      <Lettering x={206} y={79} style="title" size={49} colour={room.bg}>
        TTL
      </Lettering>
      <rect x={277} y={44} width={128} height={74} rx={14} fill={room.panel} />
      <svg x={277} y={44} width={128} height={74} overflow="hidden">
        {[ttl, ttl - 1].map((n, i) => (
          <Lettering
            key={n}
            x={64}
            y={35 + 74 * (i - decrement)}
            size={56}
            colour={room.bg}
          >
            {n}
          </Lettering>
        ))}
      </svg>
    </Place>
  );
}
