import { c, Label, enter, ramp, show } from "../../kit";

export function Horn({ turn }: { turn: number }) {
  return (
    <g transform={`rotate(${turn})`}>
      <path
        d="M-52 0L-29 -222A29 29 0 0 1 29 -222L52 0A52 52 0 0 1 -52 0Z"
        stroke={c.edge}
        strokeWidth={6}
        fill={c.blue}
      />
      {[-215, -171, -127, -83].map((y) => (
        <circle key={y} cy={y} r={11} fill={c.bg} />
      ))}
      <circle r={28} fill={c.bg} stroke={c.edge} strokeWidth={6} />
      <path
        d="M-12 0H12M0 -12V12"
        stroke={c.ink}
        strokeWidth={7}
        strokeLinecap="round"
      />
    </g>
  );
}

export function Case() {
  return (
    <>
      <rect
        x={-252}
        y={-79}
        width={504}
        height={158}
        rx={23}
        fill={c.strong}
        stroke={c.ink}
        strokeWidth={6}
      />
      {[-220, 220].map((x) => (
        <circle
          key={x}
          cx={x}
          r={13}
          fill={c.bg}
          stroke={c.ink}
          strokeWidth={5}
        />
      ))}
      <rect
        x={-187}
        y={-122}
        width={374}
        height={272}
        rx={32}
        fill={c.panel}
        stroke={c.ink}
        strokeWidth={7}
      />
      {[-153, 153].map((x) =>
        [-89, 116].map((y) => (
          <circle key={y} cx={x} cy={y} r={10} fill={c.muted} />
        )),
      )}
      <circle r={85} fill={c.bg} stroke={c.strong} strokeWidth={8} />
    </>
  );
}

// All gears share a pitch of 10 px per tooth in diameter. At zero
// rotation a tooth on each outer gear faces a gap on the idler.
function Gear({ x, teeth, turn }: { x: number; teeth: number; turn: number }) {
  const r = teeth * 5;
  const points = Array.from({ length: teeth }, (_, i) =>
    [-0.5, -0.32, -0.15, 0.15, 0.32]
      .map((p, j) => {
        const a = ((i + p) * 2 * Math.PI) / teeth,
          d = r + ([2, 3].includes(j) ? 8 : -11);
        return [Math.cos(a) * d, Math.sin(a) * d].join(",");
      })
      .join(" "),
  ).join(" ");
  return (
    <g transform={`translate(${x} 326) scale(1 .46) rotate(${turn})`}>
      <polygon
        points={points}
        stroke={c.ink}
        strokeLinejoin="round"
        strokeWidth={5}
        fill={c.strong}
      />
      {Array.from({ length: 6 }, (_, i) => (
        <circle
          key={i}
          transform={`rotate(${60 * i})`}
          cy={-r * 0.57}
          r={r * 0.155}
          fill={c.bg}
          stroke={c.secondary}
          strokeWidth={4}
        />
      ))}
      <circle r={Math.min(37, r * 0.32)} fill={c.ink} />
    </g>
  );
}

function Controller() {
  return (
    <g transform="translate(837 497)">
      <rect
        width={166}
        height={185}
        rx={18}
        fill={c.bg}
        stroke={c.ink}
        strokeWidth={6}
      />
      <path
        d="M0 35h86v125M166 47h-46v47H37v53M0 161h142V93"
        stroke={c.muted}
        strokeWidth={5}
        fill="none"
      />
      {[0, 1, 2, 3].map((i) => (
        <path
          key={i}
          d={`M24 ${55 + 18 * i}h117`}
          stroke={c.ink}
          strokeWidth={7}
        />
      ))}
      <rect x={41} y={36} width={84} height={94} rx={8} fill={c.ink} />
      <circle cx={60} cy={54} r={6} fill={c.bg} />
      {[37, 86, 142].map((x) => (
        <circle key={x} cx={x} cy={161} r={8} fill={c.ink} />
      ))}
    </g>
  );
}

