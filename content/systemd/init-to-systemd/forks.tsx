import { Process, Slab, Words } from "@/components/linux/history/scene";

/** F-A41. The lines show parentage; the slab shows membership. */
export function Forks() {
  return (
    <figure className="not-prose">
      <svg viewBox="0 0 500 302" className="mx-auto w-full max-w-[33rem] rounded-xl bg-stage" role="img" aria-label="After the double fork, A is the parent of B, and B is the parent of C. When A and B have ended, process 1 is the parent of C. C is still in the control group of the service.">
        {["After the double fork", "After A and B have ended"].map((label, i) => (
          <g key={label} transform={`translate(0 ${i * 144})`}>
            <Words lines={[label]} x={18} y={25} size={19} anchor="start" fill="var(--ink)" />
            <Slab x={142} y={45} w={340} h={82} />
            <path d="M90 83H150" stroke="var(--ink-2)" strokeWidth={4} />
            <path d="M142 83H426" stroke="var(--on-accent)" strokeWidth={4} />
            <Process x={18} y={59} w={90} h={43} name={["PID 1"]} tone="other" />
            {i === 0 && <>
              <Process x={160} y={59} w={80} h={43} name={["A"]} tone="other" />
              <Process x={272} y={59} w={80} h={43} name={["B"]} tone="other" />
            </>}
            <Process x={384} y={59} w={80} h={43} name={["C"]} tone="studied" />
          </g>
        ))}
      </svg>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">
        Each line connects a parent with its child. The large block is the control group of the service. A, B and C are in it, and C stays in it after A and B have ended.
      </figcaption>
    </figure>
  );
}
