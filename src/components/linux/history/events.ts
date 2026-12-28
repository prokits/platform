/**
 * The dated events of the course's history, oldest first, one list for every article. Each names the facts that support
 * it (docs/curriculum/linux/facts.md) and the section of the article that tells it. scripts/check-content.mjs checks both.
 */
export type EventKind = "release" | "post" | "document" | "company" | "court" | "licence";

export type HistoryEvent = {
  /** Year, month and day, or year and month when the day is not known. */
  date: string;
  /** What to print when the day in `date` is only a place on the line: "Spring 1969". */
  written?: string;
  kind: EventKind;
  title: string;
  text: string;
  /** The item that tells it, and the heading there, as an address: "a-386-and-a-copy-of-minix". */
  item: string;
  section: string;
  facts: string[];
};

const multics = "unix-history/multics-to-unix";
const berkeley = "unix-history/bsd-and-the-unix-wars";
const gnu = "unix-history/gnu-and-free-software";
const distros = "unix-history/distributions";
const business = "unix-history/sco-and-linux-in-business";
const linux1991 = "unix-history/linux-1991";

export const events: HistoryEvent[] = [
  { date: "1956-01-24", kind: "court", title: "AT&T may only offer telephone services", text: "The company agrees to this in order to end a case about its monopoly. For this reason it cannot sell Unix later.", item: berkeley, section: "a-tape-without-any-help", facts: ["F-U48"] },
  { date: "1964-10-11", kind: "document", title: "“Coupling programs like garden hose”", text: "Doug McIlroy writes in a memo that it should be possible to connect programs with each other. Nine years later, this becomes the pipe.", item: multics, section: "how-the-pipe-was-invented", facts: ["F-U08"] },
  { date: "1964-11", kind: "company", title: "Bell Labs joins Multics", text: "Together with MIT and General Electric, it wants to build one large computer that many people can use at the same time.", item: multics, section: "multics-one-computer-for-everybody", facts: ["F-U33"] },
  { date: "1969-04", written: "Spring 1969", kind: "company", title: "Bell Labs leaves Multics", text: "The system is late and has become very expensive. The people who worked with it at Bell Labs now look for something else.", item: multics, section: "multics-one-computer-for-everybody", facts: ["F-U34", "F-U01"] },
  { date: "1969-08", written: "1969", kind: "release", title: "A system for the PDP-7", text: "Ken Thompson writes a file system, processes and a shell for a small computer that hardly anybody uses.", item: multics, section: "an-old-computer-in-a-corner", facts: ["F-U03"] },
  { date: "1971-02", kind: "release", title: "Unix on the PDP-11", text: "Unix moves to a newer computer. The typists of the patent department are the first users from outside the group.", item: multics, section: "the-patent-department-pays-the-bill", facts: ["F-U44", "F-U39"] },
  { date: "1971-11-03", kind: "document", title: "The first manual", text: "It describes the commands and system calls of the First Edition. Pipes and the command grep do not exist yet.", item: multics, section: "the-patent-department-pays-the-bill", facts: ["F-U12", "F-U26"] },
  { date: "1973-01-15", kind: "release", title: "A manual page for pipe", text: "Now programs can be connected with each other. The sign for it is still a different one: you write ls >pr>.", item: multics, section: "how-the-pipe-was-invented", facts: ["F-U42"] },
  { date: "1973-07", written: "Summer 1973", kind: "release", title: "A kernel in C", text: "The kernel is written again in the language C. It is one third larger than before, but much easier to understand and to change.", item: multics, section: "unix-in-a-language-that-people-can-read", facts: ["F-U45", "F-U15"] },
  { date: "1974-01", kind: "release", title: "A tape for Berkeley", text: "The University of California in Berkeley gets the Fourth Edition of Unix, for a computer that three departments share.", item: berkeley, section: "tapes-from-berkeley", facts: ["F-U49"] },
  { date: "1974-07", kind: "document", title: "“The UNIX Time-Sharing System”", text: "Ritchie and Thompson describe their system in a paper. At this time, about 40 computers run Unix.", item: multics, section: "unix-in-a-language-that-people-can-read", facts: ["F-U44"] },
  { date: "1978-03", kind: "release", title: "The first Berkeley Software Distribution", text: "Bill Joy puts programs from Berkeley on a tape, among them a Pascal system and the editor ex. He sends out about 30 copies.", item: berkeley, section: "tapes-from-berkeley", facts: ["F-U27", "F-U49"] },
  { date: "1983-01", kind: "company", title: "AT&T announces System V", text: "After a new agreement with the government, AT&T is allowed to sell software. Unix becomes a product.", item: berkeley, section: "two-versions-of-unix", facts: ["F-U28"] },
  { date: "1983-08", kind: "release", title: "4.2BSD", text: "This version from Berkeley can use the internet, has sockets and a faster file system. More than 1,000 places order it within 18 months.", item: berkeley, section: "how-programs-learned-to-use-a-network", facts: ["F-U51"] },
  { date: "1983-09-27", kind: "post", title: "“Free Unix!”", text: "Richard Stallman announces GNU, a complete system that anyone may copy and change.", item: gnu, section: "a-printer-with-no-source", facts: ["F-G01", "F-G09"] },
  { date: "1984-01", kind: "company", title: "Stallman leaves MIT", text: "So that MIT cannot claim GNU. He goes on using its computers.", item: gnu, section: "piece-by-piece", facts: ["F-G11"] },
  { date: "1985-02-01", kind: "document", title: "AT&T’s letter to IBM", text: "“Modifications and derivative works prepared by or for you are owned by you.”", item: business, section: "what-counts-as-derived", facts: ["F-L49"] },
  { date: "1985-10-04", kind: "company", title: "The Free Software Foundation", text: "A charity that sells tapes, and pays people to write what is missing.", item: gnu, section: "piece-by-piece", facts: ["F-G04", "F-G11"] },
  { date: "1987-03-22", kind: "release", title: "GCC", text: "A free C compiler. It can compile Unix, and later Linux.", item: gnu, section: "piece-by-piece", facts: ["F-G21", "F-G15"] },
  { date: "1988-05", written: "1988", kind: "company", title: "The companies form two groups", text: "Companies that are afraid of AT&T and Sun found the Open Software Foundation. AT&T and its partners answer with Unix International.", item: berkeley, section: "two-versions-of-unix", facts: ["F-U53"] },
  { date: "1989-02-25", kind: "licence", title: "The GPL, version 1", text: "One licence for every GNU program, in place of one licence for each.", item: gnu, section: "copyleft", facts: ["F-G05", "F-G13"] },
  { date: "1989-06-08", kind: "release", title: "Bash", text: "A free replacement for the Bourne shell, by Brian Fox.", item: gnu, section: "piece-by-piece", facts: ["F-G06"] },
  { date: "1991-06", kind: "release", title: "Networking Release 2", text: "Berkeley gives away nearly a complete Unix. Only six files of the kernel are missing.", item: berkeley, section: "a-free-unix-with-six-files-missing", facts: ["F-U54"] },
  { date: "1991-06-15", written: "June 1991", kind: "document", title: "GNU without a kernel", text: "The newsletter reports an editor, a compiler, a shell and a debugger, and a kernel that is “far from finished”.", item: gnu, section: "june-1991", facts: ["F-G15"] },
  { date: "1991-07-03", kind: "post", title: "A question about POSIX", text: "The first public trace of the project: Torvalds asks comp.os.minix where to find the standard.", item: linux1991, section: "a-386-and-a-copy-of-minix", facts: ["F-L26"] },
  { date: "1991-08-25", kind: "post", title: "“Just a hobby”", text: "Torvalds tells the MINIX newsgroup about his operating system and asks what people want in it.", item: linux1991, section: "a-386-and-a-copy-of-minix", facts: ["F-L01"] },
  { date: "1991-09-17", kind: "release", title: "Linux 0.01", text: "10,239 lines, meant mostly for reading. It needs MINIX to be built.", item: linux1991, section: "0-01-a-kernel-to-read", facts: ["F-L03", "F-L15"] },
  { date: "1991-10-05", kind: "release", title: "Linux 0.02", text: "The first version to be announced. It runs bash, gcc and make.", item: linux1991, section: "from-0-02-to-0-12-a-system-people-used", facts: ["F-L18"] },
  { date: "1991-12", kind: "release", title: "Linux 0.11", text: "It can set up its own disks and compile itself, so MINIX is no longer needed.", item: linux1991, section: "from-0-02-to-0-12-a-system-people-used", facts: ["F-L19", "F-L30"] },
  { date: "1992-01-05", kind: "release", title: "Linux 0.12", text: "Job control, virtual memory and symbolic links. “The kernel that ‘made it’”, says Torvalds.", item: linux1991, section: "from-0-02-to-0-12-a-system-people-used", facts: ["F-L22", "F-L30"] },
  { date: "1992-01-29", kind: "post", title: "“LINUX is obsolete”", text: "MINIX’s author calls the design a giant step back into the 1970s. Torvalds answers the same day.", item: linux1991, section: "linux-is-obsolete", facts: ["F-L16", "F-L17"] },
  { date: "1992-02-01", kind: "licence", title: "The GPL takes effect", text: "Copies may now be sold, as long as the source goes with them.", item: linux1991, section: "why-the-licence-changed", facts: ["F-L06"] },
  { date: "1992-02-15", written: "February 1992", kind: "release", title: "MCC Interim Linux", text: "A computer centre in Manchester puts a kernel, a set of tools and a menu on floppies.", item: distros, section: "a-kernel-is-not-a-system", facts: ["F-D27"] },
  { date: "1992-03-07", kind: "release", title: "Linux 0.95", text: "The number jumps from 0.12, because the kernel is getting close to complete.", item: linux1991, section: "1-0", facts: ["F-L19", "F-L30"] },
  { date: "1992-04-20", kind: "court", title: "AT&T’s Unix company goes to court", text: "At first, the case is about a telephone number. Three months later it is about copied code, and the university is accused too.", item: berkeley, section: "the-lawsuit", facts: ["F-U55"] },
  { date: "1992-05", kind: "release", title: "Linux 0.96", text: "The first version that can run the X Window System, and so a graphical desktop.", item: linux1991, section: "1-0", facts: ["F-L23"] },
  { date: "1992-09", written: "1992", kind: "release", title: "SLS", text: "Peter MacDonald’s distribution grows to 30 floppies, with a compiler and a graphical desktop.", item: distros, section: "a-kernel-is-not-a-system", facts: ["F-D10", "F-D12"] },
  { date: "1993-03-03", kind: "court", title: "The judge does not stop Net/2", text: "He mentions 56 equal lines in the kernel, and he doubts that AT&T still has a copyright on the old code.", item: berkeley, section: "the-lawsuit", facts: ["F-U56"] },
  { date: "1993-07-17", kind: "release", title: "Slackware 1.00", text: "Patrick Volkerding’s corrected SLS, on 24 floppies.", item: distros, section: "two-ways-to-mend-sls", facts: ["F-D01"] },
  { date: "1993-08-16", kind: "post", title: "Debian is announced", text: "Ian Murdock starts again from nothing, and asks everyone for suggestions.", item: distros, section: "two-ways-to-mend-sls", facts: ["F-D02", "F-D15"] },
  { date: "1994-01-29", kind: "release", title: "Debian 0.91", text: "The first public release. Its dependencies “actually WORK now”.", item: distros, section: "a-sentence-or-a-field", facts: ["F-D17"] },
  { date: "1994-02-04", kind: "court", title: "An agreement ends the case", text: "Berkeley takes back 26 files, and has new versions for 23 of them. The text of the agreement is kept secret.", item: berkeley, section: "the-agreement", facts: ["F-U58"] },
  { date: "1994-03-14", kind: "release", title: "Linux 1.0", text: "176,250 lines, and the first version considered fit for production use.", item: linux1991, section: "1-0", facts: ["F-L11"] },
  { date: "1994-06", kind: "release", title: "4.4BSD-Lite", text: "This is a Unix that everybody may copy, and both sides have agreed to it.", item: berkeley, section: "the-agreement", facts: ["F-U58"] },
  { date: "1995-05", kind: "release", title: "Red Hat Linux 1.0", text: "The first version that is not a beta. The RPM format follows in the autumn.", item: distros, section: "red-hat-and-what-it-sells", facts: ["F-D06", "F-D19"] },
  { date: "1996-06-03", kind: "post", title: "“It doesn’t really matter”", text: "Torvalds on whether the system should be called Linux or GNU/Linux.", item: gnu, section: "what-should-it-be-called", facts: ["F-G18"] },
  { date: "1999-03-09", kind: "release", title: "Debian 2.1, with apt", text: "It fetches a package and everything the package needs.", item: distros, section: "a-sentence-or-a-field", facts: ["F-D05", "F-D28"] },
  { date: "1999-07-22", kind: "licence", title: "The BSD licence loses a condition", text: "Berkeley removes the sentence about advertisements from its licence.", item: berkeley, section: "a-licence-that-allows-nearly-everything", facts: ["F-U59"] },
  { date: "2000-12-12", kind: "company", title: "A billion dollars for Linux", text: "IBM’s chief executive says what the company will spend in 2001.", item: business, section: "a-billion-dollars-for-a-free-system", facts: ["F-L59"] },
  { date: "2002-01-23", kind: "licence", title: "The old Unixes are given away", text: "Caldera, soon to be called SCO, lets anyone copy the first seven editions and 32/V.", item: business, section: "the-code-on-the-screen", facts: ["F-L52"] },
  { date: "2003-03-06", kind: "court", title: "SCO sues IBM", text: "It asks for a billion dollars, for Unix technology that it says IBM put into Linux.", item: business, section: "a-billion-dollars-for-a-free-system", facts: ["F-L48"] },
  { date: "2003-08-18", kind: "document", title: "Slides in Las Vegas", text: "SCO shows a function that stands in Unix and in Linux.", item: business, section: "the-code-on-the-screen", facts: ["F-L51", "F-L53"] },
  { date: "2003-11-03", written: "November 2003", kind: "company", title: "The end of Red Hat Linux", text: "Businesses are to buy Red Hat Enterprise Linux. Everyone else gets Fedora.", item: distros, section: "red-hat-and-what-it-sells", facts: ["F-D20"] },
  { date: "2004-10-20", kind: "release", title: "Ubuntu 4.10", text: "Debian’s packages, one CD, and a new release every six months.", item: distros, section: "a-debian-every-six-months", facts: ["F-D07", "F-D23"] },
  { date: "2006-06-28", kind: "court", title: "187 items struck out", text: "After three years, SCO has not said which lines it means.", item: business, section: "294-items", facts: ["F-L55"] },
  { date: "2007-06-29", kind: "licence", title: "The GPL, version 3", text: "GNU’s programs move to it. The Linux kernel stays with version 2.", item: gnu, section: "copyleft", facts: ["F-G05", "F-L21"] },
  { date: "2010-03-30", kind: "court", title: "Novell owned Unix", text: "A jury decides that the copyrights were never sold to SCO.", item: business, section: "who-owned-unix", facts: ["F-L56"] },
  { date: "2017-11", kind: "company", title: "All 500", text: "Every one of the 500 fastest supercomputers runs Linux.", item: business, section: "who-writes-linux-now", facts: ["F-C11"] },
  { date: "2019-07-09", kind: "company", title: "IBM buys Red Hat", text: "For about 34 billion dollars.", item: business, section: "who-writes-linux-now", facts: ["F-L61"] },
  { date: "2020-12-08", kind: "company", title: "The end of CentOS Linux", text: "The free rebuild of RHEL stops a year later. AlmaLinux and Rocky Linux take its place.", item: distros, section: "who-may-rebuild-it", facts: ["F-D21"] },
  { date: "2021-11-08", kind: "court", title: "SCO v. IBM ends", text: "A settlement of 14.25 million dollars, after eighteen years.", item: business, section: "who-owned-unix", facts: ["F-L57"] },
  { date: "2023-06-21", kind: "company", title: "RHEL’s source, for customers", text: "Red Hat stops publishing the exact source of RHEL. An old question about the GPL comes back.", item: distros, section: "who-may-rebuild-it", facts: ["F-D22"] },
];
