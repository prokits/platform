import { Lettering, Place, type Placement, room, Solid } from "./stage";

export function PageStrip({
  progress = 1,
  selected,
  ...place
}: Placement & { selected?: number }) {
  return (
    <Place {...place}>
      <Lettering x={-170} y={0} size={50} style="title">
        Pages
      </Lettering>
      <svg x={-82} y={-36} width={374 * progress} height={88} overflow="hidden">
        {[1, 2, 3, 4].map((page, i) => (
          <g key={page} transform={`translate(${i * 96} 0)`}>
            <Solid
              face={selected === page ? room.yellow : room.violet}
              edge={room.wall}
              shape={<rect width={84} height={66} rx={16} />}
              depth={7}
              shadow={5}
            />
            <Lettering
              x={42}
              y={32}
              size={52}
              colour={selected === page ? room.ink : room.bg}
            >
              {page}
            </Lettering>
          </g>
        ))}
      </svg>
    </Place>
  );
}

// Keep the frame number at the end nearest the physical memory bank.
export function PageEntry({
  page,
  frame,
  readOnly = false,
  selected = false,
  reverse = false,
  ...place
}: Placement & {
  page: number;
  frame?: number;
  readOnly?: boolean;
  selected?: boolean;
  reverse?: boolean;
}) {
  const side = reverse ? -1 : 1;
  const mapped = frame !== undefined;
  return (
    <Place {...place}>
      <Solid
        shape={<rect x={-256} y={-34} width={512} height={68} rx={18} />}
        face={selected ? room.yellow : room.bg}
        edge={selected ? room.crateEdge : room.matEdge}
        depth={6}
        shadow={4}
      />
      <g transform={`translate(${-197 * side} 0)`}>
        <rect
          x={-51}
          y={-28}
          width={102}
          height={56}
          rx={13}
          fill={room.violet}
        />
        <Lettering x={0} y={-1} size={48} colour={room.bg}>
          {page}
        </Lettering>
      </g>
      <Lettering
        x={0}
        y={-1}
        size={46}
        style="title"
        colour={mapped || selected ? room.ink : room.secondary}
      >
        {mapped ? (readOnly ? "Read-only" : "Writable") : "No frame"}
      </Lettering>
      <g transform={`translate(${197 * side} 0)`}>
        <rect
          x={-51}
          y={-28}
          width={102}
          height={56}
          rx={13}
          fill={mapped ? room.panel : room.matEdge}
        />
        {mapped && (
          <Lettering x={0} y={-1} size={48} colour={room.panelCyan}>
            {frame}
          </Lettering>
        )}
      </g>
    </Place>
  );
}

// The frame number stays on the case. Only its contents can be copied.
export function PageFrame({
  number,
  data,
  changed = false,
  ...place
}: Placement & { number: number; data?: string; changed?: boolean }) {
  return (
    <Place {...place}>
      <Solid
        shape={<rect x={-180} y={-29} width={360} height={58} rx={16} />}
        face={room.panel}
        edge={room.ink}
        depth={5}
        shadow={3}
      />
      <Lettering x={-121} y={-1} size={48} colour={room.panelCyan}>
        {number}
      </Lettering>
      {data === undefined ? (
        <Lettering x={55} y={-1} size={46} style="title" colour={room.matEdge}>
          Free
        </Lettering>
      ) : (
        data && <FrameData x={55} y={0} text={data} changed={changed} />
      )}
    </Place>
  );
}

export function FrameData({
  text,
  changed = false,
  ...place
}: Placement & { text: string; changed?: boolean }) {
  return (
    <Place {...place}>
      <rect
        x={-117}
        y={-26}
        width={234}
        height={52}
        rx={12}
        fill={changed ? room.green : room.panelCyan}
      />
      <Lettering x={0} y={-1} size={47} colour={changed ? room.bg : room.ink}>
        {text}
      </Lettering>
    </Place>
  );
}
