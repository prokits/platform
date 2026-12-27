import type { ReactNode } from "react";
import { Lettering, Place, type Placement, room, Solid } from "./stage";

export function Kernel({
  width = 1710,
  height = 248,
  children,
  ...place
}: Placement & { width?: number; height?: number; children?: ReactNode }) {
  return (
    <Place {...place}>
      <Solid
        shape={<rect width={width} height={height} rx={36} />}
        face={room.wall}
        edge={room.wallEdge}
        depth={20}
        shadow={14}
      />
      {children}
    </Place>
  );
}

export type Descriptor = {
  fd: number;
  side: "left" | "right";
  row: number;
  progress?: number;
};
const standard: Descriptor[] = [0, 1, 2].map((fd) => ({
  fd,
  side: "right",
  row: fd,
}));
export function tabPoint(
  { x, y }: Placement,
  { side, row }: Descriptor,
  width = 310,
) {
  return { x: x + (side === "left" ? -33 : width + 33), y: y + 28 + row * 59 };
}

export function ProcessBlock({
  name,
  pid,
  active = true,
  width = 310,
  tabs = standard,
  size = 44,
  children,
  ...place
}: Placement & {
  name: string;
  pid: number;
  active?: boolean;
  width?: number;
  tabs?: Descriptor[];
  size?: number;
  children?: ReactNode;
}) {
  const descriptors = [
    ...standard.filter((d) => !tabs.some((t) => t.fd === d.fd)),
    ...tabs,
  ];
  return (
    <Place {...place}>
      {descriptors.map((tab) => {
        const { x, y } = tabPoint({ x: 0, y: 0 }, tab, width);
        return (
          <g
            key={tab.fd}
            opacity={tab.progress}
            transform={`translate(${x} ${y})`}
          >
            <Solid
              face={room.ink}
              edge={room.wallEdge}
              depth={4}
              shadow={4}
              shape={
                <rect
                  x={tab.side === "left" ? -34 : -68}
                  y={-26}
                  width={102}
                  height={52}
                  rx={14}
                />
              }
            />
            <Lettering x={0} y={-1} size={40} colour={room.bg}>
              {tab.fd}
            </Lettering>
          </g>
        );
      })}
      <Solid
        face={active ? room.blue : room.bg}
        edge={active ? room.edge : room.matEdge}
        depth={16}
        shadow={11}
        shape={<rect width={width} height={176} rx={35} />}
      />
      <Solid
        face={room.panel}
        edge={room.wall}
        shape={<rect x={19} y={44} width={width - 38} height={84} rx={19} />}
        depth={6}
        shadow={4}
      />
      <Lettering x={width / 2} y={85} size={size} colour={room.panelInk}>
        {name} {pid}
      </Lettering>
      {children}
    </Place>
  );
}

// Each bead is independently positioned along the tube (0 at inlet, 1 at outlet).
export function Pipe({
  width = 300,
  beads,
  beadWidth = 36,
  closed = 0,
  ...place
}: Placement & {
  width?: number;
  beads: number[];
  beadWidth?: number;
  closed?: number;
}) {
  return (
    <Place {...place}>
      <Solid
        face={room.eye}
        edge={room.cyan}
        depth={8}
        shape={<rect width={width} height={62} rx={22} />}
      />
      {beads.map((t, i) => (
        <g key={i} transform={`translate(${30 + t * (width - 60)} 28)`}>
          <Solid
            face={room.cyan}
            edge={room.wall}
            depth={4}
            shadow={3}
            shape={
              <rect
                x={-beadWidth / 2}
                y={-18}
                width={beadWidth}
                height={36}
                rx={18}
              />
            }
          />
          <circle cy={-7} r={5} fill={room.panelCyan} />
        </g>
      ))}
      {[0, width].map((x) => (
        <Solid
          key={x}
          face={room.cyan}
          edge={room.wall}
          shape={<rect x={x - 13} y={-8} height={78} width={26} rx={10} />}
        />
      ))}
      <rect
        x={width - 22}
        y={-8}
        width={44}
        height={78 * closed}
        rx={10}
        fill={room.red}
      />
    </Place>
  );
}

export function SignalFlag({
  signal,
  ...place
}: Placement & { signal: string }) {
  return (
    <Place {...place}>
      <Solid
        shape={<rect width={15} height={146} rx={7} />}
        face={room.wall}
        edge={room.wallEdge}
      />
      <Solid
        shape={<path d="M10 0H248L225 41L248 82H10Z" />}
        face={room.orange}
        edge={room.wallEdge}
        depth={6}
      />
      <Lettering x={118} y={40} size={40} colour={room.bg}>
        {signal}
      </Lettering>
    </Place>
  );
}

export function CallToken({
  text,
  state = "request",
  ...place
}: Placement & { text: string; state?: "request" | "success" | "error" }) {
  const face = { request: room.orange, success: room.green, error: room.red }[
    state
  ];
  const edge = {
    request: room.wallEdge,
    success: room.greenEdge,
    error: room.redEdge,
  }[state];
  const width = Math.max(116, text.length * 24 + 64);
  return (
    <Place {...place}>
      <Solid
        shape={<rect width={width} height={88} rx={44} />}
        face={face}
        edge={edge}
      />
      <Lettering x={width / 2} y={44} size={40} colour={room.bg}>
        {text}
      </Lettering>
    </Place>
  );
}
