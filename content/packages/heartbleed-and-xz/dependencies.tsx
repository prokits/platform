import { Block, Words } from "@/components/linux/history/scene";

// F-A50, F-A51
export function Dependencies() {
  return (
    <figure className="not-prose mx-auto max-w-[530px]">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-stage">
        <p className="border-b-2 border-line bg-surface px-5 py-3 text-sm font-bold">What was loaded into the SSH server in March 2024</p>
        <svg viewBox="0 0 420 214" className="block w-full" role="img" aria-label="On affected distributions sshd depended on libsystemd, which in turn depended on liblzma.">
          {[
            ["sshd", "lets people log in"],
            ["libsystemd", "talks to systemd"],
            ["liblzma", "compresses data"],
          ].map(([name, job], i) => (
            <Block
              key={name}
              x={24 + i * 22}
              y={20 + i * 57}
              w={328}
              h={48}
              depth={7}
              r={11}
              face={i === 0 ? "var(--accent)" : "var(--raised)"}
              edge={i === 0 ? "var(--accent-edge)" : "var(--line-strong)"}
            >
              <Words lines={[name]} x={40 + i * 22} y={44 + i * 57} size={18} mono anchor="start" fill={i === 0 ? "var(--on-accent)" : "var(--ink)"} />
              <Words lines={[job]} x={336 + i * 22} y={44 + i * 57} size={16} anchor="end" fill={i === 0 ? "var(--on-accent)" : "var(--ink-2)"} />
            </Block>
          ))}
        </svg>
      </div>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">
        Each program or library needs the one below it. Today, the SSH server of Debian does not need libsystemd any more, so liblzma is not loaded either.
      </figcaption>
    </figure>
  );
}
