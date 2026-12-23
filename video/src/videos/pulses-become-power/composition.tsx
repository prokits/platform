/*
0–53 Title
54–269 Half power? Close and open the battery circuit.
270–479 Draw voltage and shaft speed together at 2 Hz.
480–689 Keep the same split at 10 Hz, then 250 Hz.
690–929 Resolve the band into an average and work out 3 V.
930–1139 Expand one cycle and mark the fraction spent on.
1140–1469 Compare three pulse widths, average voltages and shaft speeds.
1470–1679 Map both Python arguments to fast switching.
1680–1739 Next step
*/
import { Sequence, useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  Scene,
  Card,
  Canvas,
  Captions,
  CodePanel,
  Label,
  Arrow,
  c,
  font,
  enter,
  ramp,
  show,
} from "../../kit";
import { circuit, scope, comparison } from "./motor";
import cues from "./captions.json";

function Shaft({
  x,
  y,
  angle,
  r = 86,
}: {
  x: number;
  y: number;
  angle: number;
  r?: number;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r + 14} fill={c.panel} stroke={c.ink} strokeWidth={6} />
      <circle r={r} fill={c.blue} />
      <g transform={`rotate(${(-angle * 180) / Math.PI})`}>
        <path
          d={`M0 0V${-r * 0.78}`}
          stroke={c.bg}
          strokeWidth={r * 0.15}
          strokeLinecap="round"
        />
        <circle r={r * 0.29} fill={c.ink} stroke={c.bg} strokeWidth={6} />
      </g>
    </g>
  );
}

function Circuit({ f }: { f: number }) {
  const power = f >= 171 && f < 201;
  const closed = ramp(f, 162, 171) - ramp(f, 201, 210);
  return (
    <g opacity={show(f, 54, 270)}>
      <text
        x={960}
        y={192}
        textAnchor="middle"
        fontFamily={font.code}
        fontSize={68}
        fill={c.ink}
      >
        robot.wheels(<tspan fill={c.orange}>0.5, 0.5</tspan>)
      </text>
      <path
        d="M453 465V392H842M1078 392H1467V714H453V586"
        fill="none"
        stroke={power ? c.orange : c.strong}
        strokeWidth={11}
        strokeLinejoin="round"
      />
      <path
        d="M842 392h236"
        transform={`rotate(${-24 * (1 - closed)} 842 392)`}
        stroke={c.orange}
        strokeLinecap="round"
        strokeWidth={14}
      />
      {[842, 1078].map((x) => (
        <circle
          key={x}
          cx={x}
          cy={392}
          r={15}
          fill={c.bg}
          stroke={c.ink}
          strokeWidth={7}
        />
      ))}
      <rect
        x={363}
        y={466}
        width={180}
        height={166}
        rx={20}
        fill={c.panel}
        stroke={c.ink}
        strokeWidth={7}
      />
      <path
        d="M419 466v-19h68v19M430 514h46m-23 -23v46M430 597h46"
        stroke={c.ink}
        strokeWidth={9}
        fill="none"
      />
      <Label x={271} y={550} size={54}>
        6 V
      </Label>
      <Shaft x={1467} y={550} r={106} angle={circuit(f).angle} />
      <Label x={1710} y={550} size={46} color={c.blue}>
        Motor
      </Label>
      <g opacity={show(f, 60, 164)}>
        <Label x={960} y={550} size={96} color={c.orange}>
          50%?
        </Label>
      </g>
      <g opacity={enter(f, 166)}>
        <Label x={960} y={550} size={76} color={c.orange}>
          {power ? "On · 6 V" : "Off · 0 V"}
        </Label>
      </g>
    </g>
  );
}

