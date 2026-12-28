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
  { date: "1983-09-27", kind: "post", title: "“Free Unix!”", text: "Richard Stallman announces GNU, a complete system like Unix that everybody may copy and change.", item: gnu, section: "the-printer-that-could-not-be-repaired", facts: ["F-G01", "F-G09"] },
  { date: "1984-01", kind: "company", title: "Stallman leaves his job at MIT", text: "He does not want the university to own what he writes for GNU. He may still use its computers.", item: gnu, section: "a-new-unix-one-program-at-a-time", facts: ["F-G11"] },
  { date: "1985-02-01", kind: "document", title: "A letter from AT&T to IBM", text: "AT&T confirms that everything IBM writes itself belongs to IBM, even if it was made for Unix.", item: business, section: "to-whom-does-your-own-work-belong", facts: ["F-L49"] },
  { date: "1985-10-04", kind: "company", title: "The Free Software Foundation", text: "This foundation sells tapes with GNU programs, and pays programmers to write the parts that are missing.", item: gnu, section: "a-new-unix-one-program-at-a-time", facts: ["F-G04", "F-G11"] },
  { date: "1987-03-22", kind: "release", title: "The compiler GCC", text: "Now there is a free program that translates the language C. A few years later, Linux is compiled with it.", item: gnu, section: "a-new-unix-one-program-at-a-time", facts: ["F-G21", "F-G15"] },
  { date: "1988-05", written: "1988", kind: "company", title: "The companies form two groups", text: "Companies that are afraid of AT&T and Sun found the Open Software Foundation. AT&T and its partners answer with Unix International.", item: berkeley, section: "two-versions-of-unix", facts: ["F-U53"] },
  { date: "1989-02-25", kind: "licence", title: "The GPL, version 1", text: "Before this, every GNU program had its own licence. Now there is one text for all of them.", item: gnu, section: "a-licence-that-protects-freedom", facts: ["F-G05", "F-G13"] },
  { date: "1989-06-08", kind: "release", title: "The shell Bash", text: "Brian Fox writes a free shell that can replace the Bourne shell of Unix.", item: gnu, section: "a-new-unix-one-program-at-a-time", facts: ["F-G06"] },
  { date: "1991-06", kind: "release", title: "Networking Release 2", text: "Berkeley gives away nearly a complete Unix. Only six files of the kernel are missing.", item: berkeley, section: "a-free-unix-with-six-files-missing", facts: ["F-U54"] },
  { date: "1991-06-15", written: "June 1991", kind: "document", title: "GNU has everything except a kernel", text: "A newsletter reports that the editor, the compiler, the shell and the debugger can be used. The kernel is “far from finished”.", item: gnu, section: "what-was-finished-in-june-1991", facts: ["F-G15"] },
  { date: "1991-07-03", kind: "post", title: "A question about POSIX", text: "Linus Torvalds asks in the newsgroup comp.os.minix where he can get this standard. It is the first public sign of his project.", item: linux1991, section: "a-new-computer-and-a-small-experiment", facts: ["F-L26"] },
  { date: "1991-08-25", kind: "post", title: "“Just a hobby”", text: "Torvalds tells the users of MINIX that he is writing an operating system, and asks what they would like to have.", item: linux1991, section: "a-new-computer-and-a-small-experiment", facts: ["F-L01"] },
  { date: "1991-09-17", kind: "release", title: "Linux 0.01", text: "The first version has 10,239 lines and is mostly meant for reading. You need MINIX to compile it.", item: linux1991, section: "version-0-01-a-kernel-to-read", facts: ["F-L03", "F-L15"] },
  { date: "1991-10-05", kind: "release", title: "Linux 0.02", text: "This is the first version that Torvalds announces to everybody. Bash and GCC run on it.", item: linux1991, section: "a-system-that-people-really-used", facts: ["F-L18"] },
  { date: "1991-12", kind: "release", title: "Linux 0.11", text: "It can prepare its own disks and compile itself. Nobody needs MINIX for it any more.", item: linux1991, section: "a-system-that-people-really-used", facts: ["F-L19", "F-L30"] },
  { date: "1992-01-05", kind: "release", title: "Linux 0.12", text: "It has job control, virtual memory and symbolic links. After this version, Linux spreads much faster.", item: linux1991, section: "a-system-that-people-really-used", facts: ["F-L22", "F-L30"] },
  { date: "1992-01-29", kind: "post", title: "“LINUX is obsolete”", text: "The author of MINIX writes that the design of Linux is out of date. Torvalds answers on the same day.", item: linux1991, section: "linux-is-obsolete", facts: ["F-L16", "F-L17"] },
  { date: "1992-02-01", kind: "licence", title: "Linux gets the GPL", text: "From now on, people may take money for copies of Linux. In return, they must pass on the source code too.", item: linux1991, section: "the-new-licence", facts: ["F-L06"] },
  { date: "1992-02-15", written: "February 1992", kind: "release", title: "MCC Interim Linux", text: "A computer centre in Manchester publishes a kernel, some programs and a menu for the installation on floppy disks.", item: distros, section: "why-a-kernel-is-not-enough", facts: ["F-D27"] },
  { date: "1992-03-07", kind: "release", title: "Linux 0.95", text: "The number jumps from 0.12 to 0.95, because Torvalds thinks that the system is nearly complete.", item: linux1991, section: "version-1-0", facts: ["F-L19", "F-L30"] },
  { date: "1992-04-20", kind: "court", title: "AT&T’s Unix company goes to court", text: "At first, the case is about a telephone number. Three months later it is about copied code, and the university is accused too.", item: berkeley, section: "the-lawsuit", facts: ["F-U55"] },
  { date: "1992-05", kind: "release", title: "Linux 0.96", text: "This is the first version that can show windows, with the X Window System.", item: linux1991, section: "version-1-0", facts: ["F-L23"] },
  { date: "1992-09", written: "1992", kind: "release", title: "SLS", text: "The distribution of Peter MacDonald has about 600 programs on 30 floppy disks, with compilers and a graphical desktop.", item: distros, section: "why-a-kernel-is-not-enough", facts: ["F-D10", "F-D12"] },
  { date: "1993-03-03", kind: "court", title: "The judge does not stop Net/2", text: "He mentions 56 equal lines in the kernel, and he doubts that AT&T still has a copyright on the old code.", item: berkeley, section: "the-lawsuit", facts: ["F-U56"] },
  { date: "1993-07-17", kind: "release", title: "Slackware 1.00", text: "Patrick Volkerding has repaired SLS for his own use, and now gives his version to everybody.", item: distros, section: "two-students-who-wanted-something-better", facts: ["F-D01"] },
  { date: "1993-08-16", kind: "post", title: "Debian is announced", text: "Ian Murdock does not repair SLS. He builds a new system and asks everybody for ideas.", item: distros, section: "two-students-who-wanted-something-better", facts: ["F-D02", "F-D15"] },
  { date: "1994-01-29", kind: "release", title: "Debian 0.91", text: "This is the first version for everybody. The dependencies between packages “actually WORK now”.", item: distros, section: "what-a-package-needs", facts: ["F-D17"] },
  { date: "1994-02-04", kind: "court", title: "An agreement ends the case", text: "Berkeley takes back 26 files, and has new versions for 23 of them. The text of the agreement is kept secret.", item: berkeley, section: "the-agreement", facts: ["F-U58"] },
  { date: "1994-03-14", kind: "release", title: "Linux 1.0", text: "It has 176,250 lines, and it is the first version that is considered good enough for serious work.", item: linux1991, section: "version-1-0", facts: ["F-L11"] },
  { date: "1994-06", kind: "release", title: "4.4BSD-Lite", text: "This is a Unix that everybody may copy, and both sides have agreed to it.", item: berkeley, section: "the-agreement", facts: ["F-U58"] },
  { date: "1995-05", kind: "release", title: "Red Hat Linux 1.0", text: "This is the first version that is not only for testing. The RPM packages follow in the autumn.", item: distros, section: "how-red-hat-earns-money", facts: ["F-D06", "F-D19"] },
  { date: "1996-06-03", kind: "post", title: "“It doesn’t really matter”", text: "Linus Torvalds writes what he thinks about the names Linux and GNU/Linux.", item: gnu, section: "linux-or-gnu-linux", facts: ["F-G18"] },
  { date: "1999-03-09", kind: "release", title: "Debian 2.1 with apt", text: "This program downloads a package together with everything that the package needs.", item: distros, section: "what-a-package-needs", facts: ["F-D05", "F-D28"] },
  { date: "1999-07-22", kind: "licence", title: "The BSD licence loses a condition", text: "Berkeley removes the sentence about advertisements from its licence.", item: berkeley, section: "a-licence-that-allows-nearly-everything", facts: ["F-U59"] },
  { date: "2000-12-12", kind: "company", title: "One billion dollars for Linux", text: "The head of IBM says how much the company will spend on Linux in the next year.", item: business, section: "why-ibm-paid-for-a-free-system", facts: ["F-L59"] },
  { date: "2002-01-23", kind: "licence", title: "The old Unix versions become free", text: "Caldera, which is later called SCO, allows everybody to copy and change the first seven editions of Unix and 32/V.", item: business, section: "the-code-on-the-screen", facts: ["F-L52"] },
  { date: "2003-03-06", kind: "court", title: "SCO takes IBM to court", text: "SCO demands one billion dollars. It says that IBM has copied secret parts of Unix into Linux.", item: business, section: "why-ibm-paid-for-a-free-system", facts: ["F-L48"] },
  { date: "2003-08-18", kind: "document", title: "SCO shows code in Las Vegas", text: "One of the examples is a function that is really in both systems.", item: business, section: "the-code-on-the-screen", facts: ["F-L51", "F-L53"] },
  { date: "2003-11-03", written: "November 2003", kind: "company", title: "Red Hat Linux ends", text: "Companies should now buy Red Hat Enterprise Linux. For everybody else, there is Fedora.", item: distros, section: "how-red-hat-earns-money", facts: ["F-D20"] },
  { date: "2004-10-20", kind: "release", title: "Ubuntu 4.10", text: "It uses the packages of Debian, fits on one CD, and promises a new version every six months.", item: distros, section: "ubuntu-debian-with-a-calendar", facts: ["F-D07", "F-D23"] },
  { date: "2006-06-28", kind: "court", title: "187 items are removed", text: "After three years, SCO still has not said clearly which lines were copied.", item: business, section: "a-list-with-294-items", facts: ["F-L55"] },
  { date: "2007-06-29", kind: "licence", title: "The GPL, version 3", text: "The programs of GNU change to the new version. The kernel of Linux keeps version 2.", item: gnu, section: "a-licence-that-protects-freedom", facts: ["F-G05", "F-L21"] },
  { date: "2010-03-30", kind: "court", title: "Unix belongs to Novell", text: "A jury decides that Novell never sold the copyright of Unix.", item: business, section: "who-owned-unix", facts: ["F-L56"] },
  { date: "2017-11", kind: "company", title: "All 500 fastest computers use Linux", text: "This has been true for every list since then.", item: business, section: "who-writes-linux-now", facts: ["F-C11"] },
  { date: "2019-07-09", kind: "company", title: "IBM buys Red Hat", text: "It pays about 34 billion dollars.", item: business, section: "who-writes-linux-now", facts: ["F-L61"] },
  { date: "2020-12-08", kind: "company", title: "CentOS Linux ends", text: "The free copy of RHEL will stop one year later. AlmaLinux and Rocky Linux take its place.", item: distros, section: "how-red-hat-earns-money", facts: ["F-D21"] },
  { date: "2021-11-08", kind: "court", title: "The case against IBM ends", text: "After eighteen years, IBM pays 14.25 million dollars, and all claims against Linux are given up.", item: business, section: "who-owned-unix", facts: ["F-L57"] },
  { date: "2023-06-21", kind: "company", title: "Only customers get the source of RHEL", text: "Red Hat does not publish the exact source code any more. People argue about whether this fits the GPL.", item: distros, section: "how-red-hat-earns-money", facts: ["F-D22"] },
];
