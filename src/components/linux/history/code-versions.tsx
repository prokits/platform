"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { factSources } from "@content/linux-facts";
import { cn } from "@/lib/cn";
import { Segmented } from "@/components/ui/segmented";

type Version = { path: string; about: string; source: string; code: string; note: string };

/** One function of the Unix kernel in three files, as they stand there. F-L51 */
const VERSIONS: Record<string, Version> = {
  "1973": {
    path: "dmr/malloc.c",
    about: "Unix, Fourth Edition",
    source: "https://www.tuhs.org/cgi-bin/utree.pl?file=V4/usr/sys/dmr/malloc.c",
    note: "The function has twenty lines and no comment. In this early form of the language C, people wrote =+ and =- for what is += and -= today.",
    code: `malloc(mp, size)
struct map *mp;
{
	register int a;
	register struct map *bp;

	for (bp = mp; bp->m_size; bp++) {
		if (bp->m_size >= size) {
			a = bp->m_addr;
			bp->m_addr =+ size;
			if ((bp->m_size =- size) == 0)
				do {
					bp++;
					(bp-1)->m_addr = bp->m_addr;
				} while ((bp-1)->m_size = bp->m_size);
			return(a);
		}
	}
	return(0);
}`,
  },
  "1979": {
    path: "sys/malloc.c",
    about: "Unix, Seventh Edition",
    source: "https://www.tuhs.org/cgi-bin/utree.pl?file=V7/usr/sys/sys/malloc.c",
    note: "Six years later, somebody has added a comment that explains the function. Nearly all the other lines are the same as in 1973.",
    code: `/*
 * Allocate 'size' units from the given
 * map. Return the base of the allocated
 * space.
 * In a map, the addresses are increasing and the
 * list is terminated by a 0 size.
 * The core map unit is 64 bytes; the swap map unit
 * is 512 bytes.
 * Algorithm is first-fit.
 */
malloc(mp, size)
struct map *mp;
{
	register unsigned int a;
	register struct map *bp;

	for (bp=mp; bp->m_size; bp++) {
		if (bp->m_size >= size) {
			a = bp->m_addr;
			bp->m_addr += size;
			if ((bp->m_size -= size) == 0) {
				do {
					bp++;
					(bp-1)->m_addr = bp->m_addr;
				} while ((bp-1)->m_size = bp->m_size);
			}
			return(a);
		}
	}
	return(0);
}`,
  },
  "2003": {
    path: "arch/ia64/sn/io/ate_utils.c",
    about: "Linux 2.4.21",
    source: "https://cdn.kernel.org/pub/linux/kernel/v2.4/linux-2.4.21.tar.xz",
    note: "The comment and the main part are the same as in 1979, even the short names a and bp. New lines were added around them: some checks, and a lock, so that two processors cannot change the list at the same time.",
    code: `/*
 * Allocate 'size' units from the given map.
 * Return the base of the allocated space.
 * In a map, the addresses are increasing and the
 * list is terminated by a 0 size.
 * Algorithm is first-fit.
 */

ulong_t
atealloc(
	struct map *mp,
	size_t size)
{
	register unsigned int a;
	register struct map *bp;
	register unsigned long s;

	ASSERT(size >= 0);

	if (size == 0)
		return((ulong_t) NULL);

	s = mutex_spinlock(maplock(mp));

	for (bp = mapstart(mp); bp->m_size; bp++) {
		if (bp->m_size >= size) {
			a = bp->m_addr;
			bp->m_addr += size;
			if ((bp->m_size -= size) == 0) {
				do {
					bp++;
					(bp-1)->m_addr = bp->m_addr;
				} while ((((bp-1)->m_size) = (bp->m_size)));
				mapsize(mp)++;
			}

			ASSERT(bp->m_size < 0x80000000);
			mutex_spinunlock(maplock(mp), s);
			return(a);
		}
	}

	/*
	 * We did not get what we need .. we cannot sleep .. 
	 */
	mutex_spinunlock(maplock(mp), s);
	return(0);
}`,
  },
};
const YEARS = Object.keys(VERSIONS);

