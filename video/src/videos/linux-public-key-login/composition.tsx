/*
     0..164   Type ssh gull. The private plate stays under desk throughout.
   165..479   Make the pair. Slide a copy of the public half into gull's file.
   480..854   Check the host signature, seal the track and show both identifiers.
   855..1154  Offer learner and a key. Pick out the matching entry on gull.
  1155..1499  Stamp the request on desk. Send the signature down the sleeve.
  1500..1829  Fit the signature, open the shutters and show gull's log.
  1830..2099  Connect stranger to gull. Carry the same stamp across again.
  2100..2249  The tabs are different. The old stamp cannot seat.
*/
import { Easing, useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CaptionBand,
  enter,
  FileCard,
  KeyPlate,
  Lettering,
  MachineRoom,
  NetworkTrack,
  Place,
  ramp,
  room,
  SealedConnection,
  ServerCase,
  Signature,
  Solid,
  Terminal,
} from "../../kit";
import cues from "./captions.json";

const desk = 390;
const stranger = 960;
const gull = 1530;
const rail = 762;
const host = [26, 60, 60, 26];
const first = { id: "9c41 e0…", tabs: [-149, -57, 144] };
const next = { id: "2f7b 83…", tabs: [-100, 40] };
const authorised = "~/.ssh/authorized_keys";

function Verdict({
  x,
  y,
  failed = false,
}: {
  x: number;
  y: number;
  failed?: boolean;
}) {
  return (
    <Place x={x} y={y}>
      <Solid
        face={failed ? room.red : room.green}
        edge={failed ? room.redEdge : room.greenEdge}
        shape={<circle r={56} />}
        depth={7}
      />
      <path
        d={failed ? "M-21 -21L21 21M21 -21L-21 21" : "M-28 0l19 19L28 -21"}
        fill="none"
        stroke={room.bg}
        strokeWidth={15}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Place>
  );
}

function Pair({ f }: { f: number }) {
  const reveal = ramp(f, 185, 235);
  return (
    <>
      <FileCard x={716} y={230} width={1110} height={178}>
        <Lettering x={54} y={88} align="start" size={66}>
          ~/.ssh/id_ed25519
        </Lettering>
      </FileCard>
      <Place x={716} y={466} progress={reveal}>
        <FileCard x={0} y={0} width={1110} height={350}>
          <Lettering x={54} y={58} align="start" size={63}>
            ~/.ssh/id_ed25519.pub
          </Lettering>
          <rect
            x={30}
            y={122}
            width={1050}
            height={199}
            rx={20}
            fill={room.panel}
          />
          {["ssh-ed25519", "AAAAC3NzaC1lZDI1NTE5AAAAIC5W…", "learner@desk"].map(
            (s, i) => (
              <Lettering
                key={s}
                x={56}
                y={155 + i * 62}
                align="start"
                size={54}
                colour={i === 1 ? room.panelInk : room.panelCyan}
              >
                {s}
              </Lettering>
            ),
          )}
        </FileCard>
      </Place>
      <KeyPlate x={desk} y={500 + 211 * reveal} />
    </>
  );
}

function Enrol({ f }: { f: number }) {
  const copy = ramp(f, 349, 429);
  return (
    <>
      <FileCard x={1136} y={517} width={738} height={317} fold={55}>
        <Lettering x={354} y={66} size={49}>
          {authorised}
        </Lettering>
        <rect
          x={147}
          y={131}
          width={494}
          height={152}
          rx={29}
          fill={room.stage}
        />
      </FileCard>
      <KeyPlate x={desk} y={718} />
      <KeyPlate x={desk + (gull - desk) * copy} y={718} />
    </>
  );
}

function HostCheck({ f }: { f: number }) {
  const travel = ramp(f, 500, 567);
  return (
    <>
      <FileCard x={52} y={585} width={676} height={260} fold={52}>
        <Lettering x={320} y={53} size={52}>
          ~/.ssh/known_hosts
        </Lettering>
        <KeyPlate x={338} y={169} pattern={host} label="Host key" />
      </FileCard>
      <Signature x={gull - 490 * travel} y={754} label="gull" pattern={host} />
      {f >= 606 && <Verdict x={735} y={748} />}
    </>
  );
}

function Identifier({ x, replay }: { x: number; replay: boolean }) {
  const { id, tabs } = replay ? next : first;
  return (
    <Place x={x} y={610}>
      <Solid
        face={room.yellow}
        edge={room.crateEdge}
        depth={5}
        shadow={4}
        shape={
          <>
            <rect x={-228} y={-40} width={456} height={80} rx={19} />
            {tabs.map((t) => (
              <rect key={t} x={t - 28} y={30} width={56} height={40} rx={5} />
            ))}
          </>
        }
      />
      <Lettering x={0} y={-2} size={61}>
        {id}
      </Lettering>
    </Place>
  );
}

function Channel({ f, replay }: { f: number; replay: boolean }) {
  const left = replay ? stranger : desk;
  const t = f - (replay ? 1830 : 675);
  return (
    <>
      <SealedConnection
        x={(left + gull) / 2}
        y={rail}
        width={gull - left + 596}
        seal={ramp(t, 8, 58)}
      />
      <g opacity={enter(t, 91, 23)}>
        <Identifier x={left} replay={replay} />
        <Identifier x={gull} replay={replay} />
      </g>
    </>
  );
}

