/*
     0..149   First visit. TCP is open and the CA key is already on desk.
   150..479   The two hellos cross the bare track in opposite directions.
   480..854   Make matching secrets locally. The listener has no private part.
   855..1199  Seal the track. Extensions and certificate follow ServerHello.
  1200..1544  Sign the transcript on gull. Send that ticket, then Finished.
  1545..2024  Check the issuer's stamp, the requested name and the date.
  2025..2429  Fit the ticket on desk. A copy of the card lacks the private key.
  2430..2594  Send Finished and GET / together, in that order.
  2595..2909  Look from outside the sleeve, with stranger.
  2910..3119  Count full round trips up to the first request.
*/
import { Easing, useCurrentFrame } from "remotion";
import type { Film } from "../../Root";
import {
  CaptionBand,
  CertificateCard,
  enter,
  FileCard,
  KeyPlate,
  KeyShare,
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
  TlsMessage,
  TranscriptTag,
} from "../../kit";
import cues from "./captions.json";

const desk = 370;
const gull = 1550;
const rail = 755;
const host = "gull.station.internal";
const command = `curl https://${host}/`;
const clientShare = [60, 44, 30, 18];
const serverShare = [18, 30, 44, 60];
const secret = [60, 22, 60, 22];
const signing = [26, 60, 60, 26];
const authority = [60, 26, 26, 60];
const tabs = [-148, -32, 140];
const certificate = {
  name: host,
  issuer: "Station CA",
  expires: "5 April 2027",
  keyType: "ECDSA P-256",
  subjectPattern: signing,
  issuerPattern: authority,
};
type Shot = { f: number };

function Cases({
  listener = false,
  received,
}: {
  listener?: boolean;
  received?: string;
}) {
  return (
    <>
      <ServerCase
        x={desk}
        y={329}
        name="desk"
        address="10.20.0.3"
        active
        receiving={received === "desk"}
      />
      {listener && <ServerCase x={960} y={329} name="stranger" />}
      <ServerCase
        x={gull}
        y={329}
        name="gull"
        address="10.20.0.2"
        receiving={received === "gull"}
      />
    </>
  );
}

function TrustStore({
  x,
  y,
  detail = false,
}: {
  x: number;
  y: number;
  detail?: boolean;
}) {
  return (
    <FileCard
      x={x - 308}
      y={y}
      width={616}
      height={detail ? 360 : 286}
      fold={48}
    >
      <Lettering x={308} y={49} size={53}>
        /etc/ssl/certs
      </Lettering>
      <Lettering x={308} y={119} size={54} style="title">
        Station CA
      </Lettering>
      <KeyPlate x={308} y={205} pattern={authority} />
      {detail && (
        <Lettering x={308} y={309} size={53}>
          {certificate.keyType}
        </Lettering>
      )}
    </FileCard>
  );
}

function Hello({ f }: Shot) {
  const first = f < 330;
  const travel = first ? ramp(f, 192, 286) : ramp(f, 358, 442);
  return (
    <>
      <NetworkTrack x={0} y={718} sockets={[desk, gull]} rise={370} />
      <Cases
        listener
        received={travel === 1 ? (first ? "gull" : "desk") : undefined}
      />
      <KeyPlate
        x={desk}
        y={507}
        privateKey
        label="Private part"
        pattern={clientShare}
      />
      {!first && (
        <KeyPlate
          x={gull}
          y={507}
          privateKey
          label="Private part"
          pattern={serverShare}
        />
      )}
      <Place x={420 + 1080 * (first ? travel : 1 - travel)} y={718}>
        <Solid
          face={room.bg}
          edge={room.matEdge}
          shape={<rect x={-368} y={-134} width={736} height={268} rx={28} />}
        />
        <Lettering x={-335} y={-89} size={55} align="start">
          {first ? "ClientHello" : "ServerHello"}
        </Lettering>
        <Lettering
          x={335}
          y={-89}
          size={50}
          style="title"
          colour={room.cyan}
          align="end"
        >
          {first ? "1524 bytes" : "1206 bytes"}
        </Lettering>
        <Lettering x={0} y={-20} size={54}>
          {first ? host : "X25519MLKEM768"}
        </Lettering>
        <Lettering x={-137} y={66} size={55} style="title">
          Key share
        </Lettering>
        <KeyShare
          x={146}
          y={66}
          name={first ? "desk" : "gull"}
          pattern={first ? clientShare : serverShare}
        />
      </Place>
    </>
  );
}