function Oscilloscope({ f }: { f: number }) {
  const d = scope(f),
    avg = enter(f, 699, 24);
  return (
    <g opacity={show(f, 270, 930)}>
      <g opacity={1 - enter(f, 779)}>
        <Label x={955} y={136} size={64}>
          {d.hz} Hz<tspan fill={c.muted}> · </tspan>
          <tspan fill={c.orange}>50% on</tspan>
        </Label>
      </g>
      <g opacity={enter(f, 795)}>
        <Label x={960} y={104} size={46}>
          Average voltage = duty cycle × supply voltage
        </Label>
        <Label x={960} y={178} size={58} color={c.orange}>
          3 V = 50% × 6 V
        </Label>
      </g>
      <Label x={257} y={328} size={43} color={c.orange}>
        Voltage
      </Label>
      <Label x={257} y={394} size={45} color={c.orange}>
        {avg > 0 ? "3 V mean" : "0 or 6 V"}
      </Label>
      <Shaft x={257} y={614} r={69} angle={d.angle} />
      <Label x={257} y={749} size={42} color={c.blue}>
        Speed
      </Label>
      <g transform="translate(485 0)">
        {[270, 450, 560, 740].map((y, i) => (
          <g key={y}>
            <path d={`M0 ${y}h1275`} stroke={c.strong} strokeWidth={3} />
            <text
              x={-22}
              y={y + 12}
              fontSize={35}
              textAnchor="end"
              fill={c.secondary}
            >
              {["6 V", "0 V", "15", "0"][i]}
            </text>
          </g>
        ))}
        {[0, 425, 850, 1275].map((x) => (
          <path key={x} d={`M${x} 270v470`} stroke={c.line} strokeWidth={3} />
        ))}
        <g transform="translate(0 270)">
          {[0, 1275].map((shift) => (
            <rect
              key={shift}
              x={Math.max(0, d.band + shift)}
              width={Math.max(
                0,
                Math.min(1275, d.band + d.bandWidth + shift) -
                  Math.max(0, d.band + shift),
              )}
              height={180}
              fill={c.orange}
              opacity={0.21}
            />
          ))}
          <path
            d={d.voltage}
            stroke={c.orange}
            fill="none"
            strokeWidth={7}
            strokeLinejoin="round"
          />
          <path
            d="M0 90H1275"
            stroke={c.orange}
            strokeWidth={8}
            pathLength={1}
            strokeDasharray={avg + " 2"}
          />
        </g>
        <path
          transform="translate(0 560)"
          d={d.trace}
          stroke={c.blue}
          fill="none"
          strokeWidth={8}
          strokeLinejoin="round"
        />
        <path
          d={`M${d.cursor} 256v500`}
          stroke={c.secondary}
          strokeWidth={3}
          opacity={0.46 * (1 - avg)}
        />
        <circle
          opacity={1 - avg}
          cx={d.cursor}
          cy={740 - d.speed * 12}
          r={11}
          fill={c.blue}
        />
        <g opacity={avg}>
          <rect x={484} y={668} width={307} height={60} fill={c.bg} />
          <Label x={637} y={700} color={c.blue} size={42}>
            7.5 rad/s
          </Label>
        </g>
        <Label x={638} y={820} size={37} color={c.secondary}>
          1.5 seconds per sweep
        </Label>
        <Label x={-68} y={650} size={34} color={c.secondary}>
          rad/s
        </Label>
      </g>
    </g>
  );
}

