#!/usr/bin/env node
/**
 * Writes content/linux-facts.ts from docs/curriculum/linux/facts.md, so that the articles' source lists, the history
 * timeline and the document share one set of facts.
 *
 *   node scripts/build-facts.mjs           write the file
 *   node scripts/build-facts.mjs --check   only say whether it is up to date (exit status 1 when it is not)
 *
 * It reads each entry's id, date, confidence, claim and sources ("as F-L01" is followed to the entry it names). A web
 * address says little to a reader, so every source has a title here: Wikipedia's are taken from the address, the rest
 * are in TITLES below. An entry the script cannot read, and a source with no title, stop it.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FROM = join(ROOT, "docs/curriculum/linux/facts.md");
const TO = join(ROOT, "content/linux-facts.ts");

/** What each source is, and who wrote or published it. */
const TITLES = {
  // Unix
  "https://www.nokia.com/bell-labs/about/dennis-m-ritchie/hist.html": ["The Evolution of the Unix Time-sharing System", "Dennis M. Ritchie, 1979"],
  "https://www.nokia.com/bell-labs/about/dennis-m-ritchie/1stEdman.html": ["A note on the first edition Unix manual", "Dennis M. Ritchie"],
  "https://www.nokia.com/bell-labs/about/dennis-m-ritchie/mdmpipe.html": ["The 1964 memo that asked for pipes, with a scan", "Doug McIlroy, kept by Dennis M. Ritchie"],
  "https://www.nokia.com/bell-labs/about/dennis-m-ritchie/chist.html": ["The Development of the C Language", "Dennis M. Ritchie, 1993"],
  "https://www.nokia.com/bell-labs/about/dennis-m-ritchie/cacm.html": ["The UNIX Time-Sharing System", "Dennis M. Ritchie and Ken Thompson, CACM, July 1974"],
  "https://doc.cat-v.org/unix/pipes/": ["The 1964 memo on pipes, retyped", "Doug McIlroy, copy at cat-v.org"],
  "https://www.cs.dartmouth.edu/~doug/reader.pdf": ["A Research UNIX Reader", "M. D. McIlroy, 1987"],
  "https://lists.busybox.net/pipermail/busybox/2010-December/074114.html": ["Understanding the bin, sbin, usr/bin, usr/sbin split", "Rob Landley, BusyBox mailing list, 2010"],
  "https://notes.zachmanson.com/rob-pikes-lesson-in-shortcuts/": ["A lesson in shortcuts", "Rob Pike, 2012, a copy"],
  "https://patents.google.com/patent/US4135240A/en": ["US patent 4,135,240, Protection of data file contents", "Dennis M. Ritchie, filed 9 July 1973"],
  "https://9p.io/7thEdMan/vol2/password": ["Password Security: A Case History", "Robert Morris and Ken Thompson, 1978, in the Seventh Edition manual"],
  "https://rist.tech.cornell.edu/6431papers/MorrisThompson1979.pdf": ["Password Security: A Case History", "Robert Morris and Ken Thompson, CACM, November 1979"],
  "https://www.tuhs.org/cgi-bin/utree.pl?file=V1/man/man2/write.2": ["write, in the First Edition Unix manual", "3 November 1971, The Unix Heritage Society"],
  "https://web.archive.org/web/2012/http://web.cecs.pdx.edu/~kirkenda/joy84.html": ["Interview with Bill Joy", "Unix Review, August 1984, a copy"],
  "https://stackoverflow.blog/2017/05/23/stack-overflow-helping-one-million-developers-exit-vim/": ["Helping One Million Developers Exit Vim", "Stack Overflow, 23 May 2017"],
  // GNU
  "https://www.gnu.org/gnu/initial-announcement.en.html": ["The first announcement of GNU", "Richard Stallman, 27 September 1983"],
  "https://www.gnu.org/gnu/linux-and-gnu.en.html": ["Linux and the GNU System", "Richard Stallman, GNU project"],
  // Linux
  "https://groups.google.com/g/comp.os.minix/c/dlNtH7RRrGA/m/SwRavCzVE7gJ": ["What would you like to see most in minix?", "Linus Torvalds, comp.os.minix, August 1991, in Google's archive"],
  "https://www.cs.cmu.edu/~awb/linux.history.html": ["LINUX's History", "Linus Torvalds, 31 July 1992: his early posts, with his comments"],
  "https://mirrors.edge.kernel.org/pub/linux/kernel/Historic/linux-0.01.tar.gz": ["The source of Linux 0.01", "September 1991, kernel.org"],
  "https://mirrors.edge.kernel.org/pub/linux/kernel/Historic/old-versions/RELNOTES-0.01": ["Notes for linux release 0.01", "Linus Torvalds, September 1991, kernel.org"],
  "https://mirrors.edge.kernel.org/pub/linux/kernel/Historic/old-versions/RELNOTES-0.12": ["Release notes for Linux v0.12", "Linus Torvalds, January 1992, kernel.org"],
  "https://www.oreilly.com/openbook/opensources/book/appa.html": ["The Tanenbaum-Torvalds Debate", "the thread of January 1992, in Open Sources, O'Reilly, 1999, appendix A"],
  "https://www.cs.vu.nl/~ast/brown/": ["Some Notes on the \"Who wrote Linux\" Kerfuffle", "Andrew S. Tanenbaum, 2004"],
  "https://www.cs.vu.nl/~ast/intel/": ["An Open Letter to Intel", "Andrew S. Tanenbaum, 2017"],
  "https://spectrum.ieee.org/nasa-designed-perseverance-helicopter-rover-fly-autonomously-mars": ["How NASA Designed a Helicopter That Could Fly Autonomously on Mars", "Evan Ackerman, IEEE Spectrum, 17 February 2021"],
  "https://www.kernel.org/doc/html/latest/process/license-rules.html": ["Linux kernel licensing rules", "the kernel's documentation"],
  "https://github.com/torvalds/linux/blob/master/COPYING": ["COPYING", "the Linux kernel source"],
  "https://github.com/torvalds/linux/blob/master/LICENSES/exceptions/Linux-syscall-note": ["LICENSES/exceptions/Linux-syscall-note", "the Linux kernel source"],
  "https://www.kernel.org/doc/html/latest/process/2.Process.html": ["How the development process works", "the kernel's documentation"],
  "https://github.com/torvalds/linux/blob/master/arch/x86/entry/syscalls/syscall_32.tbl": ["arch/x86/entry/syscalls/syscall_32.tbl", "the Linux kernel source"],
  "https://github.com/torvalds/linux/blob/master/arch/x86/entry/syscalls/syscall_64.tbl": ["arch/x86/entry/syscalls/syscall_64.tbl", "the Linux kernel source"],
  "https://www.kernel.org/releases.json": ["Kernel releases", "kernel.org"],
  "https://www.kernel.org/doc/html/latest/admin-guide/LSM/Yama.html": ["Yama", "the kernel's documentation"],
  // Distributions
  "https://www.debian.org/doc/manuals/project-history/intro.en.html": ["A Brief History of Debian: introduction", "the Debian project"],
  "https://www.debian.org/doc/manuals/project-history/detailed.en.html": ["A Brief History of Debian: a detailed history", "the Debian project"],
  "https://www.debian.org/devel/tech-ctte": ["Decisions of the technical committee", "the Debian project"],
  "https://wiki.ubuntu.com/Releases": ["Ubuntu releases", "Ubuntu wiki"],
  "https://www.debian.org/releases/": ["Debian releases", "the Debian project"],
  "https://www.debian.org/releases/trixie/release-notes/issues.en.html": ["Release notes for Debian 13: issues to be aware of", "the Debian project"],
  "https://www.debian.org/releases/stretch/amd64/release-notes.en.txt": ["Release notes for Debian 9", "the Debian project, 2017"],
  "https://endoflife.date/": ["Release and support dates", "endoflife.date"],
  "https://endoflife.date/ubuntu": ["Ubuntu: release and support dates", "endoflife.date"],
  "https://endoflife.date/debian": ["Debian: release and support dates", "endoflife.date"],
  "https://endoflife.date/linux": ["Linux kernel: release and support dates", "endoflife.date"],
  // Administration
  "https://www.sudo.ws/about/history/": ["A Brief History of Sudo", "Todd C. Miller, sudo.ws"],
  "https://github.com/sudo-project/sudo/blob/main/plugins/sudoers/check.c": ["plugins/sudoers/check.c", "the sudo source"],
  "http://0pointer.de/blog/projects/systemd.html": ["Rethinking PID 1", "Lennart Poettering, April 2010"],
  "https://www.in-ulm.de/~mascheck/various/shebang/": ["The #! magic", "Sven Mascheck"],
  "https://www.rfc-editor.org/rfc/rfc882.txt": ["RFC 882: Domain Names, Concepts and Facilities", "P. Mockapetris, November 1983"],
  "https://www.ssh.com/academy/ssh/port": ["How SSH got port number 22", "Tatu Ylönen, ssh.com"],
  "https://www.openssh.com/history.html": ["Project history", "OpenSSH"],
  "https://www.openwall.com/lists/oss-security/2024/03/29/4": ["Backdoor in upstream xz/liblzma leading to ssh server compromise", "Andres Freund, oss-security, 29 March 2024"],
  "https://about.gitlab.com/blog/2017/02/10/postmortem-of-database-outage-of-january-31/": ["Postmortem of database outage of January 31", "GitLab, 10 February 2017"],
  "https://man7.org/linux/man-pages/man1/strace.1.html": ["strace(1)", "Linux manual page"],
  "https://github.com/strace/strace/blob/master/NEWS": ["NEWS", "the strace source"],
  "https://www.rfc-editor.org/rfc/rfc8446.txt": ["RFC 8446: The Transport Layer Security Protocol Version 1.3", "E. Rescorla, August 2018"],
  "https://www.rfc-editor.org/rfc/rfc5246.txt": ["RFC 5246: The Transport Layer Security Protocol Version 1.2", "T. Dierks and E. Rescorla, August 2008"],
  "https://github.com/openssl/openssl/commit/96db9023b881d7cd9f379b0c154650d6c108e9a3": ["Add heartbeat extension bounds check", "Stephen Henson, OpenSSL commit, April 2014"],
  "https://www.brendangregg.com/usemethod.html": ["The USE Method", "Brendan Gregg"],
  // Figures of today
  "https://raw.githubusercontent.com/ros-infrastructure/rep/master/rep-2000.rst": ["REP 2000: ROS 2 releases and target platforms", "Open Robotics"],
  "https://www.top500.org/statistics/details/osfam/1/": ["Operating system family: Linux", "TOP500"],
  "https://w3techs.com/technologies/overview/operating_system": ["Usage statistics of operating systems for websites", "W3Techs"],
  "https://w3techs.com/technologies/details/os-linux": ["Usage statistics of Linux for websites", "W3Techs"],
  "https://gs.statcounter.com/os-market-share/desktop/worldwide": ["Desktop operating system market share worldwide", "StatCounter"],
  "https://gs.statcounter.com/os-market-share/all/worldwide": ["Operating system market share worldwide", "StatCounter"],
};