/** The text without what a change of style changes: spaces, brackets, and the old spelling of += and -=. */
const plain = (text: string) => text.replace(/=([+-])(?= )/g, "$1=").replace(/[\s(){}*]/g, "");

/** For each line, whether its words also stand in the version before. A line of signs only goes with its neighbour. */
function carried(code: string, before?: string): boolean[] {
  const lines = code.split("\n");
  if (!before) return lines.map(() => false);
  const old = plain(before);
  const own = lines.map((line) => (/\w/.test(line) ? old.includes(plain(line)) : undefined));
  return own.map((same, i) => {
    if (same !== undefined) return same;
    if (lines[i].trim() === "") return false;
    const next = own.slice(i + 1).find((one) => one !== undefined);
    const last = own.slice(0, i).findLast((one) => one !== undefined);
    return (lines[i].includes("/*") ? next : last) ?? false;
  });
}

/** The code SCO put on a screen in Las Vegas, and where it came from. */
export function CodeVersions() {
  const [year, setYear] = useState("2003");
  const version = VERSIONS[year];
  const before = YEARS[YEARS.indexOf(year) - 1];
  const same = carried(version.code, before && VERSIONS[before].code);
  const known = factSources[version.source];
  return (
    <figure className="not-prose">
      <div className="overflow-hidden rounded-xl border-2 border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-line px-4 py-3 sm:px-7">
          <Segmented aria-label="Version of the function" options={YEARS.map((value) => ({ value, label: value }))} value={year} onChange={setYear} />
          <p className={cn("flex items-center gap-2 text-sm text-ink-2", !before && "invisible")}>
            <span className="h-4 w-1.5 rounded-full bg-orange" aria-hidden />
            This line is also in the version of {before ?? YEARS[0]}
          </p>
        </div>
        <p className="flex flex-wrap items-center gap-x-2.5 border-b-2 border-line bg-sunken px-4 py-2.5 text-sm sm:px-7">
          <FileText className="size-4 text-ink-3" strokeWidth={2.25} aria-hidden />
          <span className="min-w-0 break-words font-mono font-semibold">{version.path}</span>
          <span className="ml-auto text-ink-3">{version.about}</span>
        </p>
        <pre className="py-4 font-mono text-[0.75rem] leading-[1.7] [--edge:0.75rem] [--tab:2ch] sm:text-[0.875rem] sm:[--edge:1.5rem] sm:[--tab:4ch]">
          <code>
            {version.code.split("\n").map((line, i) => {
              const words = line.replace(/^\t+/, "");
              const depth = line.length - words.length;
              return (
                // A line too long for a phone goes on two columns further in, and breaks at a space only.
                <span key={`${year}-${i}`} style={{ paddingLeft: `calc(var(--edge) + ${depth} * var(--tab) + 2ch)` }} className={cn("block min-h-[1.7em] whitespace-pre-wrap border-l-[6px] pr-3 indent-[-2ch] sm:pr-7", same[i] ? "border-orange bg-orange-soft" : "border-transparent")}>
                  {words.split(/(?<= )/).map((word, n) => (
                    <span key={n} className="whitespace-pre max-sm:[&:not(:last-child)]:whitespace-pre-wrap">
                      {word}
                    </span>
                  ))}
                </span>
              );
            })}
          </code>
        </pre>
        <p className="border-t-2 border-line px-4 py-4 text-[0.9375rem] leading-relaxed text-ink-2 sm:min-h-[5.5rem] sm:px-7" aria-live="polite">
          {version.note}
        </p>
      </div>
      <figcaption className="mt-2.5 px-1 text-sm leading-snug text-ink-3">
        This is the function that SCO showed, in three versions. If only spaces or brackets are different, the line counts as the same. Source:{" "}
        <a href={version.source} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-ink-2">
          {known.title}
        </a>
        , {known.by}.
      </figcaption>
    </figure>
  );
}
