/*
0–53 Title
54–239 Reveal a delivery in one building, veer off course, straighten
240–369 Bump the partition, scan and reverse
370–485 Overshoot, reverse, settle at the line
486–609 Trapped on two sides, choose an exit
610–749 Turn into the corridor, lose position and relocalise
750–989 Search the grid, draw and follow the detour
990–1119 Nudge the parcel, unfold the gripper
1120–1259 Carry it north, release on the pad
1260–1319 End card
*/
import { Sequence, useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  c,
  enter,
  ramp,
  show,
  Canvas,
  Captions,
  Card,
  Scene,
  World,
  Goal,
  Wall,
  Trail,
  Rover,
  Scan,
  Ghost,
  Label,
  Arrow,
  along,
  type Pose,
} from "../../kit";
import cues from "./captions.json";
import {
  boxes,
  walls,
  obstacles,
  path,
  queue,
  depth,
  track,
  belief,
} from "./plan";

function Search({ f }: { f: number }) {
  const wave = ramp(f, 749, 815) * depth;
  return (
    <>
      <g opacity={show(f, 749, 865)}>
        {queue.map(({ x, y, depth: d }, i) => (
          <rect
            key={i}
            x={x * 0.12 - 0.053}
            y={y * 0.12 - 0.053}
            width={0.106}
            height={0.106}
            rx={0.014}
            fill={c.violet}
            opacity={
              0.14 * enter(wave, d - 1, 2) + 0.19 * show(wave, d - 1, d + 2, 1)
            }
          />
        ))}
      </g>
      <g opacity={show(f, 798, 1005)}>
        <Trail
          points={path}
          color={c.violet}
          progress={ramp(f, 798, 851)}
          width={9}
        />
      </g>
    </>
  );
}
function Parcel({ p, f }: { p: Pose; f: number }) {
  const lift = ramp(f, 1033, 1085) - ramp(f, 1219, 1247);
  const grip = ramp(f, 1082, 1107) - ramp(f, 1206, 1219);
  const target =
    f < 1116
      ? { x: 2.76, y: 0.48 }
      : f <= 1205
        ? along(p, p.theta, 0.24)
        : { x: 2.52, y: 1.2 };
  // Two equal rigid links. Solve the elbow for a wrist travelling along the heading.
  const reach = 0.044 + 0.125 * lift,
    elbow = Math.sqrt(0.097 ** 2 - (reach / 2) ** 2);
  const jaws = 0.09 - 0.027 * grip;
  const arm = `M0 0L${reach / 2} ${elbow}L${reach} 0`;
  return (
    <>
      <g
        transform={`translate(${p.x} ${p.y}) rotate(${(p.theta * 180) / Math.PI})`}
        opacity={show(f, 1032, 1253, 10)}
        stroke={c.ink}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        <path d={arm} strokeWidth={0.036} />
        <path d={arm} strokeWidth={0.021} stroke={c.bg} />
        <circle r={0.026} fill={c.blue} strokeWidth={0.007} />
        <circle
          cx={reach / 2}
          cy={elbow}
          r={0.022}
          fill={c.blue}
          strokeWidth={0.007}
        />
        <path
          d={`M${reach + 0.09} ${jaws}h-.09V${-jaws}h.09`}
          strokeWidth={0.014}
        />
      </g>
      <g
        transform={`translate(${target.x} ${target.y}) rotate(${f < 1116 ? 0 : f <= 1205 ? (p.theta * 180) / Math.PI : 90})`}
      >
        <rect
          x={-0.056}
          y={-0.056}
          width={0.112}
          height={0.112}
          rx={0.01}
          fill={c.yellow}
          stroke={c.ink}
          strokeWidth={0.007}
        />
        <path d="M-.053 0H.053" stroke={c.ink} strokeWidth={0.004} />
        <path
          d="M-.013 -.053V.053H.013V-.053"
          fill={c.bg}
          stroke={c.ink}
          strokeWidth={0.004}
        />
      </g>
    </>
  );
}
function Mission() {
  const f = useCurrentFrame(),
    p = track[f],
    q = belief[Math.min(749, f)];
  const leftZoom = 0.6 * (ramp(f, 141, 244) - ramp(f, 512, 656));
  const rightZoom = 0.72 * ramp(f, 910, 1050);
  const zoom = 1 + leftZoom + rightZoom;
  const camera = {
    x: -0.42 * leftZoom - 3.31 * rightZoom,
    y: -0.94 * leftZoom - (0.39 + 0.86 * ramp(f, 1100, 1218)) * rightZoom,
    zoom,
  };
  const steering = show(f, 120, 249),
    reverse = show(f, 289, 347);
  const drift = show(f, 641, 747, 13),
    fix = ramp(f, 701, 742);
  const ghost = {
    ...q,
    x: q.x + (p.x - q.x) * fix,
    y: q.y + (p.y - q.y) * fix,
    theta: q.theta + (p.theta - q.theta) * fix,
  };
  const done = enter(f, 1205);
  const turn = ramp(f, 171, 188) - ramp(f, 200, 216);
  const drive = ramp(f, 200, 216);
  const wheelL = steering * (0.31 - 0.5 * turn - 0.09 * drive);
  const wheelR = steering * (0.135 + 0.055 * turn + 0.085 * drive);
  return (
    <Scene>
      <Sequence durationInFrames={54} premountFor={30}>
        <Card title="Your first delivery" />
      </Sequence>
      {f >= 54 && f < 1260 && (
        <>
          <Canvas opacity={show(f, 54, 1260)}>
            <World
              x={120}
              y={64}
              w={1680}
              h={780}
              scale={500}
              grid={0.12}
              camera={camera}
            >
              {walls.map((box, i) => (
                <Wall box={box} key={i} />
              ))}
              {obstacles.map((box, i) => (
                <Wall box={box} hatch key={i} />
              ))}
              <Goal x={2.52} y={1.2} r={0.156} done={done} />
              <g opacity={show(f, 60, 155)}>
                <Label x={2.52} y={1.44} size={36}>
                  Delivery
                </Label>
                <Label x={2.76} y={0.68} size={36}>
                  Package
                </Label>
              </g>
              <g opacity={show(f, 86, 209)}>
                <path
                  d="M.23 1.091H1.03"
                  stroke={c.muted}
                  strokeWidth={0.006}
                  strokeDasharray=".024 .021"
                />
              </g>
              <g opacity={show(f, 335, 522)}>
                <path
                  d="M.84 .68V1.095"
                  stroke={f < 475 ? c.ink : c.green}
                  strokeWidth={0.008}
                  strokeDasharray=".018 .012"
                />
                <Label
                  x={0.84}
                  y={1.185}
                  size={36}
                  color={f < 475 ? c.ink : c.green}
                >
                  Stop here
                </Label>
              </g>
              <g opacity={show(f, 270, 537, 14)}>
                <Scan
                  p={p}
                  boxes={boxes}
                  spread={1.48}
                  max={0.5}
                  progress={enter(f, 270, 30)}
                />
              </g>
              <g opacity={show(f, 526, 579)}>
                <Arrow
                  a={{ x: 0.84, y: 1.02 }}
                  b={{ x: 0.84, y: 1.23 }}
                  progress={enter(f, 526, 25)}
                  color={c.blue}
                />
              </g>
              <g opacity={drift}>
                <Trail
                  points={belief.slice(634, Math.min(f, 707))}
                  color={c.violet}
                  width={4}
                />
                <Ghost p={ghost} />
                <g opacity={show(f, 664, 719)}>
                  <Label x={1.64} y={0.795} color={c.violet} size={36}>
                    Estimate
                  </Label>
                </g>
              </g>
              <g opacity={show(f, 684, 760)}>
                <Scan
                  p={p}
                  boxes={boxes}
                  spread={1.8}
                  max={0.68}
                  progress={enter(f, 684, 29)}
                />
              </g>
              {f >= 749 && f < 1005 && <Search f={f} />}
              <g opacity={0.42}>
                <Trail
                  points={track.slice(Math.max(0, f - 185), f + 1)}
                  color={c.blue}
                  width={7}
                />
              </g>
              <Rover
                p={p}
                bumper={show(f, 251, 279, 6)}
                speeds={
                  steering
                    ? [wheelL, wheelR]
                    : reverse
                      ? [-0.23 * reverse, -0.23 * reverse]
                      : undefined
                }
              />
              <Parcel p={p} f={f} />
              <g opacity={done}>
                <path
                  d="M2.764 1.205l.05-.05 .102 .113"
                  stroke={c.green}
                  fill="none"
                  strokeWidth={0.017}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  strokeDasharray={enter(f, 1207, 20) + " 2"}
                />
              </g>
            </World>
          </Canvas>
          <Captions cues={cues} />
        </>
      )}
      <Sequence from={1260} premountFor={30}>
        <Card title="One rover. One mission." next="Start with lesson one." />
      </Sequence>
    </Scene>
  );
}
export default {
  component: Mission,
  durationInFrames: 1320,
  poster: 843,
} satisfies Film;