const problems = [];

/** A source named in print, with no address to open. */
const PRINT = { "Stalking the Wily Hacker": ["Stalking the Wily Hacker", "Clifford Stoll, CACM, May 1988"] };

function titleOf(url, id) {
  const known = TITLES[url];
  if (known) return { title: known[0], by: known[1] };
  const wiki = /^https:\/\/en\.wikipedia\.org\/wiki\/(.+)$/.exec(url);
  if (wiki) return { title: decodeURIComponent(wiki[1]).replaceAll("_", " "), by: "Wikipedia" };
  problems.push(`${id}: no title for ${url}. Add one to TITLES in scripts/build-facts.mjs`);
  return { title: url, by: "" };
}

const text = readFileSync(FROM, "utf8");
const checkedOn = /All sources were read on \*\*([^*]+)\*\*/.exec(text)?.[1];
if (!checkedOn) problems.push("facts.md no longer says on which day its sources were read");

/** @type {Map<string, { date: string; confidence: string; claim: string; cited: string }>} */
const entries = new Map();
for (const line of text.split("\n")) {
  const id = /^- \*\*(F-[A-Z]\d+)\*\*/.exec(line)?.[1];
  if (!id) continue;
  if (entries.has(id)) problems.push(`${id} is there twice`);
  const entry = /^- \*\*F-[A-Z]\d+\*\* \(((?:[^()]|\([^()]*\))*)\)\. (.+)$/.exec(line);
  const cut = entry ? [...entry[2].matchAll(/ Sources?: /g)].pop()?.index : undefined;
  if (!entry || cut === undefined) {
    problems.push(`${id}: expected "- **ID** (date, confidence). Claim. Source: <address>. Used in 2.4."`);
    continue;
  }
  // "(29 January 1992, 12:12:50 GMT, high)": the confidence comes last, and a current fact may have no date.
  const [, date, confidence] = /^(?:(.*?)[,;] )?((?:high|medium-high|medium)\b.*)$/.exec(entry[1]) ?? [];
  if (!confidence) problems.push(`${id}: no confidence in "(${entry[1]})"`);
  entries.set(id, { date: date ?? "", confidence: confidence ?? "", claim: entry[2].slice(0, cut), cited: entry[2].slice(cut).replace(/ Used in .*$/, "") });
}

