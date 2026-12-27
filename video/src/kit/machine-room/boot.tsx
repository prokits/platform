import { Lettering, Place, type Placement, room, Solid } from "./stage";

export function BootSeal({
  stop = false,
  ...place
}: Placement & { stop?: boolean }) {
  return (
    <Place {...place}>
      <Solid
        face={stop ? room.red : room.green}
        edge={stop ? room.redEdge : room.greenEdge}
        shape={<circle r={45} />}
        depth={7}
        shadow={5}
      />
      <path
        d={stop ? "M-17 -17L17 17M17 -17L-17 17" : "M-22 0l15 15L23 -17"}
        stroke={room.bg}
        strokeWidth={13}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Place>
  );
}

export function UnitPlate({
  name,
  width,
  started,
  code = false,
  ...place
}: Placement & {
  name: string;
  width: number;
  started: number;
  code?: boolean;
}) {
  return (
    <Place {...place}>
      <Solid
        face={room.bg}
        edge={room.matEdge}
        shape={<rect width={width} height={104} rx={22} />}
      />
      <circle cx={51} cy={52} r={31} fill={room.matEdge} />
      <g transform="translate(51 51) scale(.72)">
        <BootSeal x={0} y={0} progress={started} />
      </g>
      <Lettering
        x={width / 2 + 42}
        y={51}
        size={code ? 46 : 48}
        style={code ? "code" : "title"}
      >
        {name}
      </Lettering>
    </Place>
  );
}

export function FirmwareChip({
  active = false,
  compact = false,
  ...place
}: Placement & {
  active?: boolean;
  compact?: boolean;
}) {
  return (
    <Place {...place}>
      {Array.from({ length: 8 }, (_, i) => (
        <Solid
          key={i}
          face={room.crate}
          edge={room.crateEdge}
          depth={6}
          shape={
            <rect x={-223 + i * 60} y={-156} width={26} height={312} rx={9} />
          }
        />
      ))}
      <Solid
        face={room.wall}
        edge={room.wallEdge}
        depth={17}
        shape={
          <path d="M-242 -114H242Q270 -114 270 -86V86Q270 114 242 114H-242Q-270 114 -270 86V35A35 35 0 0 0 -270 -35V-86Q-270 -114 -242 -114Z" />
        }
      />
      <rect
        x={-206}
        y={compact ? -65 : -82}
        width={412}
        height={compact ? 130 : 94}
        rx={18}
        fill={active ? room.blue : room.panel}
      />
      {compact ? (
        <Lettering x={0} y={0} size={116} style="title" colour={room.bg}>
          BIOS
        </Lettering>
      ) : (
        <>
          <Lettering x={0} y={-37} size={60} style="title" colour={room.bg}>
            Firmware
          </Lettering>
          <Lettering x={0} y={62} size={48} style="body" colour={room.panelInk}>
            BIOS or UEFI
          </Lettering>
        </>
      )}
    </Place>
  );
}

// The same cut-out in the file, the in-memory copy and the empty kernel seat.
export function DriverTile({
  empty = false,
  ...place
}: Placement & {
  empty?: boolean;
}) {
  const shape = (
    <path d="M-154 -48H-64L-44 -72H34L54 -48H154Q180 -48 180 -22V27Q180 53 154 53H-154Q-180 53 -180 27V-22Q-180 -48 -154 -48Z" />
  );
  return (
    <Place {...place}>
      <Solid
        shape={shape}
        face={empty ? room.panel : room.panelCyan}
        edge={empty ? room.secondary : room.cyan}
        depth={8}
        shadow={5}
      />
      <Lettering
        x={0}
        y={0}
        size={53}
        style="title"
        colour={empty ? room.matEdge : room.ink}
      >
        Disk driver
      </Lettering>
    </Place>
  );
}
