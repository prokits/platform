import { Lettering, Place, type Placement, room, Solid } from "./stage";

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
