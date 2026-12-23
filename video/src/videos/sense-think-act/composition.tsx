/*
0–53    Setpoint mark, Sense, think, act
54–251  Drive, brake, draw the 20 cm gap, ask how
252–315 Wind back the treads and the trail
316–629 Stretch one tick out into sense, compare, drive
630–929 Accelerate the clock, cross the threshold, brake
930–1349 Replay in Python, walk the four lines
1350–1679 Faster wheels, slow samples on a time axis, impact
1680–1739 End card
*/
import { Sequence, useCurrentFrame, Easing } from "remotion";
import type { Film } from "../../Root";
import {
  Scene,
  Card,
  Canvas,
  Captions,
  CodePanel,
  World,
  Wall,
  Dimension,
  Rover,
  Ray,
  Readout,
  Label,
  Arrow,
  c,
  font,
  enter,
  show,
  ramp,
  step,
  pose,
  radius,
  range,
  along,
  type Box,
} from "../../kit";
import cues from "./captions.json";
const code = [
  "while robot.range() > 0.20:",
  "    robot.drive(0.25, 0)",
  "    sleep(0.02)",
  "robot.stop()",
];
const wall: Box = [1.16, -0.01, 0.095, 0.4];
const start = pose(0.23, 0.18);
const linear = (f: number, a: number, b: number) =>
  ramp(f, a, b, Easing.linear);
