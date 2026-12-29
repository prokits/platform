import { Lettering, Place, type Placement, room, Solid } from "./stage";

export function HookPlate({
  name,
  selected = false,
  quiet = false,
  ...place
}: Placement & { name: string; selected?: boolean; quiet?: boolean }) {
  const width = 110 + name.length * 32;
  return (
    <Place {...place}>
      <Solid
        face={selected ? room.yellow : quiet ? room.matEdge : room.panelCyan}
        edge={selected ? room.crateEdge : quiet ? room.wallEdge : room.cyan}
        depth={7}
        shape={
          <rect x={-width / 2} y={-45} width={width} height={90} rx={22} />
        }
      />
      <path
        d={`M${42 - width / 2} -22v32a14 14 0 0 0 28 0`}
        fill="none"
        stroke={room.wallEdge}
        strokeWidth={12}
        strokeLinecap="round"
      />
      <Lettering x={32} y={-2} size={52}>
        {name}
      </Lettering>
    </Place>
  );
}

// The policy has no line number. It belongs to the chain, not to the sheet.
export function RuleSheet({
  rules,
  policy,
  cursor,
  accepted = false,
  ...place
}: Placement & {
  rules: string[][];
  policy: string;
  cursor: number;
  accepted?: boolean;
}) {
  let top = 12;
  const rows = rules.map((lines) => {
    const height = 75 + (lines.length - 1) * 56;
    const y = top + height / 2;
    top += height;
    return { lines, height, y };
  });
  const policyY = top + 76;
  const active = Math.floor(cursor);
  const current = rows[active];
  const next = rows[active + 1] ?? { y: policyY, height: 78 };
  const offset = cursor - active;
  const height =
    current && current.height + (next.height - current.height) * offset;
  const drop = cursor === rows.length;
  return (
    <Place {...place}>
      <Solid
        face={room.bg}
        edge={room.matEdge}
        shape={<rect width={1140} height={top + 12} rx={28} />}
      />
      {current && (
        <rect
          x={12}
          y={current.y + (next.y - current.y) * offset - height / 2}
          width={1116}
          height={height}
          rx={18}
          fill={accepted ? room.green : room.yellow}
        />
      )}
      <rect
        y={policyY - 39}
        width={1140}
        height={78}
        rx={19}
        fill={drop ? room.red : room.panel}
      />
      {[115, 1025].map((x) => (
        <g key={x}>
          <circle cx={x} cy={-1} r={13} fill={room.wallEdge} />
          <rect
            x={x - 7}
            y={-25}
            width={14}
            height={31}
            rx={7}
            fill={room.matEdge}
          />
        </g>
      ))}
      {rows.map(({ lines, y }, i) => {
        const passed = active > i;
        const won = accepted && i === active;
        return (
          <g
            key={i}
            transform={`translate(0 ${y})`}
            opacity={accepted && i > active ? 0.55 : 1}
          >
            <circle
              cx={65}
              r={32}
              fill={won ? room.bg : passed ? room.matEdge : room.wall}
            />
            <Lettering
              x={65}
              y={-1}
              size={49}
              style="title"
              colour={won ? room.green : passed ? room.wall : room.bg}
            >
              {i + 1}
            </Lettering>
            {lines.map((line, j) => (
              <Lettering
                key={line}
                x={122 + j * 55}
                y={(j - (lines.length - 1) / 2) * 56 - 1}
                align="start"
                size={55}
                colour={won ? room.bg : passed ? room.secondary : room.ink}
              >
                {line}
              </Lettering>
            ))}
          </g>
        );
      })}
      <Lettering
        x={570}
        y={policyY - 1}
        size={56}
        colour={drop ? room.bg : room.panelInk}
      >
        {policy}
      </Lettering>
    </Place>
  );
}
