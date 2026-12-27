import { factSources, facts, factsCheckedOn } from "@content/linux-facts";

/**
 * Where an article's claims come from: one entry for each source, in the order the article first leans on it, with the
 * course's numbers of the facts it supports. The facts are docs/curriculum/linux/facts.md, by way of content/linux-facts.ts.
 */
export function Sources({ ids }: { ids: string[] }) {
  const cited = new Map<string, string[]>();
  for (const id of ids) {
    const fact = facts[id];
    if (!fact) throw new Error(`<Sources> names ${id}, which is not in docs/curriculum/linux/facts.md`);
    for (const url of fact.sources) cited.set(url, [...(cited.get(url) ?? []), id]);
  }
  const all = [...cited].map(([url, used]) => ({ url, used, ...factSources[url] }));
  const groups = [
    { title: "First-hand and official", list: all.filter((one) => one.by !== "Wikipedia") },
    { title: "Wikipedia, for what we did not read first-hand", list: all.filter((one) => one.by === "Wikipedia") },
  ].filter((group) => group.list.length > 0);

  return (
    <section aria-labelledby="sources" className="not-prose">
      <h2 id="sources" className="display-sm text-[1.875rem]">
        Sources
      </h2>
      <p className="mt-3 max-w-[62ch] text-[1.0625rem] leading-relaxed text-ink-2">
        Every date, number and quotation above was checked against one of these in {factsCheckedOn.replace(/^[\dand ]+/, "")}. The numbers beside each are the facts it supports, as the course&apos;s own list has them.
      </p>
      {groups.map((group) => (
        <div key={group.title} className="mt-7">
          <h3 className="text-base font-bold">{group.title}</h3>
          <ul className="mt-2 border-t-2 border-line text-[0.9375rem] leading-snug">
            {group.list.map(({ url, used, title, by }) => (
              <li key={url} className="grid gap-x-8 gap-y-1 border-b border-line py-2.5 sm:grid-cols-[minmax(0,1fr)_13rem]">
                <p className="min-w-0 [overflow-wrap:anywhere]">
                  {url.startsWith("http") ? (
                    <a href={url} target="_blank" rel="noreferrer" className="font-semibold underline decoration-ink-4 decoration-[1.5px] underline-offset-[0.18em] transition-colors duration-150 hover:decoration-ink">
                      {title}
                    </a>
                  ) : (
                    <span className="font-semibold">{title}</span>
                  )}
                  {by !== "Wikipedia" && <span className="text-ink-3">, {by}</span>}
                </p>
                <p className="tabular text-sm text-ink-3">{used.map((id) => id.slice(2)).join(", ")}</p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