function Offer({ f }: { f: number }) {
  const travel = ramp(f, 890, 966);
  const found = f >= 1070;
  return (
    <>
      <Place x={desk + (gull - desk) * travel} y={rail + 5}>
        <Solid
          face={room.orange}
          edge={room.wallEdge}
          shape={<rect x={-247} y={-80} width={494} height={160} rx={25} />}
        />
        <Lettering x={0} y={-50} size={52} colour={room.bg}>
          learner
        </Lettering>
        <KeyPlate x={0} y={32} />
      </Place>
      {f >= 1005 && (
        <FileCard x={649} y={230} width={622} height={304} fold={38}>
          <Lettering x={311} y={72} size={44}>
            {authorised}
          </Lettering>
          <rect
            x={60}
            y={121}
            width={502}
            height={151}
            rx={27}
            fill={found ? room.yellow : room.stage}
          />
          <KeyPlate x={311} y={191} />
        </FileCard>
      )}
    </>
  );
}

function Proof({ f, replay }: { f: number; replay: boolean }) {
  const travel = replay ? ramp(f, 2000, 2065) : ramp(f, 1373, 1461);
  const start = replay ? stranger : desk;
  const press = replay ? 0 : ramp(f, 1197, 1233) - ramp(f, 1272, 1308);
  const signed = replay || f >= 1233;
  const fit = replay ? 0 : ramp(f, 1526, 1570);
  const reject = ramp(f, 2128, 2172);
  const x = start + (gull - start) * travel;
  return (
    <>
      {!replay && travel > 0 && (
        <Signature
          x={desk}
          y={770}
          label="learner"
          stamped={false}
          notches={first.tabs}
        />
      )}
      <g
        transform={`translate(${x - 110 * reject} ${770 - 38 * (fit + press)}) rotate(${5 * reject})`}
      >
        <Signature
          x={0}
          y={0}
          label={signed ? first.id : "learner"}
          stamped={signed}
          notches={first.tabs}
        />
      </g>
      {f >= 1601 && !replay && <Verdict x={1794} y={740} />}
      {reject === 1 && <Verdict x={1715} y={754} failed />}
    </>
  );
}

function Shutters({ f }: { f: number }) {
  const open = f < 1830 ? ramp(f, 1653, 1684) : 0;
  const refused = f >= 2172;
  return (
    <svg x={gull - 210} y={336} width={420} height={88} overflow="hidden">
      <rect
        width={420}
        height={88}
        rx={16}
        fill={refused ? room.red : open ? room.green : room.panel}
      />
      {open > 0 && (
        <Lettering x={210} y={43} colour={room.bg} size={58}>
          learner
        </Lettering>
      )}
      {!refused &&
        [-1, 1].map((side) => (
          <g
            key={side}
            transform={`translate(${210 + side * (108 + 210 * open)} 0)`}
          >
            <rect x={-102} width={204} height={88} rx={12} fill={room.wall} />
            <circle cx={-side * 64} cy={44} r={13} fill={room.matEdge} />
          </g>
        ))}
      {refused && (
        <Lettering x={210} y={43} style="title" size={56} colour={room.bg}>
          Refused
        </Lettering>
      )}
    </svg>
  );
}

function Log() {
  return (
    <Place x={960} y={723}>
      <Solid
        face={room.panel}
        edge={room.wall}
        shape={<rect x={-835} y={-108} width={1670} height={216} rx={29} />}
      />
      <Lettering x={0} y={-46} size={61} colour={room.panelCyan}>
        Accepted publickey for learner
      </Lettering>
      <Lettering x={0} y={43} size={61} colour={room.panelInk}>
        from 10.20.0.3 port 34336 ssh2: ED25519
      </Lettering>
    </Place>
  );
}

function PublicKeyLogin() {
  const f = useCurrentFrame();
  const pair = f >= 165 && f < 315;
  const replay = f >= 1830;
  const log = f >= 1715 && !replay;
  return (
    <MachineRoom title="Logging in with a key">
      {f >= 165 && f < 480 ? (
        <Lettering x={1818} y={81} align="end" style="title" size={56}>
          One-time setup
        </Lettering>
      ) : (
        !replay && (
          <Terminal
            x={870}
            y={25}
            width={986}
            prompt="learner@desk:~$"
            size={57}
            command="ssh gull"
            typed={ramp(f, 12, 94, Easing.linear)}
          />
        )
      )}
      {!pair && !log && (
        <NetworkTrack
          x={0}
          y={f >= 315 && f < 480 ? 718 : rail}
          sockets={[replay ? stranger : desk, gull]}
          rise={408}
        />
      )}
      <ServerCase x={desk} y={324} name="desk" address="10.20.0.3" active />
      {pair && <Pair f={f} />}
      <KeyPlate x={desk} y={500} privateKey />
      {!pair && (
        <ServerCase
          x={gull}
          y={324}
          name="gull"
          address="10.20.0.2"
          receiving={
            (f >= 429 && f < 480) ||
            (f >= 966 && f < 1155) ||
            (f >= 1461 && f < 1650) ||
            f >= 2065
          }
        />
      )}
      {replay && <ServerCase x={stranger} y={324} name="stranger" />}
      {f >= 315 && f < 480 && <Enrol f={f} />}
      {f >= 480 && f < 675 && <HostCheck f={f} />}
      {f >= 675 && !log && <Channel f={f} replay={replay} />}
      {f >= 855 && f < 1155 && <Offer f={f} />}
      {f >= 1155 && <KeyPlate x={gull} y={500} />}
      {((f >= 1155 && !replay && !log) || f >= 1980) && (
        <Proof f={f} replay={replay} />
      )}
      {f >= 1500 && <Shutters f={f} />}
      {log && <Log />}
      <CaptionBand
        frame={f}
        cues={cues}
        code={["desk", "gull", "gull?", "known_hosts", "authorized_keys"]}
      />
    </MachineRoom>
  );
}

export default {
  component: PublicKeyLogin,
  durationInFrames: 2250,
  poster: 1417,
} satisfies Film;
