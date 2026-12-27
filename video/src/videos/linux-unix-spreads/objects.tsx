import { useId } from "react";
import {
  FileCard,
  Lettering,
  Place,
  room as c,
  Solid,
  type Placement,
} from "../../kit";

// Architecture is drawn in local pixels around the centre of its lawn.
function Trees({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cy={18} rx={50} ry={19} fill={c.shadow} />
      <rect x={-10} y={-65} width={20} height={81} rx={9} fill={c.wall} />
      <Solid
        face={c.green}
        edge={c.greenEdge}
        depth={14}
        shadow={0}
        shape={
          <path d="M-47 -59Q-47 -92 -24 -125Q0 -159 24 -125Q47 -92 47 -59C47 -9 -47 -9 -47 -59Z" />
        }
      />
      <ellipse
        cx={-14}
        cy={-84}
        rx={10}
        ry={21}
        fill={c.bg}
        opacity={0.22}
        transform="rotate(20 -14 -84)"
      />
    </g>
  );
}
function Lawn() {
  return (
    <>
      <Solid
        face="#c8efd8"
        edge="#8dceb0"
        depth={13}
        shadow={15}
        shape={<rect x={-290} y={48} width={580} height={160} rx={80} />}
      />
      <path d="M-47 116H47L82 208H-82Z" fill={c.crateTape} />
      <Trees x={-232} y={145} />
      <Trees x={233} y={157} />
    </>
  );
}
function Door() {
  return (
    <>
      <rect x={-56} y={48} width={112} height={93} rx={9} fill={c.wallEdge} />
      {[-1, 1].map((i) => (
        <g key={i}>
          <rect
            x={i * 25 - 21}
            y={58}
            width={42}
            height={75}
            rx={4}
            fill={c.cyan}
          />
          <circle cx={i * 13} cy={101} r={5} fill={c.crateTape} />
        </g>
      ))}
      <Solid
        face={c.bg}
        edge={c.matEdge}
        depth={10}
        shape={<rect x={-90} y={132} width={180} height={20} rx={9} />}
      />
    </>
  );
}
export function Labs({ split = 0, ...place }: Placement & { split?: number }) {
  return (
    <Place {...place}>
      <Lawn />
      {[-1, 1].map((i) => (
        <g key={i} transform={`translate(${i * (156 + split * 104)} -69)`}>
          <Solid
            face={c.wall}
            edge={c.wallEdge}
            shape={<rect x={-104} width={208} height={186} rx={16} />}
          />
          {[0, 1, 2].map((j) => (
            <g key={j} transform={`translate(0 ${j * 51 + 21})`}>
              <rect x={-88} width={176} height={33} rx={7} fill={c.cyan} />
              {[0, 1, 2, 3].map((k) => (
                <rect
                  key={k}
                  x={-87 + k * 46}
                  width={36}
                  height={24}
                  rx={5}
                  fill={c.panelCyan}
                />
              ))}
            </g>
          ))}
          <Solid
            face={c.bg}
            edge={c.matEdge}
            shape={<rect x={-113} y={-33} width={226} height={36} rx={10} />}
          />
        </g>
      ))}
      <Solid
        face={c.bg}
        edge={c.matEdge}
        depth={12}
        shape={<rect x={-123} y={-163} width={246} height={291} rx={15} />}
      />
      <rect x={-122} y={-135} width={244} height={73} fill={c.blue} />
      <Lettering x={0} y={-100} size={49} style="title" colour={c.bg}>
        Bell Labs
      </Lettering>
      <Lettering x={0} y={-10} size={48} style="title">
        AT&amp;T
      </Lettering>
      <Solid
        face={c.wall}
        edge={c.wallEdge}
        shape={<rect x={-140} y={-185} width={280} height={39} rx={12} />}
      />
      <Door />
    </Place>
  );
}

export function Campus({
  name = "Berkeley",
  scale = 1,
  ...place
}: Placement & { name?: string; scale?: number }) {
  return (
    <Place {...place}>
      <g transform={`scale(${scale})`}>
        <Lawn />
        <rect
          x={-186}
          y={-63}
          width={372}
          height={201}
          rx={12}
          fill={c.crateEdge}
        />
        <path d="M-185 -10H185V117H-185Z" fill={c.crate} />
        <Door />
        {[-158, -91, 91, 158].map((x) => (
          <g key={x}>
            <rect
              x={x - 21}
              y={-13}
              width={42}
              height={134}
              rx={9}
              fill={c.matEdge}
            />
            <rect
              x={x - 21}
              y={-4}
              width={31}
              height={122}
              rx={9}
              fill={c.bg}
            />
            <rect
              x={x - 28}
              y={106}
              width={56}
              height={19}
              rx={6}
              fill={c.bg}
            />
          </g>
        ))}
        <Solid
          face={c.bg}
          edge={c.matEdge}
          shape={<rect x={-212} y={118} width={424} height={24} rx={9} />}
        />
        <Solid
          face={c.blue}
          edge={c.edge}
          depth={15}
          shape={
            <path d="M-225 -94L-12 -200Q0 -206 12 -200L225 -94Q240 -81 220 -76H-220Q-240 -81 -225 -94Z" />
          }
        />
        <circle cy={-132} r={27} fill={c.bg} />
        <path
          d="M0 -148V-131L12 -124"
          stroke={c.wall}
          strokeWidth={8}
          fill="none"
          strokeLinecap="round"
        />
        <Solid
          face={c.bg}
          edge={c.matEdge}
          shape={<rect x={-221} y={-74} width={442} height={71} rx={12} />}
        />
        <Lettering x={0} y={-39} size={53} style="title">
          {name}
        </Lettering>
      </g>
    </Place>
  );
}