function Exchange({ f }: Shot) {
  const listener = f >= 690;
  return (
    <>
      <Cases listener />
      {[desk, 960, gull].map((x) => (
        <Place key={x} x={x} y={520}>
          <KeyShare x={-119} y={0} name="desk" pattern={clientShare} />
          <KeyShare x={119} y={0} name="gull" pattern={serverShare} />
          {x === 960 ? (
            <>
              <Lettering x={0} y={129} style="title" size={55}>
                No private part
              </Lettering>
              <Place x={0} y={269} progress={listener ? enter(f, 714, 21) : 0}>
                <Lettering x={0} y={0} style="title" size={62}>
                  No secret
                </Lettering>
              </Place>
            </>
          ) : (
            <>
              <KeyPlate
                x={0}
                y={129}
                privateKey
                label="Private part"
                pattern={x === desk ? clientShare : serverShare}
              />
              <KeyPlate
                x={0}
                y={269}
                privateKey
                label="Secret"
                pattern={secret}
                progress={enter(f, x === desk ? 528 : 599, 31)}
              />
            </>
          )}
        </Place>
      ))}
    </>
  );
}

function Track({
  seal = 1,
  outside = false,
}: {
  seal?: number;
  outside?: boolean;
}) {
  return (
    <>
      <NetworkTrack x={0} y={rail} sockets={[desk, gull]} rise={414} />
      <SealedConnection x={960} y={rail} width={1740} seal={seal} />
      {outside && (
        <rect
          x={120}
          y={rail - 84}
          width={1680}
          height={168}
          fill={room.panelCyan}
        />
      )}
    </>
  );
}

function Reply({ f }: Shot) {
  const encrypted = f >= 1005;
  const extension = f < 1101;
  const signature = f >= 1395 && f < 1470;
  const travel = extension
    ? ramp(f, 1018, 1070)
    : signature
      ? ramp(f, 1400, 1439)
      : f < 1395
        ? ramp(f, 1111, 1167)
        : ramp(f, 1471, 1514);
  return (
    <>
      <Track seal={ramp(f, 883, 944)} />
      <Cases received={travel === 1 ? "desk" : undefined} />
      {!encrypted ? (
        <>
          {[desk, gull].map((x) => (
            <KeyPlate
              key={x}
              x={x}
              y={524}
              privateKey
              label="Secret"
              pattern={secret}
            />
          ))}
          <Lettering x={960} y={285} size={55} style="title">
            Cipher suite
          </Lettering>
          <Lettering x={960} y={371} size={48}>
            TLS_AES_256_GCM_SHA384
          </Lettering>
        </>
      ) : signature ? (
        <>
          <KeyPlate x={gull} y={522} privateKey pattern={signing} />
          <Lettering x={960} y={301} size={55}>
            CertificateVerify
          </Lettering>
          <Lettering x={960} y={388} size={56} style="title" colour={room.cyan}>
            75 bytes
          </Lettering>
          <Signature
            x={gull - (gull - desk) * travel}
            y={rail}
            pattern={signing}
            label="gull"
            notches={tabs}
          />
        </>
      ) : (
        <TlsMessage
          y={rail}
          x={extension ? 1430 - 940 * travel : gull - (gull - desk) * travel}
          name={
            extension
              ? "EncryptedExtensions"
              : f < 1395
                ? "Certificate"
                : "Finished"
          }
          bytes={extension ? 2 : f < 1395 ? 431 : 48}
        />
      )}
    </>
  );
}

function Tick({ x, y, progress }: { x: number; y: number; progress: number }) {
  return (
    <Place x={x} y={y} progress={progress}>
      <Solid
        face={room.green}
        edge={room.greenEdge}
        depth={6}
        shape={<circle r={52} />}
      />
      <path
        d="M-26 0l18 18L27 -20"
        stroke={room.bg}
        strokeWidth={15}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Place>
  );
}

// The tabs identify the particular transcript, not fields sent on the wire.
function Transcript({ f, verify }: Shot & { verify: boolean }) {
  const fit = verify ? ramp(f, 2072, 2115) : ramp(f, 1250, 1296);
  const stamped = verify || fit === 1;
  return (
    <Place x={verify ? 483 : 1437} y={0}>
      <KeyPlate x={0} y={246} privateKey={!verify} pattern={signing} />
      <TranscriptTag
        x={0}
        y={604}
        tabs={tabs}
        messages={[
          "ClientHello",
          "ServerHello",
          "EncryptedExtensions",
          "Certificate",
        ]}
      />
      <Signature
        x={0}
        y={770 - 84 * fit}
        label={stamped ? "gull" : "Unsigned"}
        pattern={signing}
        stamped={stamped}
        notches={tabs}
      />
      {verify && <Tick x={295} y={702} progress={enter(f, 2150, 16)} />}
    </Place>
  );
}

function Proof({ f }: Shot) {
  const verify = f >= 2025 && f < 2220;
  if (f >= 2220 && f < 2325) {
    return (
      <>
        <CertificateCard
          x={957 - 914 * ramp(f, 2230, 2287)}
          y={210}
          {...certificate}
        />
        <CertificateCard x={957} y={210} {...certificate} />
      </>
    );
  }
  return (
    <>
      <CertificateCard
        x={verify ? 957 : 43}
        y={210}
        {...certificate}
        field="key"
      />
      <Transcript f={f} verify={verify} />
    </>
  );
}