/** The addresses an entry cites, those of the entries it leans on included, in the order it names them. */
function sourcesOf(id, trail = []) {
  if (trail.includes(id)) return [];
  const entry = entries.get(id);
  if (!entry) {
    problems.push(`${trail.at(-1)} cites ${id}, which is not in facts.md`);
    return [];
  }
  const found = [];
  for (const [, url, other] of entry.cited.matchAll(/<(https?:[^>]+)>|\bas (F-[A-Z]\d+)/g)) found.push(...(url ? [url] : sourcesOf(other, [...trail, id])));
  // An archived copy of something already listed is not a second source.
  const own = [...new Set(found)].filter((url) => !found.some((one) => one !== url && url.startsWith("https://web.archive.org/") && url.endsWith(one)));
  for (const name of Object.keys(PRINT)) if (entry.cited.includes(name)) own.push(`print:${name}`);
  if (own.length === 0) problems.push(`${id} has no source`);
  return own;
}

const facts = {};
const sources = {};
for (const [id, { date, confidence, claim }] of entries) {
  const urls = sourcesOf(id);
  facts[id] = { date, confidence, claim, sources: urls };
  for (const url of urls) {
    const print = url.startsWith("print:") ? PRINT[url.slice(6)] : null;
    sources[url] ??= print ? { title: print[0], by: print[1] } : titleOf(url, id);
  }
}
for (const url of Object.keys(TITLES)) if (!sources[url]) problems.push(`TITLES has ${url}, which no fact cites`);

