import { Lettering, Place, type Placement, room, Solid } from "./stage";
import { FileCard } from "./storage";

// A cutaway, centred on the track. The collars slide out from the middle.
export function SealedConnection({
  width,
  seal = 1,
  ...place
}: Placement & { width: number; seal?: number }) {
  if (seal <= 0) return null;
  const half = 30 + (width / 2 - 30) * seal;
  return (
    <Place {...place}>
      <Solid
        face={room.panelCyan}
        edge={room.cyan}
        shape={<rect x={-half} y={-100} width={2 * half} height={200} />}
      />
      <rect x={-half} y={-83} width={2 * half} height={166} fill={room.wall} />
      <rect x={-half} y={-10} width={2 * half} height={20} fill={room.cyan} />
      {[-half, half].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <Solid
            face={room.cyan}
            edge={room.wallEdge}
            shape={<rect x={-30} y={-111} width={60} height={222} rx={19} />}
          />
          <rect
            x={-12}
            y={-84}
            width={24}
            height={168}
            rx={12}
            fill={room.panelCyan}
          />
        </g>
      ))}
    </Place>
  );
}

type Mark = { pattern?: number[] };

export function KeyShare({
  name,
  pattern,
  ...place
}: Placement & Mark & { name: string }) {
  return (
    <Place {...place}>
      <Solid
        face={room.panelCyan}
        edge={room.cyan}
        depth={7}
        shadow={5}
        shape={<rect x={-112} y={-47} width={224} height={94} rx={20} />}
      />
      <g transform="translate(-62 0) scale(.84 1)" fill={room.panel}>
        <Imprint pattern={pattern} />
      </g>
      <Lettering x={40} y={-2} size={47}>
        {name}
      </Lettering>
    </Place>
  );
}

function Imprint({ pattern = [52, 26, 44, 62] }: Mark) {
  return (
    <>
      {pattern.map((height, i) => (
        <rect
          key={i}
          x={(i - (pattern.length - 1) / 2) * 21 - 7}
          y={-height / 2}
          width={14}
          height={height}
          rx={7}
        />
      ))}
    </>
  );
}

export function KeyPlate({
  privateKey = false,
  label = privateKey ? "Private key" : "Public key",
  pattern,
  ...place
}: Placement & Mark & { privateKey?: boolean; label?: string }) {
  return (
    <Place {...place}>
      <Solid
        face={privateKey ? room.wall : room.panelCyan}
        edge={privateKey ? room.wallEdge : room.cyan}
        shape={<rect x={-231} y={-54} width={462} height={108} rx={23} />}
        depth={8}
        shadow={6}
      />
      <g
        transform="translate(-157 0)"
        fill={privateKey ? room.panelCyan : room.panel}
      >
        <Imprint pattern={pattern} />
      </g>
      <Lettering
        x={54}
        y={-2}
        style="title"
        size={54}
        colour={privateKey ? room.bg : room.ink}
      >
        {label}
      </Lettering>
    </Place>
  );
}

// The cuts are a visual rhyme, not a representation of the signature bytes.
export function Signature({
  label,
  pattern,
  notches = [],
  stamped = true,
  ...place
}: Placement &
  Mark & { label: string; notches?: number[]; stamped?: boolean }) {
  const cuts = notches.map((x) => `H${x - 30}v32h60v-32`).join("");
  return (
    <Place {...place}>
      <Solid
        face={room.bg}
        edge={room.matEdge}
        depth={8}
        shadow={6}
        shape={
          <path
            d={`M-202 -82${cuts}H202q26 0 26 26V56q0 26 -26 26H-202q-26 0 -26 -26V-56q0 -26 26 -26Z`}
          />
        }
      />
      {!stamped ? (
        <Lettering x={0} y={13} size={60}>
          {label}
        </Lettering>
      ) : (
        <>
          <g transform={`translate(-155 ${notches.length ? 13 : 0})`}>
            <g fill={room.orange}>
              {[0, 30, 60].map((angle) => (
                <rect
                  key={angle}
                  x={-47}
                  y={-47}
                  width={94}
                  height={94}
                  rx={20}
                  transform={`rotate(${angle})`}
                />
              ))}
            </g>
            <g fill={room.bg} transform="scale(.86)">
              <Imprint pattern={pattern} />
            </g>
          </g>
          <g transform={`translate(62 ${notches.length ? 13 : 0})`}>
            <Lettering
              x={0}
              y={-30}
              size={49}
              style="title"
              colour={room.orange}
            >
              Signature
            </Lettering>
            <Lettering x={0} y={28} size={53}>
              {label}
            </Lettering>
          </g>
        </>
      )}
    </Place>
  );
}

export function CertificateCard({
  name,
  issuer,
  expires,
  keyType,
  subjectPattern,
  issuerPattern,
  field,
  ...place
}: Placement & {
  name: string;
  issuer: string;
  expires: string;
  keyType: string;
  subjectPattern: number[];
  issuerPattern: number[];
  field?: "name" | "key" | "date" | "issuer";
}) {
  return (
    <FileCard {...place} width={890} height={636} fold={65}>
      <Lettering x={445} y={56} style="title" size={62}>
        Certificate
      </Lettering>
      {(
        [
          ["name", 101, 90],
          ["key", 206, 148],
          ["date", 369, 90],
          ["issuer", 462, 160],
        ] as const
      ).map(
        ([id, y, height]) =>
          field === id && (
            <rect
              key={id}
              x={18}
              y={y}
              width={854}
              height={height}
              rx={24}
              fill={room.yellow}
            />
          ),
      )}
      <Lettering x={445} y={144} size={62}>
        {name}
      </Lettering>
      <KeyPlate x={265} y={272} pattern={subjectPattern} />
      <Lettering x={683} y={272} size={50}>
        {keyType}
      </Lettering>
      <Lettering x={165} y={413} style="title" size={52}>
        Valid until
      </Lettering>
      <Lettering x={580} y={413} size={57}>
        {expires}
      </Lettering>
      <Lettering x={214} y={505} style="title" size={49}>
        Issuer
      </Lettering>
      <Lettering x={214} y={571} size={54}>
        {issuer}
      </Lettering>
      <g transform="translate(640 539) scale(.88)">
        <Signature x={0} y={0} label="CA" pattern={issuerPattern} />
      </g>
    </FileCard>
  );
}

export function TranscriptTag({
  messages,
  tabs,
  ...place
}: Placement & { messages: string[]; tabs: number[] }) {
  const height = messages.length * 65 + 18;
  return (
    <Place {...place}>
      <Solid
        face={room.yellow}
        edge={room.crateEdge}
        depth={6}
        shadow={4}
        shape={
          <>
            <rect x={-373} y={-height} width={746} height={height} rx={26} />
            {tabs.map((x) => (
              <rect key={x} x={x - 28} y={-13} width={56} height={45} rx={5} />
            ))}
          </>
        }
      />
      {messages.map((name, i) => (
        <Lettering key={name} x={0} y={40 - height + i * 65} size={54}>
          {name}
        </Lettering>
      ))}
    </Place>
  );
}