export function Cutaway({ f }: { f: number }) {
  const open = enter(f, 381, 25),
    gear = enter(f, 464, 20),
    sensor = enter(f, 566, 20),
    board = enter(f, 745, 20);
  const turn =
    49 * ramp(f, 466, 550) - 78 * ramp(f, 570, 659) + 49 * ramp(f, 739, 811);
  const spin = 360 * ramp(f, 391, 465) + (turn * 34) / 12;
  return (
    <g opacity={show(f, 360, 840)} strokeLinejoin="round">
      <rect
        x={464}
        y={214}
        width={968}
        height={524}
        rx={43}
        fill={c.panel}
        stroke={c.ink}
        strokeWidth={9}
      />
      <rect
        x={491}
        y={241}
        width={914}
        height={470}
        rx={22}
        fill={c.bg}
        stroke={c.strong}
        strokeWidth={5}
      />
      <g opacity={open}>
        <path d="M650 465V325" stroke={c.ink} strokeWidth={32} />
        <g
          transform={`translate(650 326) scale(1 .46) rotate(${spin})`}
          opacity={1 - gear}
        >
          <circle r={47} fill={c.blue} />
          <path
            d="M0 0H38"
            stroke={c.bg}
            strokeWidth={12}
            strokeLinecap="round"
          />
        </g>
        <path
          d="M554 457v183a96 32 0 0 0 192 0V457Z"
          stroke={c.ink}
          strokeWidth={7}
          fill={c.strong}
        />
        <ellipse
          cx={650}
          cy={457}
          rx={96}
          ry={32}
          fill={c.panel}
          stroke={c.ink}
          strokeWidth={7}
        />
        <ellipse cx={650} cy={455} rx={23} ry={10} fill={c.ink} />
        <path
          d="M554 602a96 32 0 0 0 192 0"
          stroke={c.ink}
          strokeWidth={6}
          fill="none"
        />
        {[599, 633, 667, 701].map((x) => (
          <path
            key={x}
            d={`M${x} 528v46`}
            stroke={c.secondary}
            strokeWidth={13}
            strokeLinecap="round"
          />
        ))}
        <path d="M381 544H554" stroke={c.secondary} strokeWidth={4} />
        <Label x={269} y={544} size={52}>
          Motor
        </Label>
      </g>
      <g opacity={sensor}>
        <path d="M1120 343V551" stroke={c.ink} strokeWidth={42} />
        <path
          d="M1035 549V622a85 34 0 0 0 170 0V549"
          fill={c.cyan}
          stroke={c.cyan}
          strokeWidth={6}
        />
        <ellipse
          cx={1120}
          cy={549}
          rx={85}
          ry={42}
          fill={c.bg}
          stroke={c.cyan}
          strokeWidth={8}
        />
        <g transform={`translate(1120 549) scale(1 .48) rotate(${turn})`}>
          <circle r={27} fill={c.ink} />
          <path
            d="M0 0H68"
            stroke={c.cyan}
            strokeWidth={12}
            strokeLinecap="round"
          />
        </g>
        {[1088, 1120, 1152].map((x) => (
          <path key={x} d={`M${x} 646v28`} stroke={c.cyan} strokeWidth={11} />
        ))}
        <path d="M1205 573H1480" stroke={c.cyan} strokeWidth={5} />
        <Label x={1642} y={568} size={41} color={c.cyan}>
          Position sensor
        </Label>
        <g opacity={enter(f, 657)}>
          <Label x={1642} y={634} size={36} color={c.secondary}>
            Potentiometer
          </Label>
        </g>
      </g>
      <g opacity={gear}>
        <Gear x={650} teeth={12} turn={spin} />
        <Gear x={830} teeth={24} turn={7.5 - (turn * 34) / 24} />
        <Gear x={1120} teeth={34} turn={turn} />
        <path
          d="M391 288H522L591 308"
          fill="none"
          stroke={c.secondary}
          strokeWidth={4}
        />
        <Label x={259} y={288} size={51}>
          Gearbox
        </Label>
        <path d="M1120 326V145" stroke={c.ink} strokeWidth={44} />
        <path d="M1155 178H1490" stroke={c.secondary} strokeWidth={4} />
        <Label x={1638} y={178} size={41}>
          Output shaft
        </Label>
      </g>
      <g opacity={board}>
        <path
          d="M1120 672V688H1035V603H995"
          fill="none"
          stroke={c.cyan}
          strokeWidth={8}
        />
        <path
          d="M842 533H786V661H718"
          fill="none"
          stroke={c.orange}
          strokeWidth={8}
        />
        <Controller />
        <path d="M920 685V774" stroke={c.secondary} strokeWidth={4} />
        <Label x={920} y={815} size={50}>
          Controller
        </Label>
      </g>
      <g opacity={1 - open}>
        <rect
          x={488}
          y={238}
          width={920}
          height={476}
          rx={28}
          fill={c.strong}
        />
        {[530, 1366].map((x) =>
          [278, 673].map((y) => (
            <circle key={y} cx={x} cy={y} r={12} fill={c.secondary} />
          )),
        )}
        <path d="M1120 219V145" stroke={c.ink} strokeWidth={44} />
      </g>
      <g
        opacity={1 - open + gear}
        transform="translate(1120 144) scale(1 .35) rotate(-90)"
      >
        <Horn turn={turn} />
      </g>
    </g>
  );
}
