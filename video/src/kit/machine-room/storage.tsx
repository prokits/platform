import type { ReactNode } from "react";
import { Lettering, Place, type Placement, room, Socket, Solid } from "./stage";

export function Directory({
  children,
  label = "Directory",
  ...place
}: Placement & { children: ReactNode; label?: string }) {
  return (
    <Place {...place}>
      <Solid
        face={room.crate}
        edge={room.crateEdge}
        depth={15}
        shadow={15}
        shape={
          <path d="M0 36Q0 0 36 0H231Q249 0 262 16L291 50Q302 64 321 64H470Q506 64 506 100V478Q506 514 470 514H36Q0 514 0 478Z" />
        }
      />
      <Lettering x={137} y={38} style="title" size={44}>
        {label}
      </Lettering>
      <path
        d="M0 169V124Q0 89 35 89H471Q506 89 506 124V169Z"
        fill={room.crateEdge}
      />
      <path
        d="M24 180V137Q24 105 56 105H450Q482 105 482 137V180Z"
        fill={room.bg}
      />
      <path
        d="M12 486L-10 164Q-12 128 24 128H482Q518 128 516 164L494 486Q492 514 462 514H44Q14 514 12 486Z"
        fill={room.crateTape}
      />
      {children}
    </Place>
  );
}

// The entry is separate from the card. Its eyelet is at (394, 0).
export function NameLabel({
  name,
  broken = false,
  left = false,
  size = 50,
  ...place
}: Placement & {
  name: string;
  left?: boolean;
  size?: number;
  broken?: boolean;
}) {
  return (
    <Place {...place}>
      <Solid
        face={broken ? room.red : room.bg}
        edge={broken ? room.redEdge : room.matEdge}
        depth={7}
        shadow={7}
        shape={
          <path
            transform={left ? "translate(436 0) scale(-1 1)" : undefined}
            d="M22 -50H374Q386 -50 396 -41L429 -12Q441 0 429 12L396 41Q386 50 374 50H22Q0 50 0 28V-28Q0 -50 22 -50Z"
          />
        }
      />
      <Lettering
        x={left ? 255 : 181}
        y={-1}
        size={size}
        colour={broken ? room.bg : room.ink}
      >
        {name}
      </Lettering>
      <Socket x={left ? 42 : 394} y={0} />
    </Place>
  );
}

export function FileCard({
  children,
  width = 412,
  height = 292,
  fold = 80,
  ...place
}: Placement & {
  children: ReactNode;
  width?: number;
  fold?: number;
  height?: number;
}) {
  return (
    <Place {...place}>
      <Solid
        face={room.bg}
        edge={room.matEdge}
        depth={12}
        shadow={13}
        shape={
          <path
            d={`M32 0H${width - fold}l${fold} ${fold}V${height - 32}q0 32 -32 32H32q-32 0 -32 -32V32Q0 0 32 0Z`}
          />
        }
      />
      <g transform={`translate(${width - fold} 0) scale(${fold / 80})`}>
        <path d="M0 0L80 80V89H25Q0 89 0 64Z" fill={room.shadow} />
        <path d="M0 0L80 80H25Q0 80 0 55Z" fill={room.matEdge} />
      </g>
      {children}
    </Place>
  );
}

// Compact tags can omit a number when the lab snapshot gives only the link count.
export function InodeTag({
  number,
  links,
  turn = 0,
  ...place
}: Placement & { number?: number; links: number; turn?: number }) {
  const compact = number === undefined;
  const w = compact ? 397 : 400,
    h = compact ? 86 : 158;
  const shape = (
    <path
      d={`M0 ${h / 2}L36 10Q42 0 54 0H${w - 21}q21 0 21 21V${h - 21}q0 21 -21 21H54Q42 ${h} 36 ${h - 10}Z`}
    />
  );
  const digitX = w - 51,
    digitY = compact ? 43 : 112;
  return (
    <Place {...place}>
      <Solid
        shape={shape}
        face={room.bg}
        edge={room.yellow}
        depth={7}
        shadow={8}
      />
      <g fill={room.mark}>{shape}</g>
      <Socket x={44} y={h / 2} />
      <Lettering
        x={82}
        y={compact ? 42 : 43}
        align="start"
        size={compact ? 40 : 41}
      >
        {compact ? "inode" : `inode ${number}`}
      </Lettering>
      <Lettering
        x={compact ? 220 : 82}
        y={digitY}
        align="start"
        size={compact ? 38 : 46}
        style="title"
      >
        links
      </Lettering>
      <rect
        x={digitX - 34}
        y={digitY - 31}
        width={68}
        height={62}
        rx={13}
        fill={room.wallEdge}
      />
      <g
        opacity={Math.abs(Math.cos(Math.PI * turn))}
        transform={`translate(${digitX} ${digitY}) scale(1 ${0.7 + 0.3 * Math.abs(Math.cos(Math.PI * turn))})`}
      >
        <rect x={-34} y={-31} width={68} height={62} rx={13} fill={room.wall} />
        <Lettering x={0} y={-1} size={50} style="title" colour={room.bg}>
          {links}
        </Lettering>
      </g>
    </Place>
  );
}

// The origin is the centre of the drive's top. A tile's value is its allocation (0..1).
export function Disk({
  blocks,
  label = "Disk",
  ...place
}: Placement & { blocks: number[]; label?: string }) {
  return (
    <Place {...place}>
      <ellipse cy={108} rx={222} ry={118} fill={room.shadow} />
      <path d="M-222 0H222V89A222 118 0 0 1 -222 89Z" fill={room.crateEdge} />
      <ellipse rx={222} ry={118} fill={room.crate} />
      <ellipse rx={196} ry={98} fill={room.crateTape} />
      {blocks.map((amount, i) => {
        const x = ((i % 3) - 1) * 87 - 39,
          y = (Math.floor(i / 3) - 1) * 47 - 22;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect width={78} height={40} rx={11} fill={room.crateEdge} />
            <rect y={6} width={78} height={34} rx={10} fill={room.crate} />
            <g opacity={amount} transform={`translate(0 ${-12 * amount})`}>
              <Solid
                shape={<rect width={78} height={40} rx={11} />}
                face={room.blue}
                edge={room.edge}
                depth={10}
                shadow={4}
              />
            </g>
          </g>
        );
      })}
      <Lettering x={0} y={158} style="title" size={48}>
        {label}
      </Lettering>
    </Place>
  );
}
