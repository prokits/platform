/*
0–53 Title
54–359 Power a plain motor, then push both shafts and release.
360–839 Open the case. Reveal motor, gear train, sensor and controller.
840–1169 Read the setpoint, measure the angle, subtract to find the error.
1170–1379 Drive towards the setpoint, then repeat the loop.
1380–1589 Push the horn further away, increasing effort.
1590–1799 Release it. Watch the error and drive fall to zero.
1800–1919 Push the other way to reverse the sign.
1920–1979 Next step
*/
import { Sequence, useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  Scene,
  Canvas,
  Card,
  Captions,
  Label,
  Arrow,
  c,
  enter,
  show,
  ramp,
  font,
} from "../../kit";
import { Case, Horn, Cutaway } from "./mechanism";
import cues from "./captions.json";

function Push({
  turn,
  opacity,
  sign = 1,
}: {
  turn: number;
  opacity: number;
  sign?: number;
}) {
  return (
    <g transform={`rotate(${turn}) scale(${sign} 1)`} opacity={opacity}>
      <Arrow
        a={{ x: -165, y: -207 }}
        b={{ x: -42, y: -207 }}
        color={c.red}
        width={10}
      />
    </g>
  );
}

function Compare({ f }: { f: number }) {
  const push = 45 * ramp(f, 192, 231),
    force = show(f, 180, 253);
  const plain = 720 * ramp(f, 67, 160) + push;
  const servo = push - 45 * ramp(f, 255, 291);
  return (
    <g opacity={show(f, 54, 360)}>
      <path d="M960 128V799" stroke={c.line} strokeWidth={4} />
      <g transform="translate(538 534)">
        <Label x={0} y={-396} size={65}>
          Plain motor
        </Label>
        <circle r={168} stroke={c.ink} strokeWidth={8} fill={c.panel} />
        {[45, 135, 225, 315].map((a) => (
          <circle
            key={a}
            transform={`rotate(${a})`}
            cy={-134}
            r={12}
            fill={c.muted}
          />
        ))}
        <circle r={90} fill={c.strong} stroke={c.ink} strokeWidth={6} />
        <g transform={`rotate(${plain})`}>
          <path
            d="M0 0V-217"
            stroke={c.blue}
            strokeWidth={53}
            strokeLinecap="round"
          />
          <circle r={55} fill={c.blue} />
          <path d="M-15 0H15" stroke={c.bg} strokeWidth={8} />
        </g>
        <Push turn={push} opacity={force} />
        <Label x={0} y={264} color={f < 162 ? c.orange : c.secondary} size={46}>
          {f < 162 ? "Power on" : "Power off"}
        </Label>
      </g>
      <g transform="translate(1370 534)" opacity={enter(f, 60)}>
        <Label x={0} y={-396} size={65}>
          Servo
        </Label>
        <path d="M-18 -308H18L0 -274Z" fill={c.green} />
        <Case />
        <Horn turn={servo} />
        <Push turn={servo} opacity={force} />
        <Label x={0} y={264} color={c.green} size={46}>
          Hold 90°
        </Label>
      </g>
    </g>
  );
}