function Pulses({
  w,
  h,
  duty,
  n,
}: {
  w: number;
  h: number;
  duty: number;
  n: number;
}) {
  const period = w / n;
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${i * period} 0)`}>
          <rect
            width={period * duty}
            height={h}
            fill={c.orange}
            opacity={0.11}
          />
          <path
            d={`M0 ${h}V0H${period * duty}V${h}H${period}`}
            stroke={c.orange}
            strokeWidth={7}
            strokeLinejoin="round"
            fill="none"
          />
        </g>
      ))}
    </>
  );
}
function Definition({ f }: { f: number }) {
  const duty = 0.5 + 0.25 * ramp(f, 1041, 1092);
  return (
    <g opacity={show(f, 930, 1140)}>
      <Label x={960} y={152} size={70}>
        Duty cycle = <tspan fill={c.orange}>{Math.round(100 * duty)}%</tspan>
      </Label>
      <g transform="translate(300 390)">
        <Pulses w={1320} h={252} duty={duty} n={1} />
        <Label x={-90} y={0} color={c.secondary}>
          6 V
        </Label>
        <Label x={-90} y={252} color={c.secondary}>
          0 V
        </Label>
        <path
          d={`M0 -44v-22H${duty * 1320}v22`}
          strokeWidth={5}
          stroke={c.orange}
          fill="none"
        />
        <Label x={duty * 660} y={-115} color={c.orange} size={49}>
          On
        </Label>
        <Label x={(1 + duty) * 660} y={-115} color={c.secondary} size={49}>
          Off
        </Label>
        <path
          d="M0 294v22H1320v-22"
          strokeWidth={5}
          stroke={c.ink}
          fill="none"
        />
        <Label x={660} y={382} size={48}>
          One cycle
        </Label>
      </g>
    </g>
  );
}

function Compare({ f }: { f: number }) {
  return (
    <g opacity={show(f, 1140, 1470)}>
      <Label x={960} y={117} size={52}>
        Same battery, different pulse widths
      </Label>
      {[0.25, 0.5, 0.75].map((d, i) => {
        const start = 1140 + 105 * i;
        if (f < start) return null;
        const k = enter(f, start);
        const rotor = comparison(d, f - start);
        return (
          <g
            key={i}
            opacity={k}
            transform={`translate(${400 + i * 560} ${245 + 16 * (1 - k)})`}
          >
            <Label x={0} y={0} size={66} color={c.orange}>
              {100 * d}%
            </Label>
            <g transform="translate(-219 85)">
              <Pulses w={438} h={158} duty={d} n={4} />
              <path
                d={`M0 ${158 * (1 - d)}h438`}
                stroke={c.orange}
                strokeWidth={6}
                strokeDasharray="14 9"
                opacity={enter(f, start + 5)}
              />
            </g>
            <Label x={0} y={305} size={44} color={c.orange}>
              {6 * d} V average
            </Label>
            <Shaft x={0} y={445} angle={rotor.angle} r={70} />
            <Label x={0} y={575} size={43} color={c.blue}>
              {15 * d} rad/s
            </Label>
          </g>
        );
      })}
    </g>
  );
}

function Code({ f }: { f: number }) {
  const k = show(f, 1470, 1680);
  return (
    <>
      <Canvas opacity={k}>
        <text
          x={960}
          y={195}
          fontSize={86}
          fontWeight={800}
          fontFamily={font.title}
          fill={c.ink}
          textAnchor="middle"
        >
          Pulse-width modulation <tspan fill={c.orange}>(PWM)</tspan>
        </text>
        <Arrow
          a={{ x: 960, y: 422 }}
          b={{ x: 960, y: 490 }}
          color={c.orange}
          progress={enter(f, 1490)}
        />
        <g opacity={enter(f, 1496)}>
          <Label x={960} y={550} size={51}>
            Motor driver
            <tspan fill={c.orange}> · 50% duty cycle on both wheels</tspan>
          </Label>
          <g transform="translate(312 652)">
            <Pulses w={1296} h={117} n={12} duty={0.5} />
          </g>
        </g>
      </Canvas>
      <div
        style={{
          position: "absolute",
          left: 650,
          top: 295,
          width: 620,
          opacity: k,
        }}
      >
        <CodePanel lines={["robot.wheels(0.5, 0.5)"]} active={0} />
      </div>
    </>
  );
}
function Power() {
  const f = useCurrentFrame();
  return (
    <Scene>
      <Sequence durationInFrames={54} premountFor={30}>
        <Card title="Pulses become power" />
      </Sequence>
      {f >= 54 && f < 1470 && (
        <Canvas>
          {f < 270 ? (
            <Circuit f={f} />
          ) : f < 930 ? (
            <Oscilloscope f={f} />
          ) : f < 1140 ? (
            <Definition f={f} />
          ) : (
            <Compare f={f} />
          )}
        </Canvas>
      )}
      {f >= 1470 && f < 1680 && <Code f={f} />}
      <Captions cues={cues} />
      <Sequence from={1680} premountFor={30}>
        <Card
          title="You choose the pulse width."
          next="Now build quarter speed from pulses."
        />
      </Sequence>
    </Scene>
  );
}
export default {
  component: Power,
  durationInFrames: 1740,
  poster: 1410,
} satisfies Film;
