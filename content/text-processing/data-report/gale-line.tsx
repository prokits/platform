import { CodeText } from "@/components/codelab/inline";

type Span = readonly [from: number, to: number];
type Example = { title: string; winds: Span[]; gales: { span: Span; name: string }[]; pause: { span: Span; name: string } };

/** An hour and a quarter of readings, in minutes from the left edge. */
const LENGTH = 75;
const EXAMPLES: Example[] = [
  {
    title: "The wind is weaker for 15 minutes",
    winds: [
      [5, 25],
      [40, 60],
    ],
    pause: { span: [25, 40], name: "15 min" },
    gales: [{ span: [5, 60], name: "One gale of 55 minutes" }],
  },
  {
    title: "The wind is weaker for 32 minutes",
    winds: [
      [5, 25],
      [57, 72],
    ],
    pause: { span: [25, 57], name: "32 min" },
    gales: [
      { span: [5, 25], name: "First gale" },
      { span: [57, 72], name: "Second gale" },
    ],
  },
];

const place = ([from, to]: Span) => ({ left: `${(from / LENGTH) * 100}%`, width: `${((to - from) / LENGTH) * 100}%` });

/** Which gale readings belong together: a pause of less than 30 minutes does not end a gale. */
export function GaleLine() {
  return (
    <figure className="my-6">
      <div className="grid gap-7 rounded-lg border-2 border-line bg-surface px-4 py-5 sm:px-6">
        {EXAMPLES.map(({ title, winds, gales, pause }) => (
          <div key={title}>
            <p className="mb-2.5 text-[0.9375rem] font-bold leading-snug">{title}</p>
            <div className="relative h-8 rounded-sm bg-sunken">
              {winds.map((span) => (
                <span key={span[0]} className="absolute inset-y-0 rounded-sm bg-accent" style={place(span)} />
              ))}
              <span className="tabular absolute inset-y-0 grid place-items-center text-[0.8125rem] font-semibold text-ink-2" style={place(pause.span)}>
                {pause.name}
              </span>
            </div>
            <div className="relative h-11">
              {gales.map(({ span, name }) => (
                <span key={name} className="absolute top-1.5" style={place(span)}>
                  <span className="block h-2 rounded-b-xs border-2 border-t-0 border-orange" />
                  <span className="mt-1 block whitespace-nowrap text-center text-[0.8125rem] font-bold text-orange">{name}</span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <figcaption className="mt-2 text-sm text-ink-2">
        <CodeText text="The blue parts are readings with the status `gale`. Everything between them has the status `ok`." />
      </figcaption>
    </figure>
  );
}
