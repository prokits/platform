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

type ImageChange = { replaceWith?: string; progress?: number };

// Two windows on the same drum. Neither the PID nor the tabs turn with it.
function ProcessImage({
  name,
  pid,
  width,
  size,
  image: { replaceWith, progress = 0 },
}: {
  name: string;
  pid: number;
  width: number;
  size: number;
  image: ImageChange;
}) {
  const split = width * 0.56;
  const programs = replaceWith ? [name, replaceWith] : [name];
  const tile = (width - 212) / 4;
  return (
    <>
      <rect x={split} y={45} width={4} height={62} rx={2} fill={room.wall} />
      <Lettering
        x={(width + split - 16) / 2}
        y={75}
        size={size}
        colour={room.panelInk}
      >
        {pid}
      </Lettering>
      <svg x={19} y={35} width={split - 19} height={82} overflow="hidden">
        {programs.map((program, i) => (
          <Lettering
            key={i}
            x={(split - 19) / 2}
            y={40 + (progress - i) * 82}
            size={size}
            colour={i ? room.panelCyan : room.panelInk}
          >
            {program}
          </Lettering>
        ))}
      </svg>
      <g transform="translate(12 -62)">
        <Solid
          face={room.violet}
          edge={room.wall}
          depth={6}
          shadow={0}
          shape={<rect width={156} height={48} rx={11} />}
        />
        <Lettering x={78} y={22} size={34} style="title" colour={room.bg}>
          Memory
        </Lettering>
      </g>
      <svg x={176} y={-62} width={width - 188} height={62} overflow="hidden">
        {programs.map((_, i) => (
          <g key={i} transform={`translate(0 ${(progress - i) * 62})`}>
            {(i ? [3, 2, 1, 1] : [1, 3, 2, 3]).map((bars, j) => (
              <g key={j} transform={`translate(${j * (tile + 8)} 0)`}>
                <Solid
                  face={room.violet}
                  edge={room.wall}
                  depth={6}
                  shadow={0}
                  shape={<rect width={tile} height={48} rx={11} />}
                />
                {Array.from({ length: bars }, (_, k) => (
                  <rect
                    key={k}
                    x={10}
                    y={10 + k * 11}
                    width={tile - 20}
                    height={6}
                    rx={3}
                    fill={room.bg}
                  />
                ))}
              </g>
            ))}
          </g>
        ))}
      </svg>
    </>
  );
}

export function ProcessBlock({
  name,
  pid,
  image,
  active = true,
  width = 310,
  tabs = standard,
  size = 44,
  children,
  ...place
}: Placement & {
  name: string;
  pid: number;
  image?: ImageChange;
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
        shape={
          <rect
            x={19}
            y={image ? 34 : 44}
            width={width - 38}
            height={84}
            rx={19}
          />
        }
        depth={6}
        shadow={4}
      />
      {image ? (
        <ProcessImage
          name={name}
          pid={pid}
          width={width}
          size={size}
          image={image}
        />
      ) : (
        <Lettering x={width / 2} y={85} size={size} colour={room.panelInk}>
          {name} {pid}
        </Lettering>
      )}
      {children}
    </Place>
  );
}

export function ZombieEntry({ pid, ...place }: Placement & { pid: number }) {
  return (
    <Place {...place}>
      <rect width={560} height={234} rx={34} fill={room.wallEdge} />
      <Lettering x={154} y={53} size={55} style="title" colour={room.panelInk}>
        Zombie
      </Lettering>
      <Lettering x={402} y={53} size={55} colour={room.panelInk}>
        {pid}
      </Lettering>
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