if (problems.length) {
  console.error(problems.map((p) => `error  ${p}`).join("\n"));
  process.exit(1);
}

const lines = (record) =>
  Object.entries(record)
    .map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},`)
    .join("\n");

const out = `/**
 * The Linux course's sourced facts, for the articles' source lists and the history timeline.
 *
 * GENERATED from docs/curriculum/linux/facts.md by scripts/build-facts.mjs. Edit the document and run the script;
 * do not edit this file by hand. Import it in server components only: a page sends the browser the facts it shows.
 */

export type Fact = {
  /** When it happened, as the document has it: "25 August 1991", "1968 to 1969". Empty for some current facts. */
  date: string;
  /** "high", "medium-high" or "medium", sometimes with a remark. */
  confidence: string;
  /** The claim with its quotes, in the document's Markdown. Written for lesson writers, not for the page. */
  claim: string;
  /** Keys of \`factSources\`. */
  sources: string[];
};

export type FactSource = { title: string; by: string };

/** The day every source was read. */
export const factsCheckedOn = ${JSON.stringify(checkedOn)};

export const facts: Record<string, Fact> = {
${lines(facts)}
};

/** By web address, or "print:<title>" for one that is only on paper. */
export const factSources: Record<string, FactSource> = {
${lines(sources)}
};
`;

let before = "";
try {
  before = readFileSync(TO, "utf8");
} catch {
  // Not written yet.
}
if (process.argv.includes("--check")) {
  if (before !== out) {
    console.error("content/linux-facts.ts is out of date. Run: node scripts/build-facts.mjs");
    process.exit(1);
  }
} else if (before !== out) writeFileSync(TO, out);
console.log(`${entries.size} facts, ${Object.keys(sources).length} sources${before === out ? ", up to date" : " written to content/linux-facts.ts"}`);
