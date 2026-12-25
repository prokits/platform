/**
 * People seen from above, in the same chunky style as the rover: a flat top face, a strip of the near side below it, and
 * a short hard shadow down the screen. Drawn in centimetres; `scale` is the pixels in one of them.
 */

/** Skin, hair and clothes are mixed from the scene's own tokens, so that they follow the theme. */
const SKIN = [
  "color-mix(in oklab, var(--crate) 62%, var(--crate-tape))",
  "color-mix(in oklab, color-mix(in oklab, var(--crate-edge) 66%, var(--orange)) 82%, black)",
  "color-mix(in oklab, var(--crate) 86%, var(--orange))",
  "color-mix(in oklab, color-mix(in oklab, var(--crate-edge) 58%, var(--orange)) 58%, black)",
] as const;
const HAIR = ["var(--visor)", "color-mix(in oklab, var(--orange) 45%, var(--visor))", "color-mix(in oklab, var(--crate-edge) 72%, var(--visor))", "var(--ink-4)"] as const;
const CLOTHES = { orange: "var(--orange)", green: "var(--green)", violet: "var(--violet)", pink: "var(--pink)", cyan: "var(--cyan)", yellow: "var(--yellow)" } as const;

export type Look = { skin: 0 | 1 | 2 | 3; hair: 0 | 1 | 2 | 3; wears: keyof typeof CLOTHES; /** Long hair, down the back. */ long?: boolean };

export type PersonProps = {
  /** Where the person stands, px. */
  x: number;
  y: number;
  /** Pixels in a centimetre. */
  scale: number;
  /** Which way they face, rad, counter-clockwise from the right of the screen. */
  heading: number;
  look: Look;
  /** How far the feet are apart front to back, −1 to 1: a step being taken. */
  stride?: number;
  /** One arm held out, as a greeting. */
  wave?: boolean;
  /** Turns the raised hand a little, rad. */
  swing?: number;
};

const dark = (colour: string) => `color-mix(in oklab, ${colour} 74%, black)`;

export function Person({ x, y, scale, heading, look, stride = 0, wave = false, swing = 0 }: PersonProps) {
  const cloth = CLOTHES[look.wears];
  const skin = SKIN[look.skin];
  const hair = HAIR[look.hair];
  const turn = `rotate(${(-heading * 180) / Math.PI})`;
  const hand = { x: 17 + 16 * Math.cos(0.9 + swing), y: 20 + 14 * Math.sin(0.9 + swing) };

  const body = (top: boolean) => (
    <g transform={turn} strokeLinecap="round" strokeLinejoin="round">
      <path d={`M0 -17L12 -19`} stroke={top ? cloth : dark(cloth)} strokeWidth={10} fill="none" />
      <path d={wave ? `M0 17L17 20L${hand.x} ${hand.y}` : "M0 17L12 19"} stroke={top ? cloth : dark(cloth)} strokeWidth={10} fill="none" />
      <circle cx={16} cy={-19} r={5} fill={top ? skin : dark(skin)} />
      <circle cx={wave ? hand.x + 3 : 16} cy={wave ? hand.y + 3 : 19} r={5.4} fill={top ? skin : dark(skin)} />
      <rect x={-12} y={-23} width={23} height={46} rx={11.5} fill={top ? cloth : dark(cloth)} />
    </g>
  );

  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} aria-hidden>
      {/* the shadow, all one shape */}
      <g transform="translate(0 8)" opacity={0.9}>
        <rect transform={turn} x={-13} y={-24} width={26} height={48} rx={12} fill="var(--scene-shadow)" />
      </g>
      {/* shoes */}
      <g transform={`translate(0 5) ${turn}`}>
        <rect x={-9 + 13 * stride} y={-16} width={25} height={11} rx={5.5} fill="var(--visor)" />
        <rect x={-9 - 13 * stride} y={5} width={25} height={11} rx={5.5} fill="var(--visor)" />
      </g>
      <g transform="translate(0 3.5)">{body(false)}</g>
      {body(true)}
      {/* the head, a little up the screen: it is the tallest part */}
      <g transform="translate(0 -4)">
        <g transform="translate(0 3)">
          <g transform={turn}>
            {look.long && <rect x={-18} y={-10} width={20} height={20} rx={8} fill={dark(hair)} />}
            <circle r={12.5} fill={dark(skin)} />
          </g>
        </g>
        <g transform={turn}>
          {look.long && <rect x={-18} y={-10} width={20} height={20} rx={8} fill={hair} />}
          <circle cx={1} cy={-12} r={2.8} fill={skin} />
          <circle cx={1} cy={12} r={2.8} fill={skin} />
          <circle r={12.5} fill={skin} />
          {/* hair over the back of the head, with a parting */}
          <path d="M3.2 -12.7A13.1 13.1 0 1 0 3.2 12.7C-1 7 -1 -7 3.2 -12.7Z" fill={hair} />
          <circle cx={5.2} cy={-4.6} r={1.7} fill="var(--visor)" />
          <circle cx={5.2} cy={4.6} r={1.7} fill="var(--visor)" />
          <path d="M8.2 -3.6Q11.4 0 8.2 3.6" fill="none" stroke="var(--visor)" strokeWidth={1.5} strokeLinecap="round" />
        </g>
      </g>
    </g>
  );
}