// The sensor is on the front rim. Clock time is stretched to show individual instructions.
function clock(f: number) {
  if (f < 316) return 2.56 * (ramp(f, 64, 144) - ramp(f, 252, 308));
  if (f < 930)
    return (
      (0.02 * linear(f, 548, 630) + 2.54 * ramp(f, 630, 796)) *
      (1 - ramp(f, 902, 930))
    );
  if (f < 1350)
    return (
      (0.02 * linear(f, 1042, 1188) + 2.54 * linear(f, 1188, 1240)) *
      (1 - ramp(f, 1326, 1350))
    );
  return 1.5 * linear(f, 1426, 1576);
}
function drive(f: number) {
  const slow = f >= 1350,
    v = slow ? 0.6 : 0.25,
    time = clock(f),
    period = slow ? 0.5 : 0.02;
  // Reintegrate to this frame's simulation clock. A sample can fall inside a video frame.
  const sample = Math.floor((time + 1e-8) / period);
  let p = start,
    gap = 0;
  for (let i = 0; i <= sample; i++) {
    const sensor = along(p, p.theta, radius);
    gap = Math.round(1000 * range(sensor, p.theta, [wall])) / 1000;
    if (gap <= 0.2) break;
    const dt = Math.max(0, Math.min(period, time - i * period, gap / v));
    p = step(p, v, v, dt);
  }
  return { p, time, sample, gap, stopped: gap <= 0.2 };
}
type Data = ReturnType<typeof drive>;
function Stages({ f, d }: { f: number; d: Data }) {
  const { gap, stopped } = d;
  const reading = (Math.round(gap * 100) / 100).toFixed(2);
  // One moving highlight summarises many ticks once the real count outpaces the display.
  const elapsed = Math.max(0, f - 630);
  const phase = elapsed / 52 + (elapsed * elapsed) / 8000;
  const active =
    f < 630
      ? ramp(f, 438, 451) + ramp(f, 534, 547)
      : stopped
        ? 2
        : 3 * (phase % 1);
  return (
    <g opacity={show(f, 316, 902)}>
      {["Sense", "Think", "Act"].map((name, i) => {
        const x = 380 + i * 580,
          a = [316, 442, 539][i],
          k = enter(f, a);
        const color = [c.cyan, c.ink, stopped ? c.green : c.orange][i];
        return (
          <g
            key={name}
            transform={`translate(${x} ${645 + (1 - k) * 18})`}
            opacity={k}
          >
            <text
              fill={color}
              fontFamily={font.title}
              fontWeight={800}
              fontSize={62}
              textAnchor="middle"
            >
              {name}
            </text>
            <rect
              x={-86}
              y={12}
              width={172}
              height={7}
              rx={3.5}
              fill={color}
              opacity={Math.max(
                0,
                1 - Math.min(Math.abs(active - i), 3 - Math.abs(active - i)),
              )}
            />
            <g opacity={enter(f, a + 12)}>
              <Label x={0} y={78} size={50} color={color}>
                {i === 0 ? (
                  reading + " m"
                ) : i === 1 ? (
                  <>
                    {reading} {stopped ? "≤" : ">"} 0.20 m
                  </>
                ) : stopped ? (
                  "Stop"
                ) : (
                  "Drive"
                )}
              </Label>
            </g>
          </g>
        );
      })}
      {[0, 1].map((i) => (
        <Arrow
          key={i}
          a={{ x: 582 + 580 * i, y: 669 }}
          b={{ x: 704 + 580 * i, y: 669 }}
          progress={enter(f, 430 + i * 97, 20)}
          color={c.muted}
        />
      ))}
      <g opacity={enter(f, 605)}>
        <path
          d="M1540 782v14q0 32-32 32H412q-32 0-32-32v-14"
          fill="none"
          stroke={c.muted}
          strokeWidth={4}
          pathLength="1"
          strokeDasharray={enter(f, 605, 55) + " 2"}
        />
        <path
          d="M364 798l16-17 16 17"
          stroke={c.muted}
          fill="none"
          strokeWidth={4}
          opacity={enter(f, 648)}
        />
        <g opacity={enter(f, 638)}>
          <rect x={813} y={790} width={294} height={70} fill={c.bg} />
          <Label x={960} y={828} size={39} color={c.secondary}>
            {d.sample} {d.sample === 1 ? "pass" : "passes"}
          </Label>
        </g>
      </g>
    </g>
  );
}
function Python({ f, d }: { f: number; d: Data }) {
  const line =
    ramp(f, 1036, 1045) +
    ramp(f, 1136, 1145) -
    2 * ramp(f, 1186, 1196) +
    ramp(f, 1201, 1206) +
    ramp(f, 1210, 1215) -
    2 * ramp(f, 1222, 1228) +
    3 * ramp(f, 1240, 1248);
  return (
    <div
      style={{
        position: "absolute",
        left: 120,
        top: 559,
        width: 1680,
        opacity: show(f, 930, 1326),
        display: "flex",
        alignItems: "center",
        gap: 112,
      }}
    >
      <div style={{ width: 977 }}>
        <CodePanel lines={code} active={line} />
      </div>
      <div style={{ fontSize: 42, color: c.secondary }}>
        Sensor reading
        <div
          style={{ fontSize: 80, fontWeight: 700, color: c.cyan, marginTop: 5 }}
        >
          <Readout value={Math.round(d.gap * 100) / 100} unit="m" />
        </div>
        <div style={{ fontSize: 45, color: d.stopped ? c.green : c.ink }}>
          {d.stopped
            ? "Stop"
            : f < 1040
              ? "More than 0.20 m?"
              : f < 1142
                ? "Drive at 0.25 m/s"
                : f < 1189
                  ? "Wait 0.02 s"
                  : "Check again"}
        </div>
      </div>
    </div>
  );
}
function Sampling({ f, d }: { f: number; d: Data }) {
  const x = 235 + d.time * 960;
  return (
    <g opacity={show(f, 1350, 1678)}>
      <Label x={487} y={610} size={48} color={c.orange}>
        Speed 0.60 m/s
      </Label>
      <Label x={1405} y={610} size={48} color={c.cyan}>
        2 checks per second
      </Label>
      <path
        d="M235 766H1675"
        stroke={c.strong}
        strokeWidth={8}
        strokeLinecap="round"
      />
      <path d={`M235 766H${x}`} stroke={c.orange} strokeWidth={8} />
      {[0, 1, 2, 3].map((i) => (
        <g key={i} transform={`translate(${235 + 480 * i} 766)`}>
          <circle r={13} fill={c.bg} stroke={c.cyan} strokeWidth={5} />
          <Label x={0} y={60} size={38} color={c.secondary}>
            {(i * 0.5).toFixed(1)} s
          </Label>
          <g opacity={enter(f, 1426 + 50 * i, 7)}>
            <circle r={13} fill={c.cyan} />
            <Label x={0} y={-58} color={c.cyan}>
              {Math.max(0, 0.84 - 0.3 * i).toFixed(2)} m
            </Label>
          </g>
        </g>
      ))}
      <circle
        cx={x}
        cy={766}
        r={11}
        fill={c.orange}
        opacity={show(f, 1426, 1576, 5)}
      />
      <path
        d="M1565 755l26 22m0-22-26 22"
        stroke={c.red}
        strokeWidth={9}
        strokeLinecap="round"
        opacity={enter(f, 1566, 5)}
      />
    </g>
  );
}
function FilmLoop() {
  const f = useCurrentFrame(),
    d = drive(f),
    { p } = d;
  const slow = f >= 1350;
  const dimension = show(f, 144, 252) + show(f, 796, 897) + show(f, 1242, 1325);
  const ray = slow
    ? Math.max(...[1426, 1476, 1526].map((t) => show(f, t, t + 17, 5)))
    : show(f, 328, 902, 18) + show(f, 935, 1326);
  const effort =
    show(f, 541, 797, 10) + show(f, 1041, 1242, 8) + show(f, 1426, 1567, 7);
  const shift = 152 * (1 - ramp(f, 245, 316));
  return (
    <Scene>
      <Sequence durationInFrames={54} premountFor={30}>
        <Card title="Sense, think, act" />
      </Sequence>
      {f >= 54 && f < 1680 && (
        <>
          <Canvas opacity={show(f, 54, 1680)}>
            <World x={120} y={72 + shift} w={1680} h={450} scale={1250}>
              <Wall box={wall} hatch />
              <g opacity={0.36}>
                <path
                  d={`M.23 .18H${p.x}`}
                  stroke={c.blue}
                  strokeWidth={0.006}
                  strokeDasharray=".016 .01"
                />
              </g>
              <g opacity={show(f, 252, 310)}>
                <path
                  d="M.146 .331L.105 .30 .146 .269ZM.2 .331L.159 .30 .2 .269Z"
                  fill={c.muted}
                />
              </g>
              <g opacity={ray}>
                <Ray p={p} boxes={[wall]} progress={ray} width={6} />
              </g>
              <g opacity={dimension}>
                <Dimension
                  x={p.x + radius}
                  y={0.246}
                  to={wall[0]}
                  color={c.green}
                  progress={dimension}
                >
                  20 cm
                </Dimension>
              </g>
              <g opacity={show(f, 1350, 1669)}>
                <path
                  d="M.96 .02V.34"
                  stroke={c.red}
                  strokeWidth={0.003}
                  strokeDasharray=".009 .007"
                />
              </g>
              <Rover
                p={p}
                speeds={
                  effort
                    ? [
                        effort * (slow ? 0.36 : 0.25),
                        effort * (slow ? 0.36 : 0.25),
                      ]
                    : undefined
                }
                bumper={show(f, 1565, 1592, 5) + 0.6 * show(f, 1593, 1635, 9)}
              />
            </World>
            {f >= 316 && f < 930 && <Stages f={f} d={d} />}
            {slow && <Sampling f={f} d={d} />}
          </Canvas>
          {f >= 930 && !slow && <Python f={f} d={d} />}
          <Captions cues={cues} />
        </>
      )}
      <Sequence from={1680} premountFor={30}>
        <Card
          title="Every robot in this course is this loop."
          next="Next, you write it."
        />
      </Sequence>
    </Scene>
  );
}
export default {
  component: FilmLoop,
  durationInFrames: 1740,
  poster: 684,
} satisfies Film;