function Spool({ turn = 0 }: { turn?: number }) {
  return (
    <g transform={`rotate(${turn})`}>
      <circle r={98} fill={c.bg} />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <rect x={-18} y={-84} width={36} height={48} rx={17} fill={c.wall} />
          <rect x={-16} y={-77} width={32} height={41} rx={16} fill={c.cyan} />
        </g>
      ))}
      <circle r={26} fill={c.blue} />
      <circle r={10} fill={c.wallEdge} />
    </g>
  );
}
export function Cabinet(place: Placement) {
  return (
    <Place {...place}>
      <Solid
        face={c.wall}
        edge={c.wallEdge}
        depth={15}
        shadow={13}
        shape={<rect x={-109} y={-133} width={218} height={266} rx={18} />}
      />
      <rect x={-96} y={-113} width={192} height={95} rx={10} fill={c.panel} />
      {[-47, 47].map((x) => (
        <g key={x} transform={`translate(${x} -66) scale(.39)`}>
          <Spool />
        </g>
      ))}
      <Lettering x={0} y={21} size={40} colour={c.bg}>
        PDP-11
      </Lettering>
      {Array.from({ length: 9 }, (_, i) => (
        <rect
          key={i}
          x={-87 + i * 20}
          y={66}
          width={14}
          height={33}
          rx={5}
          fill={i % 3 === 0 ? c.crate : c.panelCyan}
        />
      ))}
    </Place>
  );
}

export function Reel({
  name,
  turn = 0,
  ...place
}: Placement & { name: string; turn?: number }) {
  return (
    <Place {...place}>
      <ellipse cy={47} rx={125} ry={87} fill={c.shadow} />
      <ellipse cy={33} rx={125} ry={88} fill={c.edge} />
      <ellipse cy={25} rx={125} ry={88} fill={c.blue} />
      <ellipse cy={13} rx={115} ry={86} fill={c.wallEdge} />
      <ellipse cy={8} rx={125} ry={88} fill={c.matEdge} />
      <g transform="scale(1.27 .9)">
        <Spool turn={turn} />
      </g>
      <Solid
        face={c.blue}
        edge={c.edge}
        depth={7}
        shape={<rect x={-127} y={62} width={254} height={72} rx={15} />}
      />
      <Lettering x={0} y={97} style="title" size={44} colour={c.bg}>
        {name}
      </Lettering>
    </Place>
  );
}

export function Document({
  heading,
  stamp,
  colour = c.red,
  tear = 0,
  ...place
}: Placement & {
  heading: string;
  stamp: string;
  colour?: string;
  tear?: number;
}) {
  const id = useId();
  const edge = "L268 438L228 368L267 295L224 210L262 142L232 81L263 -30";
  return (
    <Place {...place}>
      {[-1, 1].map((i) => (
        <g
          key={i}
          transform={`translate(${i * 99 * tear} ${90 * tear}) rotate(${i * 13 * tear} 245 225)`}
          opacity={1 - tear}
        >
          <clipPath id={id + i}>
            <path d={`M${i < 0 ? -30 : 550} -30V500H245${edge}Z`} />
          </clipPath>
          <g
            clipPath={tear === 0 ? undefined : `url(#${id + i})`}
            opacity={tear === 0 && i > 0 ? 0 : 1}
          >
            <FileCard x={0} y={0} width={491} height={442}>
              <Lettering x={36} y={89} align="start" style="title" size={46}>
                {heading}
              </Lettering>
              {[405, 288, 379, 269].map((w, i) => (
                <rect
                  key={i}
                  x={41}
                  y={146 + i * 36}
                  width={w}
                  height={14}
                  rx={7}
                  fill={c.matEdge}
                />
              ))}
              <g transform="translate(254 345) rotate(-8)">
                <rect
                  x={-195}
                  y={-51}
                  width={390}
                  height={102}
                  rx={15}
                  fill={colour}
                />
                <Lettering x={0} y={-3} size={54} style="title" colour={c.bg}>
                  {stamp}
                </Lettering>
              </g>
            </FileCard>
          </g>
        </g>
      ))}
    </Place>
  );
}
