import { Process, Slab, Words } from "@/components/linux/history/scene";

/** F-A41. The lines show parentage; the slab shows membership. */
export function Forks() {
  return (
    <figure className="not-prose">
      <svg viewBox="0 0 500 302" className="mx-auto w-full max-w-[33rem] rounded-xl bg-stage" role="img" aria-label="After two forks, A is the parent of B and B of C. When A and B exit, PID 1 adopts C. C stays in the service's control group.">
        {["After two forks", "After A and B exit"].map((label, i) => (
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
        Each line joins a parent to its child. The block beneath A, B and C is the control group. Only C is left in it.
      </figcaption>
    </figure>
  );
}
