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

// A cutaway of one drive. Children share the coordinate system of its top.
export function OpenDisk({
  children,
  ...place
}: Placement & { children: ReactNode }) {
  return (
    <Place {...place}>
      <Solid
        face={room.crate}
        edge={room.crateEdge}
        depth={83}
        shadow={17}
        shape={<rect width={1760} height={290} rx={205} ry={145} />}
      />
      <rect
        x={30}
        y={15}
        width={1700}
        height={260}
        rx={180}
        ry={130}
        fill={room.crateTape}
      />
      <Lettering x={880} y={330} style="title" size={56}>
        Disk
      </Lettering>
      {children}
    </Place>
  );
}

// Centre on the binding's contents, leaving the spine or rings to the left.
export function Ledger({
  journal = false,
  committed = 0,
  ...place
}: Placement & { journal?: boolean; committed?: number }) {
  const cover = <rect x={-252} y={-113} width={486} height={259} rx={28} />;
  return (
    <Place {...place}>
      <g transform="translate(0 23)">
        <Solid face={room.edge} edge={room.edge} shape={cover} depth={7} />
      </g>
      <rect x={-239} y={-94} width={465} height={260} rx={24} fill={room.bg} />
      <rect
        x={-205}
        y={158}
        width={420}
        height={4}
        rx={2}
        fill={room.matEdge}
      />
      <Solid
        face={room.blue}
        edge={room.edge}
        shape={cover}
        depth={7}
        shadow={0}
      />
      {journal ? (
        [-66, -12, 42, 96].map((y) => (
          <g key={y} transform={`translate(-228 ${y})`}>
            <circle r={16} fill={room.edge} />
            <Solid
              shape={<rect x={-45} y={-9} width={52} height={16} rx={8} />}
              face={room.panelInk}
              edge={room.matEdge}
              depth={5}
              shadow={4}
            />
          </g>
        ))
      ) : (
        <rect x={-223} y={-113} width={12} height={265} fill={room.edge} />
      )}
      <Lettering x={0} y={114} size={55} style="title" colour={room.bg}>
        {journal ? "Journal" : "Books"}
      </Lettering>
      {journal && (
        <g
          opacity={committed}
          transform={`translate(228 ${119 - 18 * (1 - committed)})`}
        >
          <Solid
            face={room.green}
            edge={room.greenEdge}
            shape={<circle r={43} />}
            depth={7}
          />
          <path
            d="M-23 0l16 16L24 -17"
            stroke={room.bg}
            strokeWidth={13}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </Place>
  );
}

export function JournalEntry({
  name,
  bytes,
  ...place
}: Placement & { name: string; bytes: number }) {
  const tag = (
    <path d="M0 36L32 4Q36 0 44 0H357Q376 0 376 19V53Q376 72 357 72H44Q36 72 32 68Z" />
  );
  return (
    <Place {...place}>
      <g transform="translate(-188 -44) scale(.86 .78)">
        <NameLabel x={0} y={0} name={name} size={66} />
      </g>
      <g transform="translate(-188 4)">
        <Solid
          face={room.bg}
          edge={room.yellow}
          depth={7}
          shadow={6}
          shape={tag}
        />
        <g fill={room.mark}>{tag}</g>
        <Lettering x={202} y={34} style="title" size={51}>
          {bytes} bytes
        </Lettering>
      </g>
    </Place>
  );
}

// The seats and the travelling batch use the same centres at either end.
export function FileTiles({
  layer,
  ...place
}: Placement & { layer: "memory" | "disk" | "data" }) {
  return (
    <Place {...place}>
      {[2, 3, 1, 3, 1, 2].map((lines, i) => (
        <g
          key={i}
          transform={`translate(${((i % 3) - 1) * 132} ${i < 3 ? -44 : 44})`}
        >
          {layer === "data" ? (
            <>
              <Solid
                face={room.panelCyan}
                edge={room.cyan}
                shape={<rect x={-59} y={-39} width={118} height={68} rx={16} />}
                depth={10}
                shadow={5}
              />
              {Array.from({ length: lines }, (_, j) => (
                <rect
                  key={j}
                  x={-39}
                  y={-25 + j * 16}
                  width={j === lines - 1 ? 50 : 78}
                  height={9}
                  rx={4}
                  fill={room.wall}
                />
              ))}
            </>
          ) : (
            <>
              <rect
                x={-59}
                y={-31}
                width={118}
                height={70}
                rx={16}
                fill={layer === "disk" ? room.crateEdge : room.panel}
              />
              <rect
                x={-59}
                y={-21}
                width={118}
                height={60}
                rx={15}
                fill={layer === "disk" ? room.crate : room.wallEdge}
              />
            </>
          )}
        </g>
      ))}
    </Place>
  );
}
