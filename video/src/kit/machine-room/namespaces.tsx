import type { ReactNode } from "react";
import { Lettering, Place, type Placement, room, Socket, Solid } from "./stage";

export function NamespaceTable({
  label,
  width,
  height = 190,
  children,
  ...place
}: Placement & {
  label: string;
  width: number;
  height?: number;
  children: ReactNode;
}) {
  const tab = Math.min(width - 48, 500);
  return (
    <Place {...place}>
      <rect
        x={-width / 2}
        y={33}
        width={width}
        height={height - 33}
        rx={32}
        fill={room.panel}
      />
      <Solid
        face={room.violet}
        edge={room.wallEdge}
        shape={<rect x={-tab / 2} width={tab} height={72} rx={22} />}
        depth={7}
        shadow={5}
      />
      <Lettering x={0} y={35} style="title" size={52} colour={room.bg}>
        {label}
      </Lettering>
      {children}
    </Place>
  );
}

export function NetworkCard({
  name,
  socket,
  ...place
}: Placement & { name: string; socket?: "left" | "right" }) {
  return (
    <Place {...place}>
      {[-66, -22, 22, 66].map((x) => (
        <rect
          key={x}
          x={x - 15}
          y={46}
          width={30}
          height={34}
          rx={5}
          fill={room.crate}
        />
      ))}
      <Solid
        face={room.bg}
        edge={room.matEdge}
        shape={<rect x={-145} y={-56} width={290} height={112} rx={24} />}
      />
      <Lettering x={0} y={-2} size={64}>
        {name}
      </Lettering>
      {socket && <Socket x={socket === "left" ? -145 : 145} y={0} />}
    </Place>
  );
}

export function VirtualHardware(place: Placement) {
  return (
    <Place {...place}>
      {Array.from({ length: 13 }, (_, i) => (
        <rect
          key={i}
          x={-322 + i * 51}
          y={32}
          width={30}
          height={56}
          rx={7}
          fill={room.crateEdge}
        />
      ))}
      <Solid
        face={room.crateTape}
        edge={room.crateEdge}
        shape={<rect x={-388} y={-59} width={776} height={118} rx={28} />}
      />
      <Lettering x={0} y={0} style="title" size={57}>
        Imitation hardware
      </Lettering>
    </Place>
  );
}

export function LimitStop({
  width,
  limit = 1,
  used = 0,
  progress = 1,
  x,
  y,
}: Placement & { width: number; limit?: number; used?: number }) {
  return (
    <Place x={x} y={y}>
      <rect y={-15} width={width} height={30} rx={10} fill={room.panel} />
      <rect
        y={-12}
        width={width * used}
        height={24}
        rx={5}
        fill={room.panelCyan}
      />
      <Place x={width * limit} y={0} progress={progress}>
        <Solid
          face={room.yellow}
          edge={room.crateEdge}
          shape={<path d="M-26 -32H26V-16L14 -5V28H-14V-5L-26 -16Z" />}
          depth={5}
          shadow={5}
        />
      </Place>
    </Place>
  );
}