function Checks({ f }: Shot) {
  const issuer = f < 1740;
  const name = !issuer && f < 1890;
  const start = issuer ? 1545 : name ? 1740 : 1890;
  return (
    <>
      <ServerCase x={478} y={329} name="desk" address="10.20.0.3" active />
      {issuer ? (
        <TrustStore x={478} y={484} detail />
      ) : (
        <FileCard x={64} y={516} width={828} height={258} fold={56}>
          <Lettering x={414} y={66} size={57} style="title">
            {name ? "Name in the address" : "Date on desk"}
          </Lettering>
          <Lettering x={414} y={167} size={59}>
            {name ? host : "5 January 2027"}
          </Lettering>
        </FileCard>
      )}
      <CertificateCard
        x={957}
        y={210}
        {...certificate}
        field={issuer ? "issuer" : name ? "name" : "date"}
      />
      <Tick
        x={866}
        y={issuer ? 741 : 772}
        progress={enter(f, start + 75, 17)}
      />
    </>
  );
}

function Request({ f }: Shot) {
  const travel = ramp(f, 2461, 2550);
  return (
    <>
      <Track />
      <Cases received={travel === 1 ? "gull" : undefined} />
      <TlsMessage x={657 + 900 * travel} y={rail} name="Finished" bytes={48} />
      <TlsMessage x={290 + 900 * travel} y={rail} name="GET /" />
    </>
  );
}

function Outside({ f }: Shot) {
  return (
    <>
      <Track outside />
      <Cases listener />
      <Lettering x={960} y={539} size={53}>
        ClientHello: {host}
      </Lettering>
      {f >= 2775 ? (
        <Lettering x={960} y={rail} size={64} style="title">
          Encrypted data
        </Lettering>
      ) : (
        <Place x={964 - 690 * ramp(f, 2620, 2737)} y={rail}>
          {[
            [0, 278],
            [329, 121],
            [612, 182],
          ].map(([x, width]) => (
            <Solid
              key={x}
              face={room.wall}
              edge={room.wallEdge}
              depth={7}
              shape={<rect x={x} y={-56} width={width} height={112} rx={23} />}
            />
          ))}
        </Place>
      )}
    </>
  );
}

function Trips({ f }: Shot) {
  return (
    <>
      <Lettering x={960} y={256} style="title" size={67}>
        Round trips before the first request
      </Lettering>
      {[2, 1].map((count, i) => (
        <Place key={count} x={265} y={455 + i * 260}>
          <Lettering x={0} y={0} size={70}>
            TLS 1.{i + 2}
          </Lettering>
          {Array.from({ length: count }, (_, j) => {
            const start = 2921 + (i * 2 + j) * 52;
            return (
              <Place key={j} x={445 + j * 480} y={0}>
                <Solid
                  face={room.wall}
                  edge={room.wallEdge}
                  shape={
                    <rect x={-218} y={-88} width={436} height={176} rx={37} />
                  }
                />
                <path
                  d="M-166 -46H133a46 46 0 0 1 0 92H-166"
                  stroke={room.panelCyan}
                  strokeWidth={20}
                  fill="none"
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - ramp(f, start, start + 22)}
                />
                <Lettering x={0} y={0} size={57} style="title" colour={room.bg}>
                  {j + 1}
                </Lettering>
              </Place>
            );
          })}
          <TlsMessage x={386 + count * 480} y={0} name="GET /" />
        </Place>
      ))}
    </>
  );
}

function TlsHandshake() {
  const f = useCurrentFrame();
  return (
    <MachineRoom title="The TLS 1.3 handshake">
      <Terminal
        x={715}
        y={25}
        width={1157}
        size={48}
        command={command}
        typed={ramp(f, 10, 100, Easing.linear)}
      />
      {f < 150 ? (
        <>
          <NetworkTrack x={0} y={rail} sockets={[desk, gull]} rise={414} />
          <Cases />
          <TrustStore x={desk} y={534} />
          <Lettering x={960} y={rail - 94} size={61} style="title">
            TCP port 443
          </Lettering>
        </>
      ) : f < 480 ? (
        <Hello f={f} />
      ) : f < 855 ? (
        <Exchange f={f} />
      ) : f < 1200 || (f >= 1395 && f < 1545) ? (
        <Reply f={f} />
      ) : f >= 1545 && f < 2025 ? (
        <Checks f={f} />
      ) : f < 2430 ? (
        <Proof f={f} />
      ) : f < 2595 ? (
        <Request f={f} />
      ) : f < 2910 ? (
        <Outside f={f} />
      ) : (
        <Trips f={f} />
      )}
      <CaptionBand
        frame={f}
        cues={cues}
        code={["curl", "desk", "gull", "gull?", "Finished"]}
      />
    </MachineRoom>
  );
}

export default {
  component: TlsHandshake,
  durationInFrames: 3120,
  poster: 1332,
} satisfies Film;
