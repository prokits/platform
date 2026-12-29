import { enter, Lettering, Place, ramp, room as c, Solid } from "../../kit";

// Branches are thick, rounded stems. The stroke is the entire body, with
// a darker near face below it. Only solid branches carry code forward.
export const unix = [c.cyan, "#005566"],
  att = [c.orange, "#923100"],
  gnu = [c.violet, "#5234ab"],
  linux = [c.blue, c.edge],
  other = [c.wall, c.wallEdge];

export function Stem({
  d,
  colour = unix,
  grow = 1,
  width = 43,
}: {
  d: string;
  colour?: string[];
  grow?: number;
  width?: number;
}) {
  if (grow <= 0) return null;
  return (
    <g
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      strokeWidth={width}
    >
      {[c.shadow, colour[1], colour[0]].map((stroke, i) => (
        <path
          key={i}
          d={d}
          transform={`translate(0 ${[16, 8, 0][i]})`}
          stroke={stroke}
          pathLength={1}
          strokeDasharray={`${grow} 2`}
        />
      ))}
    </g>
  );
}

export function Leaf({
  x,
  y,
  angle = 0,
  colour = unix,
  progress = 1,
  size = 1,
}: {
  x: number;
  y: number;
  angle?: number;
  colour?: string[];
  progress?: number;
  size?: number;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${size * (0.8 + progress * 0.2)})`}
      opacity={progress}
    >
      <Solid
        face={colour[0]}
        edge={colour[1]}
        depth={6}
        shadow={6}
        shape={
          <path
            transform={`rotate(${angle})`}
            d="M0 0C-6 -41 22 -83 104 -72Q111 7 0 0Z"
          />
        }
      />
      <path
        d="M0 0Q42 -35 79 -54Q46 -26 0 0Z"
        transform={`rotate(${angle})`}
        fill={c.bg}
        opacity={0.44}
      />
    </g>
  );
}

export function Bud({
  x,
  y,
  colour = unix,
  progress = 1,
  angle = -26,
  size = 1,
}: {
  x: number;
  y: number;
  colour?: string[];
  progress?: number;
  angle?: number;
  size?: number;
}) {
  return (
    <>
      <Leaf
        x={x}
        y={y}
        angle={angle}
        colour={colour}
        progress={progress}
        size={size}
      />
      <Leaf
        x={x}
        y={y}
        angle={angle + 68}
        colour={colour}
        progress={progress}
        size={size * 0.74}
      />
    </>
  );
}

export function Tag({
  x,
  y,
  w,
  name,
  note,
  colour = unix,
  progress = 1,
  size = 49,
}: {
  x: number;
  y: number;
  w: number;
  name: string;
  note?: string;
  colour?: string[];
  progress?: number;
  size?: number;
}) {
  const h = note ? 140 : 85;
  return (
    <Place x={x} y={y} progress={progress}>
      <Solid
        face={c.bg}
        edge={c.matEdge}
        depth={10}
        shadow={11}
        shape={<rect x={-w / 2} y={-h / 2} width={w} height={h} rx={33} />}
      />
      <rect
        x={-w / 2 + 11}
        y={-h / 2 + 10}
        width={w - 22}
        height={note ? 66 : 65}
        rx={24}
        fill={colour[0]}
      />
      <Lettering
        x={0}
        y={note ? -28 : 0}
        style="title"
        size={size}
        colour={c.bg}
      >
        {name}
      </Lettering>
      {note && (
        <Lettering x={0} y={37} style="body" size={41}>
          {note}
        </Lettering>
      )}
    </Place>
  );
}

function pos(year: number) {
  return 133 + (year - 1969) * 29;
}

export function TimeAxis({ start, end }: { start: number; end: number }) {
  return (
    <g transform="translate(0 794)">
      <rect x={120} y={-10} width={1680} height={20} rx={10} fill={c.matEdge} />
      <rect
        x={pos(start) - 11}
        y={-10}
        width={22 + pos(end) - pos(start)}
        height={20}
        rx={10}
        fill={c.wall}
      />
      {[1969, 1978, 1983, 1991, 2001, 2010, 2026].map((year) => {
        const on = year >= start && year <= end;
        return (
          <g key={year} transform={`translate(${pos(year)} 0)`}>
            <circle r={on ? 16 : 12} fill={on ? c.wall : c.matEdge} />
            <circle r={6} fill={c.bg} />
            <Lettering x={0} y={53} size={38} colour={on ? c.ink : c.secondary}>
              {year}
            </Lettering>
          </g>
        );
      })}
    </g>
  );
}

// The tool ring has a real gap in the middle until the kernel arrives.
export function ToolRing({ f }: { f: number }) {
  const kernel = enter(f, 1400, 39);
  return (
    <Place x={974} y={471} progress={enter(f, 1102, 36)}>
      <Stem
        d="M0 -182A182 182 0 1 1 -.1 -182"
        width={78}
        colour={gnu}
        grow={ramp(f, 1102, 1190)}
      />
      {["GNU", "Bash", "GCC"].map((text, i) => {
        const a = (i * Math.PI * 2) / 3;
        return (
          <Tag
            key={text}
            x={Math.sin(a) * 222}
            y={-Math.cos(a) * 190}
            w={183}
            name={text}
            colour={gnu}
            progress={i === 0 ? 1 : enter(f, 1315 + (i - 1) * 38, 20)}
          />
        );
      })}
      <Place x={0} y={0} progress={kernel}>
        <Solid
          shape={<circle r={110} />}
          face={c.blue}
          edge={c.edge}
          depth={12}
        />
        <Lettering x={0} y={-25} size={58} style="title" colour={c.bg}>
          Linux
        </Lettering>
        <Lettering x={0} y={37} size={41} colour={c.bg}>
          1991
        </Lettering>
      </Place>
    </Place>
  );
}

export function Gull({ progress }: { progress: number }) {
  return (
    <Place x={1681} y={560} progress={progress}>
      <Solid
        face={c.bg}
        edge={c.matEdge}
        depth={13}
        shape={<rect x={-121} y={-127} width={242} height={254} rx={26} />}
      />
      {[-83, -17].map((y) => (
        <g key={y}>
          <rect
            x={-99}
            y={y - 22}
            width={198}
            height={53}
            rx={13}
            fill={c.panel}
          />
          <circle cx={64} cy={y + 4} r={10} fill={c.panelCyan} />
          {[0, 1, 2, 3].map((i) => (
            <rect
              key={i}
              x={-77 + 20 * i}
              y={y - 9}
              width={9}
              height={26}
              rx={3}
              fill={c.wall}
            />
          ))}
        </g>
      ))}
      <Lettering x={0} y={70} size={54}>
        gull
      </Lettering>
    </Place>
  );
}