function Dial({ error, f }: { error: number; f: number }) {
  const arc = (error * Math.PI) / 180;
  const x = 308 * Math.sin(arc),
    y = -308 * Math.cos(arc);
  return (
    <g transform="translate(554 591)">
      <path
        d="M-358 0A358 358 0 0 1 358 0"
        fill="none"
        stroke={c.strong}
        strokeWidth={5}
      />
      {Array.from({ length: 19 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${10 * i - 90})`}
          d={`M0 -358v${i % 3 === 0 ? 28 : 14}`}
          stroke={i === 9 ? c.green : c.muted}
          strokeWidth={i === 9 ? 10 : 5}
        />
      ))}
      <Label x={-362} y={53} size={38} color={c.secondary}>
        180°
      </Label>
      <Label x={362} y={53} size={38} color={c.secondary}>
        0°
      </Label>
      <Label x={0} y={-472} size={62} color={c.green}>
        90°
      </Label>
      <path d="M-21 -418H21L0 -378Z" fill={c.green} />
      <path
        d="M0 -358V-108"
        stroke={c.green}
        strokeDasharray="12 12"
        strokeWidth={5}
      />
      <g opacity={enter(f, 1050)}>
        {error !== 0 && (
          <path
            d={`M0 -308A308 308 0 0 ${error > 0 ? 1 : 0} ${x} ${y}`}
            stroke={c.red}
            fill="none"
            strokeWidth={13}
            strokeLinecap="round"
          />
        )}
      </g>
      <Case />
      <g transform={`rotate(${error})`} opacity={enter(f, 945)}>
        <path d="M0 -247V-355" stroke={c.cyan} strokeWidth={5} />
        <circle cy={-358} r={12} fill={c.cyan} />
      </g>
      <Horn turn={error} />
      <Push
        turn={error}
        sign={f < 1797 ? 1 : -1}
        opacity={show(f, 1380, 1597) + show(f, 1797, 1870)}
      />
      <Label x={0} y={227} size={45} color={c.blue}>
        Servo horn
      </Label>
    </g>
  );
}

function Loop({ f }: { f: number }) {
  const error =
    20 * (1 - ramp(f, 1182, 1242)) +
    20 * ramp(f, 1390, 1448) +
    23 * ramp(f, 1481, 1536) -
    43 * ramp(f, 1592, 1662) -
    27 * ramp(f, 1803, 1837) +
    27 * ramp(f, 1869, 1906);
  const deg = Math.round(error);
  const values = [
    "90°",
    90 - deg + "°",
    (deg > 0 ? "+" : deg < 0 ? "−" : "") + Math.abs(deg) + "°",
  ];
  const drive = enter(f, 1170);
  const active = deg !== 0;
  return (
    <g opacity={show(f, 840, 1920)}>
      <Dial f={f} error={error} />
      <g transform="translate(1040 0)">
        {["Setpoint", "Measured", "Error"].map((name, i) => {
          const k = enter(f, [846, 945, 1050][i]);
          const color = [c.green, c.cyan, active ? c.red : c.green][i];
          return (
            <g
              key={name}
              opacity={k}
              transform={`translate(0 ${183 + i * 148 + 12 * (1 - k)})`}
            >
              <text
                x={10}
                y={0}
                dominantBaseline="central"
                fill={color}
                fontFamily={font.title}
                fontWeight={700}
                fontSize={56}
              >
                {name}
              </text>
              {i !== 0 && (
                <g opacity={enter(f, 1050)}>
                  <Label x={387} y={0} size={64}>
                    {i === 1 ? "−" : "="}
                  </Label>
                </g>
              )}
              <text
                x={694}
                y={0}
                textAnchor="end"
                dominantBaseline="central"
                fill={color}
                fontWeight={700}
                fontSize={79}
              >
                {values[i]}
              </text>
              {i === 2 && (
                <path d="M8 -74H711" stroke={c.strong} strokeWidth={5} />
              )}
            </g>
          );
        })}
        <g opacity={drive} transform="translate(363 727)">
          <Label x={0} y={-95} color={c.orange} size={48}>
            Motor drive
          </Label>
          <path
            d="M-320 0H320"
            stroke={c.line}
            strokeWidth={12}
            strokeLinecap="round"
          />
          <path d="M0 -25V25" stroke={c.ink} strokeWidth={7} />
          {active && (
            <Arrow
              a={{ x: 0, y: 0 }}
              b={{ x: -7 * error, y: 0 }}
              color={c.orange}
              width={13}
              progress={drive}
            />
          )}
          <Label x={0} y={78} size={40} color={active ? c.orange : c.secondary}>
            {deg === 0 ? "At rest" : deg > 0 ? "Anticlockwise" : "Clockwise"}
          </Label>
        </g>
        <g opacity={show(f, 1266, 1380)} transform="translate(-5 0)">
          <path
            d="M728 480h12q15 0 15 -15V198q0 -15 -15 -15h-14"
            fill="none"
            stroke={c.secondary}
            strokeWidth={5}
            pathLength={1}
            strokeDasharray={ramp(f, 1274, 1309) + " 2"}
          />
          <path
            d="M742 167l-16 16 16 16"
            stroke={c.secondary}
            strokeWidth={5}
            fill="none"
            opacity={enter(f, 1301)}
          />
          <circle
            cx={755}
            cy={466 - (272 * ((f - 1305) % 31)) / 31}
            r={8}
            fill={c.cyan}
            opacity={enter(f, 1305)}
          />
        </g>
      </g>
    </g>
  );
}
function Servo() {
  const f = useCurrentFrame();
  return (
    <Scene>
      <Sequence durationInFrames={54} premountFor={30}>
        <Card title="Inside a servo" />
      </Sequence>
      {f >= 54 && f < 1920 && (
        <Canvas>
          {f < 360 ? (
            <Compare f={f} />
          ) : f < 840 ? (
            <Cutaway f={f} />
          ) : (
            <Loop f={f} />
          )}
        </Canvas>
      )}
      <Captions cues={cues} />
      <Sequence from={1920} premountFor={30}>
        <Card
          title="Measure, compare, drive."
          next="Now write the three lines inside the servo."
        />
      </Sequence>
    </Scene>
  );
}
export default {
  component: Servo,
  durationInFrames: 1980,
  poster: 801,
} satisfies Film;
