import { Block, Process } from "../history/scene";
import { pipe, screen } from "./descriptors";

const shorten = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1) + "…");
const labels = ["Input", "Output", "Error"];

function Destination({ target, before }: { target: string; before?: string }) {
  const showBefore = target === "out.txt" && before;
  if (target === screen || target.startsWith("/dev/tty"))
    return (
      <Block x={217} y={-24} w={110} h={45} face="var(--panel)" edge="var(--wall-edge)" r={8} depth={5}>
        <text x={228} y={-6} fill="var(--panel-cyan)" className="font-mono">
          {target}
        </text>
        <text x={228} y={12} fill="var(--panel-ink)" className="font-mono">
          $ ▌
        </text>
      </Block>
    );
  if (target === pipe || target.startsWith("pipe:["))
    return (
      <g>
        <rect x={215} y={-15} width={110} height={30} rx={6} fill="var(--cyan)" />
        <rect x={215} y={-11} width={110} height={22} fill="var(--panel)" />
        {[215, 318].map((x) => (
          <rect key={x} x={x} y={-18} width={9} height={36} rx={4} fill="var(--panel-cyan)" />
        ))}
        <text x={270} y={5} fill="var(--panel-ink)" textAnchor="middle" className="font-mono">
          {target === pipe ? "wc -l" : "Pipe"}
        </text>
      </g>
    );
  return (
    <g>
      <path d="M226 -21H309L326 -4V15Q326 21 320 21H225Q218 21 218 14V-14Q218 -21 226 -21" fill="var(--scene-shadow)" transform="translate(0 7)" />
      <path d="M226 -21H309L326 -4V15Q326 21 320 21H225Q218 21 218 14V-14Q218 -21 226 -21" fill="var(--raised)" />
      <path d="M309 -21V-9Q309 -4 314 -4H326Z" fill="var(--mat-edge)" />
      <rect x={225} y={showBefore ? -18 : -8} width={85} height={20} rx={4} fill="var(--pad)" />
      <text x={267} y={showBefore ? -3 : 7} textAnchor="middle" className="font-mono" fill="var(--ink)">
        {shorten(target, 10)}
      </text>
      {showBefore && (
        <text x={272} y={16} textAnchor="middle" fill="var(--ink-2)">
          {before}
        </text>
      )}
    </g>
  );
}

export function FdScene({ name, fds, extra = [], before }: { name: string; fds: (string | undefined)[]; extra?: string[]; before?: string }) {
  const targets = Array.from(new Set([...fds, ...extra].filter((s): s is string => !!s)));
  const height = Math.max(212, targets.length * 62 + 24);
  const centre = height / 2 - 4;
  const y = (target: string) => centre + (targets.indexOf(target) - (targets.length - 1) / 2) * 62;
  return (
    <>
      <svg viewBox={`0 0 340 ${height}`} aria-hidden className="mx-auto w-full max-w-[465px] text-[13px] font-bold">
        <Process name={[name]} x={13} y={centre - 81} w={112} h={156} tone="studied">
          <text x={27} y={centre - 54} fill="var(--on-accent)" className="font-mono text-[15px]">
            {shorten(name, 10)}
          </text>
        </Process>
        {labels.map((label, i) => {
          const start = centre - 26 + i * 39;
          const target = fds[i];
          const same = fds.filter((t) => t === target);
          const offset = (fds.slice(0, i).filter((t) => t === target).length - (same.length - 1) / 2) * 11;
          const end = target ? y(target) + offset : start;
          const cord = `M137 ${start} C165 ${start + 14} 185 ${end + 10} 219 ${end}`;
          return (
            <g key={label}>
              {target && (
                <g fill="none" strokeLinecap="round">
                  <path d={cord} stroke="var(--stage)" strokeWidth={10} />
                  <path d={cord} stroke="var(--cyan)" strokeWidth={5} />
                </g>
              )}
              <text x={27} y={start + 5} fill="var(--on-accent)">
                {label}
              </text>
              <Block x={100} y={start - 14} w={39} h={27} face="var(--panel)" edge="var(--panel-line)" r={7} depth={4} shadow={false}>
                <text x={111} y={start + 5} className="font-mono text-[15px]" fill="var(--panel-ink)">
                  {i}
                </text>
                <circle cx={132} cy={start} r={4} fill={target ? "var(--panel-cyan)" : "var(--panel-line)"} />
              </Block>
            </g>
          );
        })}
        {targets.map((target) => (
          <g key={target} className="motion-safe:transition-transform motion-safe:duration-200" style={{ transform: `translateY(${y(target)}px)` }}>
            <Destination target={target} before={before} />
          </g>
        ))}
      </svg>
      <span className="sr-only">{labels.map((label, i) => `${label}, descriptor ${i}, ${fds[i] || "closed"}.`).join(" ")}</span>
    </>
  );
}
