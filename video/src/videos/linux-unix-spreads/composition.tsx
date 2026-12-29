/*
    0..299   The 1956 constraint on the Bell System. F-U22
  300..719   University licences, media and shipping. F-U22
  720..1199  Berkeley extends Version 6. 2BSD, then 4.2BSD, which stands on 32/V. F-U27, F-U50
 1200..1559  System V precedes divestiture. Settlement year disputed. F-U22, F-U28
 1560..1979  Replacement files, Net/2 and USL v. BSDi. F-U29
 1980..2249  Settlement. The effect on Linux is Tanenbaum's view. F-U29, F-L01, F-L10
*/
import { useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CaptionBand,
  enter,
  Lettering,
  MachineRoom,
  Place,
  ramp,
  room as c,
  Solid,
} from "../../kit";
import { Cabinet, Campus, Document, Labs, Reel } from "./objects";
import cues from "./captions.json";

function Post({ f }: { f: number }) {
  return (
    <>
      <Labs x={402} y={507} />
      {[0, 1].map((i) => {
        const t = ramp(f, 353 + i * 197, 460 + i * 197),
          y = 343 + i * 354;
        return (
          <g key={i}>
            <Campus
              x={1280}
              y={y}
              name={i ? "Berkeley" : "University"}
              scale={0.71}
            />
            <Cabinet x={1669} y={y} />
            <Reel
              name="Unix"
              x={616 + 292 * t}
              y={666 + (y - 666) * t - 111 * Math.sin(t * Math.PI)}
              progress={enter(f, 319 + i * 197, 18)}
              turn={t * 175}
            />
          </g>
        );
      })}
    </>
  );
}
function Berkeley({ f }: { f: number }) {
  const move = ramp(f, 1085, 1160);
  const add = enter(f, 833, 28),
    network = enter(f, 972, 28);
  // From 3BSD on, the system underneath is Bell Labs' 32/V.
  const base = ramp(f, 938, 958);
  return (
    <>
      <Campus x={397} y={511} />
      <g transform={`translate(${976 + move * 119} 0)`}>
        {["Version 6 Unix", "vi and the C shell", "TCP/IP"].map((s, i) => (
          <Place
            key={s}
            x={-221}
            y={684 - i * 103}
            progress={[1, add, network][i]}
          >
            <Solid
              face={[c.wall, c.blue, c.cyan][i]}
              edge={[c.wallEdge, c.edge, c.wallEdge][i]}
              shape={<rect width={442} height={88} rx={20} />}
            />
            {i === 0 ? (
              ["Version 6 Unix", "Unix 32/V"].map((name, j) => (
                <g key={name} opacity={ramp(j ? base : 1 - base, 0.5, 1)}>
                  <Lettering x={221} y={43} colour={c.bg} style="title" size={47}>
                    {name}
                  </Lettering>
                </g>
              ))
            ) : (
              <Lettering x={221} y={43} colour={c.bg} style="title" size={47}>
                {s}
              </Lettering>
            )}
          </Place>
        ))}
        <Reel
          x={0}
          y={519 - 103 * (add + network)}
          name={network > 0.5 ? "4.2BSD" : add > 0.5 ? "2BSD" : "1BSD"}
        />
      </g>
      <Campus
        name="University"
        scale={0.72}
        x={1598}
        y={527}
        progress={enter(f, 1034, 20)}
      />
    </>
  );
}
function Breakup({ f }: { f: number }) {
  const tear = ramp(f, 1404, 1455);
  return (
    <>
      <Labs x={416} y={510} split={ramp(f, 1490, 1526)} />
      <Document
        x={795}
        y={283}
        stamp="1956"
        heading="Consent decree"
        tear={tear}
      />
      <Reel name="System V" x={1570} y={383} progress={enter(f, 1220, 27)} />
      <Place x={1360} y={591} progress={enter(f, 1302, 28)}>
        <path
          d="M193 -76Q292 -6 77 63"
          fill="none"
          stroke={c.wall}
          strokeWidth={12}
        />
        <Solid
          face={c.crateTape}
          edge={c.crateEdge}
          shape={
            <path d="M5 66L62 7Q69 0 81 0H389Q411 0 411 22V130Q411 152 389 152H81Q69 152 62 145L5 86Q-5 76 5 66Z" />
          }
        />
        <circle cx={60} cy={76} r={16} fill={c.wall} />
        <Lettering x={241} y={49} style="title" size={50}>
          For sale
        </Lettering>
        <Lettering x={241} y={106} size={36}>
          January 1983
        </Lettering>
      </Place>
    </>
  );
}
function Files({ f }: { f: number }) {
  const send = ramp(f, 1714, 1768);
  const sold = f >= 1770;
  return (
    <>
      <Campus x={379} y={520} />
      <g opacity={1 - ramp(f, 1670, 1700)}>
        {[0, 1, 2].map((i) => {
          const t = ramp(f, 1560 + i * 39, 1580 + i * 39);
          return (
            <g
              key={i}
              transform={`translate(${779 + Math.sin(t * Math.PI) * 100} ${378 + i * 100})`}
            >
              <Solid
                face={t < 0.5 ? c.wall : c.blue}
                edge={t < 0.5 ? c.wallEdge : c.edge}
                shape={<rect width={352} height={85} rx={16} />}
              />
              <Lettering x={176} y={42} size={44} style="title" colour={c.bg}>
                {t < 0.5 ? "AT&T code" : "BSD code"}
              </Lettering>
            </g>
          );
        })}
      </g>
      <Reel
        x={957 + 528 * send}
        y={484 - 135 * Math.sin(send * Math.PI)}
        name={sold ? "BSD/386" : "Net/2"}
        turn={180 * send}
        progress={enter(f, 1671, 29)}
      />
      <Place x={1295} y={667} progress={enter(f, 1772, 19)}>
        <Solid
          face={c.crateTape}
          edge={c.crateEdge}
          shape={<rect width={380} height={105} rx={23} />}
        />
        <Lettering x={190} y={53} size={50} style="title">
          BSDi
        </Lettering>
      </Place>
      <Document
        x={715}
        y={293}
        heading="USL v. BSDi"
        stamp="1992"
        progress={enter(f, 1840, 35)}
      />
    </>
  );
}
function Settlement({ f }: { f: number }) {
  const growth = ramp(f, 2087, 2192);
  return (
    <>
      <Document
        x={287}
        y={288}
        heading="USL v. BSDi"
        stamp={f < 2014 ? "1992" : "Settled"}
        colour={f < 2014 ? c.red : c.green}
      />
      <g transform="translate(1327 631)">
        <ellipse cy={68} rx={201} ry={37} fill={c.shadow} />
        <path
          d={`M0 0 Q-42 -105 8 ${-114 - 201 * growth}`}
          fill="none"
          stroke={c.greenEdge}
          strokeWidth={30}
          strokeLinecap="round"
        />
        {[-1, 1, -1, 1].map((dir, i) => {
          const p = i === 0 ? 1 : enter(f, 2090 + i * 24, 28);
          return (
            <g
              key={i}
              opacity={p}
              transform={`translate(${i > 2 ? 0 : -13} ${-65 - i * 76 * growth}) scale(${dir} 1)`}
            >
              <Solid
                face={c.green}
                edge={c.greenEdge}
                shape={<path d="M0 0Q10 -119 156 -98Q139 13 0 0Z" />}
              />
            </g>
          );
        })}
        <Solid
          face={c.crate}
          edge={c.crateEdge}
          depth={16}
          shape={<rect x={-202} y={-36} width={404} height={143} rx={34} />}
        />
        <Lettering x={0} y={9} size={50} style="title">
          Linux
        </Lettering>
        <Lettering x={0} y={67} size={40}>
          1991
        </Lettering>
      </g>
    </>
  );
}
function Spreads() {
  const f = useCurrentFrame();
  const year =
    f < 300
      ? "1956"
      : f < 720
        ? "University licences"
        : f < 833
          ? "1978"
          : f < 960
            ? "1979"
            : f < 1200
              ? "1983"
              : f < 1395
                ? "System V"
                : f < 1560
                  ? "1 January 1984"
                  : f < 1770
                    ? "1991"
                    : f < 1980
                      ? "1992"
                      : "February 1994";
  return (
    <MachineRoom title="How Unix spread">
      <Lettering
        x={1816}
        y={82}
        align="end"
        style="body"
        colour={c.secondary}
        size={49}
      >
        {year}
      </Lettering>
      {f < 300 ? (
        <>
          <Labs x={534} y={510} />
          <Document
            x={1120}
            y={282}
            heading="Consent decree"
            stamp="1956"
            progress={enter(f, 72, 42)}
          />
        </>
      ) : f < 720 ? (
        <Post f={f} />
      ) : f < 1200 ? (
        <Berkeley f={f} />
      ) : f < 1560 ? (
        <Breakup f={f} />
      ) : f < 1980 ? (
        <Files f={f} />
      ) : (
        <Settlement f={f} />
      )}
      <CaptionBand frame={f} cues={cues} code={["vi"]} />
    </MachineRoom>
  );
}
export default {
  component: Spreads,
  durationInFrames: 2250,
  poster: 692,
} satisfies Film;
