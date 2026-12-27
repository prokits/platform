/**
 * The dated events of the course's history, oldest first, one list for every article. Each names the facts that support
 * it (docs/curriculum/linux/facts.md) and the section of the article that tells it. scripts/check-content.mjs checks both.
 */
export type EventKind = "release" | "post" | "licence";

export type HistoryEvent = {
  /** Year, month and day, or year and month when the day is not known. */
  date: string;
  kind: EventKind;
  title: string;
  text: string;
  /** The item that tells it, and the heading there, as an address: "a-386-and-a-copy-of-minix". */
  item: string;
  section: string;
  facts: string[];
};

const linux1991 = "unix-history/linux-1991";

export const events: HistoryEvent[] = [
  { date: "1991-07-03", kind: "post", title: "A question about POSIX", text: "The first public trace of the project: Torvalds asks comp.os.minix where to find the standard.", item: linux1991, section: "a-386-and-a-copy-of-minix", facts: ["F-L26"] },
  { date: "1991-08-25", kind: "post", title: "“Just a hobby”", text: "Torvalds tells the MINIX newsgroup about his operating system and asks what people want in it.", item: linux1991, section: "a-386-and-a-copy-of-minix", facts: ["F-L01"] },
  { date: "1991-09-17", kind: "release", title: "Linux 0.01", text: "10,239 lines, meant mostly for reading. It needs MINIX to be built.", item: linux1991, section: "0-01-a-kernel-to-read", facts: ["F-L03", "F-L15"] },
  { date: "1991-10-05", kind: "release", title: "Linux 0.02", text: "The first version to be announced. It runs bash, gcc and make.", item: linux1991, section: "from-0-02-to-0-12-a-system-people-used", facts: ["F-L18"] },
  { date: "1991-12", kind: "release", title: "Linux 0.11", text: "It can set up its own disks and compile itself, so MINIX is no longer needed.", item: linux1991, section: "from-0-02-to-0-12-a-system-people-used", facts: ["F-L19", "F-L30"] },
  { date: "1992-01-05", kind: "release", title: "Linux 0.12", text: "Job control, virtual memory and symbolic links. “The kernel that ‘made it’”, says Torvalds.", item: linux1991, section: "from-0-02-to-0-12-a-system-people-used", facts: ["F-L22", "F-L30"] },
  { date: "1992-01-29", kind: "post", title: "“LINUX is obsolete”", text: "MINIX’s author calls the design a giant step back into the 1970s. Torvalds answers the same day.", item: linux1991, section: "linux-is-obsolete", facts: ["F-L16", "F-L17"] },
  { date: "1992-02-01", kind: "licence", title: "The GPL takes effect", text: "Copies may now be sold, as long as the source goes with them.", item: linux1991, section: "why-the-licence-changed", facts: ["F-L06"] },
  { date: "1992-03-07", kind: "release", title: "Linux 0.95", text: "The number jumps from 0.12, because the kernel is getting close to complete.", item: linux1991, section: "1-0", facts: ["F-L19", "F-L30"] },
  { date: "1992-05", kind: "release", title: "Linux 0.96", text: "The first version that can run the X Window System, and so a graphical desktop.", item: linux1991, section: "1-0", facts: ["F-L23"] },
  { date: "1994-03-14", kind: "release", title: "Linux 1.0", text: "176,250 lines, and the first version considered fit for production use.", item: linux1991, section: "1-0", facts: ["F-L11"] },
];
