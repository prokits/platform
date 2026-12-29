# Chapter 2: History: from Multics to Linux

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Chapter slug `unix-history`. 6 items, 94 minutes. Level: Core, but readable at any time.

All six items are articles (guidelines section 3.3). They can be read in order as one history, or one at a time when a lesson points to them. Nothing later in the course depends on them, and no lab or question gates on them.

## Arc

The chapter answers one question: why does the machine in your browser look the way it does? Each article starts at a document (a memo, a court filing, a Usenet post) and ends at something the learner can see at a prompt.

| # | Article | Ends at the prompt with |
|---|---|---|
| 2.1 | Multics to Unix, 1964 to 1974 | the file system tree, `/dev`, pipes and the shell as separate program |
| 2.2 | Berkeley, AT&T and the Unix wars | `vi`, TCP/IP sockets and the BSD licence in `/usr/share/common-licenses` |
| 2.3 | GNU and free software | `bash --version`, `ls --version` and the GPL |
| 2.4 | Linux, 1991 to 1994 | `uname -r`, system call numbers, `/bin/sh` and the GPL version 2 |
| 2.5 | Distributions, from SLS to Ubuntu | `/etc/os-release`, `apt` and the families of distributions |
| 2.6 | SCO, IBM and Linux in business | what "derived work" means for code you write |

## Status of this file

Only **2.4** is written, at full depth, as the model for every article in the course. The plans for 2.1, 2.2, 2.3, 2.5 and 2.6 will be added after the owner has reviewed the course plan. Their facts are mostly in facts.md already (sections 2 to 6).

---

## 2.4 `linux-1991`: Linux, 1991 to 1994

- **Kind** article. **Minutes** 18. **Own machine** no.
- **Summary** From a student's post about a hobby kernel to version 1.0: the first release, the name, the GPL, and the argument with Tanenbaum.
- **Objective.** After reading, the learner can (1) put the main events from July 1991 to March 1994 in order, with dates; (2) say what Linux 0.01 could and could not do, and why it needed MINIX; (3) explain why the licence changed in 1992, and what "GPL version 2 only" and the system call note mean today; (4) give both sides of the 1992 argument with Tanenbaum in their own words, and say what became of each claim; (5) correct the four myths listed below.
- **Prerequisites.** None. 1.3 (kernel and distribution) and 2.3 (GNU and the GPL) help, and the article links to both where they matter.
- **Opening.** The post of 25 August 1991, shown whole with its headers (figure 1).
- **Length.** About 3,200 words of text and six figures: 18 minutes at about 180 words a minute.
- **Facts.** F-L01 to F-L11, F-L15 to F-L36, F-G05, F-U26, F-C01, F-C11, F-C14, F-C15.
- **Media.** Figures 1 to 6 below. No video: the family tree (V2) belongs to 2.5. Each dated event also appears as a card on the course timeline (media.md).
- **Myths this article must not repeat, and corrects where it meets them** (facts.md section 9): that Linux contains MINIX code; that Torvalds named it after himself; that it was under the GPL from the start; that it was released on 25 August 1991. Also: Tanenbaum never accused Linux of copying MINIX, and the "Ken Thompson" who joined the thread in February 1992 was not Unix's Ken Thompson.
- **Links out.** 1.2 (terminals), 3.3 (links), 3.4 (device files), 6.3 (job control), 7.3 (`/bin/sh`), 10.2 (block devices), 17.1 and 17.2 (system calls), 18.2 (swap and the page cache), 19.4 (modules), 19.6 (how the kernel is developed today), 2.3 and 2.5.
- **Model.** This is the model article. Other articles follow its pattern: open on a document, quote primary sources exactly, show the technical substance (here the system call table and the two kernel designs), give each side of a dispute in its own words, end at the learner's prompt, and list every source.

### The article

The text below is the article as a learner reads it. Fact ids in square brackets become MDX comments in the lesson file (`{/* F-L01 */}`) and are not shown to the learner. "Figure" lines mark where figures go; the figures are specified after the text.

> **Figure 1.** The post, typeset as a Usenet message.
>
> ```
> From: torvalds@klaava.Helsinki.FI (Linus Benedict Torvalds)
> Newsgroups: comp.os.minix
> Subject: What would you like to see most in minix?
> Summary: small poll for my new operating system
> Date: 25 Aug 91 20:57:08 GMT
> Organization: University of Helsinki
>
> Hello everybody out there using minix -
>
> I'm doing a (free) operating system (just a hobby, won't be big and
> professional like gnu) for 386(486) AT clones.  This has been brewing
> since april, and is starting to get ready.  I'd like any feedback on
> things people like/dislike in minix, as my OS resembles it somewhat
> (same physical layout of the file-system (due to practical reasons)
> among other things).
>
> I've currently ported bash(1.08) and gcc(1.40), and things seem to work.
> This implies that I'll get something practical within a few months, and
> I'd like to know what features most people would want.  Any suggestions
> are welcome, but I won't promise I'll implement them :-)
>
>               Linus (torvalds@kruuna.helsinki.fi)
>
> PS.  Yes - it's free of any minix code, and it has a multi-threaded fs.
> It is NOT protable (uses 386 task switching etc), and it probably never
> will support anything other than AT-harddisks, as that's all I have :-(.
> ```

On 25 August 1991 a student at the University of Helsinki sent this message to comp.os.minix, a Usenet discussion group for users of MINIX, a small Unix-like system written for teaching. [F-L01, F-L02] It is usually quoted for its modesty: "just a hobby, won't be big and professional like gnu".

Read it instead as a design document. Almost every clause is a technical decision that shaped the next three years. The system ran only on PCs with Intel's 386 processor, and used that processor's features directly ("uses 386 task switching"). It shared MINIX's layout on disk but none of its code. Its file system was multi-threaded, a point that came up in an argument with MINIX's author five months later. And it already ran two programs from the GNU project, the shell `bash` and the compiler `gcc`. This article follows those clauses from the first release in September 1991 to version 1.0 in March 1994.

#### A 386 and a copy of MINIX

Linus Torvalds was a computer science student at the University of Helsinki. [F-L20] In January 1991 he bought a PC with an Intel 80386 processor, and, as he wrote a year later, "linux was partly a project to teach me about it". [F-L17] The 386, introduced in 1985, was the first x86 processor with a 32-bit instruction set and a memory management unit with paging. [F-L31] That is the hardware a Unix kernel wants: memory that can be divided into protected spaces, one per process, and a way to switch the processor between them. MINIX "was written on a 8088", an earlier Intel processor with none of it. [F-L15]

MINIX was the system Torvalds used. Andrew Tanenbaum, a professor of operating systems, had written it so that he could teach how an operating system works: "When AT&T decided to forbid the teaching of the UNIX internals, I decided to write my own version of UNIX, free of all AT&T code and restrictions, so I could teach from it." [F-L09] It came out in 1987 with his textbook, and its users could read, change and recompile all of it. It was a product of his publisher, though, not free software; it became free only in 2000. [F-L09, F-L32, F-L33]

Torvalds began in about April 1991, not with a kernel but with an experiment: he "just wanted to explore the 386 task-switching primitives". [F-L27] There were no tools for this. When the 386 met an error it reset the machine, and "a reboot also clears the screen", so a crash left no message. His method, described in May 1992, was "a simple killing-loop": an endless jump, `die: jmp die`, placed somewhere in the code. "If it locked up, you were ok, if it rebooted, you knew at least it happened before the die-loop." [F-L27]

The first thing that worked was a task switcher. It "switched between two processes that printed AAAA... and BBBB... respectively by using the timer-interrupt - Gods I was proud over that". [F-L27] That is the heart of every multitasking kernel, including the one you are using now: a clock interrupts the processor many times a second, and at each tick the kernel may save one process's registers and load another's (figure 2). Lessons 6.1 and 22.2 show the modern version.

> **Figure 2.** Two processes and a timer.

Then, in his order: a keyboard driver, written in assembly language because "I didn't dare move to C yet"; serial port drivers and "a simple terminal program"; a hard disk driver; and "a small filesystem, and voila, you have a minimal unix". [F-L27] He built all of it under MINIX. On 3 July he asked in comp.os.minix for the POSIX standard, which defines what the calls and commands of a Unix-like system must do, "due to a project I'm working on (in minix)". [F-L26] The standard cost money ("posix wants money for their papers"), so he followed it "without having any POSIX standard in front of me". [F-L28, F-L17]

#### 0.01: a kernel to read

In mid-September 1991 the source went onto nic.funet.fi, the FTP server of the Finnish university network FUNET. [F-L07, F-L18] The files are dated 17 September. [F-L03] There was no announcement: "I wasn't too proud of it, so I think I only sent a note to everybody who had shown interest." [F-L29]

The directory's name was not the one in the code. Torvalds had called the project Freax, from "free", "freak" and "x", and the second line of the kernel's Makefile still says so (figure 3). He had thought of "Linux" and rejected it as too egotistical. Ari Lemmke, one of the server's volunteer administrators, did not like "Freax" and named the directory `linux`. The name stuck. [F-L07]

> **Figure 3.** The top of `kernel/Makefile` in Linux 0.01.

The release notes are short and honest. [F-L15, F-L04] They open: "This is a free minix-like kernel for i386(+) based AT-machines." They say what it is for: "This version is also meant mostly for reading". And they say what it cannot do: "Although linux is a complete kernel, and uses no code from minix or other sources, almost none of the support routines have yet been coded. Thus you currently need minix to bootstrap the system." Some system calls were missing ("notably mount/umount aren't even implemented"), and the keyboard layout was Finnish and "hard-wired", "as I don't have a US one". A year later Torvalds was blunter: "0.01 sources weren't actually runnable: they were just a token gesture to arl who had probably started to despair about ever getting anything." [F-L29] "arl" was Ari Lemmke.

The whole source was 10,239 lines in 88 files. [F-L03] The notes describe its design in a sentence: "No message passing, this is a more traditional approach to unix. System calls are just that - calls." [F-L15] A program that wants the kernel to do something puts the number of a system call in a register and traps into the kernel. The kernel uses the number as an index into a table of functions and calls the one it finds. In 0.01 the table had 67 entries, and the dispatch itself was one instruction: `call _sys_call_table(,%eax,4)`. [F-L36]

Those numbers have outlived almost everything else in 0.01. On 32-bit x86 processors, the kind the lab machine is, Linux in December 2026 still gives 61 of the 67 calls the same name and number (figure 4). `write` is call 4, as it was in 0.01, and as it was in the First Edition of Unix, whose manual page from November 1971 reads "write = 4." [F-C15, F-U26] Lesson 17.1 explains why a kernel cannot renumber its calls; lesson 17.2 watches them.

> **Figure 4.** The system call table, 1991 and 2026.

The last thing 0.01 did when it booted was start a shell, in `init/main.c`:

```c
_exit(execve("/bin/sh",argv,envp));
```

"Bash must be found under the name '/bin/sh', as that's what the kernel currently executes." [F-L04, F-L36] There was no `init` program, no login and no user but root; that was still true in December. [F-L30]

#### From 0.02 to 0.12: a system people used

On 5 October 1991 Torvalds announced version 0.02 in comp.os.minix: [F-L18]

> Do you pine for the nice days of minix-1.1, when men were men and wrote their own device drivers? [...] As I mentioned a month(?) ago, I'm working on a free version of a minix-lookalike for AT-386 computers. It has finally reached the stage where it's even usable (though may not be depending on what you want), and I am willing to put out the sources for wider distribution.

It ran "bash/gcc/gnu-make/gnu-sed/compress etc", with a warning in capitals: "ALERT! WARNING! NOTE! These sources still need minix-386 to be compiled". Why write a kernel at all, when the GNU project was writing one, the Hurd? "Hurd will be out in a year (or two, or next month, who knows), and I've already got minix. This is a program for hackers by a hacker." [F-L18]

New versions came every few weeks. Version 0.11, in December 1991, was the first that did not need MINIX: "I wrote the first mkfs/fsck/fdisk programs for it, so that you didn't need minix any more to set it up." [F-L30] It still had no `init` and no login: "you get into bash as root upon bootup". It was also when Torvalds moved his own work onto Linux, for a reason any administrator will recognise: "I trashed my minix386 partition by mistake when trying to autodial /dev/hd2." [F-L30] `/dev/hd2` was a disk partition, not a modem. On Unix both are device files, and a program that opens one and writes bytes to it works the same way on either. Lesson 3.4 shows why that design is useful; lesson 10.2 shows why `dd` and `mkfs` deserve care.

Version 0.12 followed on 5 January 1992. Torvalds called it "the kernel that 'made it': that's when linux started to spread a lot faster", and "the first release that started to have 'non-essential' features, and being partly written by others". [F-L30, F-L34] Its release notes list the new features "in the order you see them", and most are things you use every day: [F-L22]

| New in 0.12, January 1992 | Today, and in this course |
|---|---|
| Job control, "implemented by tytso@athena.mit.edu" | `Ctrl+Z`, `bg`, `fg` and `jobs`, in 6.3 |
| Pseudo-terminals ("pty's") | every terminal window and SSH session, in 1.2 and 12.1 |
| Virtual consoles | the text screens of a PC without a desktop, switched with Alt and a function key |
| Symbolic links: "Try out a few 'ln -s xx yy', and ls -l." | `ln -s`, in 3.3 |
| Virtual memory: "there is now a 'mkswap' program on the root disk" | swap, in 18.2 |

The installation notes, for people about to repartition their only hard disk, warned: "NEVER EVER FORGET TO SYNC BEFORE KILLING THE MACHINE." [F-L22] The kernel kept written data in memory and put it on disk later; `sync` forced it out. Yours does the same, and lesson 18.2 measures it.

#### Why the licence changed

0.01 came with Torvalds's own licence. Anyone could copy it, but "Full source must be available (and free)", and "You may not distibute this for a fee, not even 'handling' costs." [F-L05] (The spelling is his.) Under the second rule, not even a user group copying floppy disks at cost could charge for the disks.

In August he had written: "It will be free though (probably under gnu-license or similar)." [F-L28] The 0.12 release notes made the change: [F-L06]

> The Linux copyright will change: I've had a couple of requests to make it compatible with the GNU copyleft, removing the "you may not distribute it for money" condition. I agree.

The GNU General Public License took effect for Linux on 1 February 1992. [F-L06] Version 2 of the GPL had been published seven months earlier, in June 1991. [F-G05] Article 2.3 tells where the GPL came from; what matters here is what it does. Anyone may copy, change and sell the software, but whoever passes it on must pass on the same rights, with the complete source code. [F-L24] A company could now sell Linux on disks with a manual and support. It could not sell a changed kernel and keep the change to itself. Torvalds later called licensing Linux under the GPLv2 the "best thing I ever did". [F-L24] Article 2.5 shows what companies built on that permission.

Two details of the licence still matter, and both are written into the kernel source. [F-L21, F-L35] The first is the word "only". The kernel is licensed under the GPL "version 2 only", and Torvalds's note at the head of the licence says why there is no choice: "the only valid version of the GPL as far as the kernel is concerned is _this_ particular version of the license (ie v2, not v2.2 or v3.x or whatever)". When version 3 of the GPL appeared in 2007, the kernel stayed where it was. [F-G05] The second is a note about system calls:

> NOTE! This copyright does \*not\* cover user programs that use kernel services by normal system calls - this is merely considered normal use of the kernel, and does \*not\* fall under the heading of "derived work".

A program does not take on the kernel's licence by running on Linux. A closed-source database and a GPL text editor both reach the kernel through the same system calls, the interface chapter 17 takes apart. Article 2.6 returns to the phrase "derived work", which became the centre of a lawsuit.

#### "LINUX is obsolete"

On 29 January 1992 MINIX's author posted to comp.os.minix under the subject "LINUX is obsolete". [F-L16] Tanenbaum began with who he was: "for me MINIX is a hobby, something that I do in the evening when I get bored writing books and there are no major wars, revolutions, or senate hearings being televised live on CNN. My real job is a professor and researcher in the area of operating systems." Then he made two arguments.

The first was about structure. In a monolithic system, "the whole operating system is a single a.out file that runs in 'kernel mode.' This binary contains the process management, memory management, file system and the rest." In a microkernel-based system, "most of the OS runs as separate processes, mostly outside the kernel. They communicate by message passing." MINIX was the second kind: "The file system and memory management are separate processes, running outside the kernel." Linux was the first, and "This is a giant step back into the 1970s. [...] To me, writing a monolithic system in 1991 is a truly poor idea." Among people who design operating systems, he wrote, "the debate is essentially over. Microkernels have won." [F-L16] Figure 5 shows what the difference means for one `read`.

> **Figure 5.** One `read`, two designs.

The second argument was about hardware. Processors come and go: "I think it is a gross error to design an OS for any specific architecture, since that is not going to be around all that long." MINIX had been "ported from the Intel line to the 680x0 (Atari, Amiga, Macintosh), SPARC, and NS32016", while "LINUX is tied fairly closely to the 80x86. Not the way to go." [F-L16]

Torvalds replied eleven hours later. [F-L17] He granted the theory: "True, linux is monolithic, and I agree that microkernels are nicer." His case was practical: "If the GNU kernel had been ready last spring, I'd not have bothered to even start my project: the fact is that it wasn't and still isn't. Linux wins heavily on points of being available now." [F-L08, F-L17] On portability he separated the kernel from the programs above it. Linux followed the standards, so "Porting things to linux is generally /much/ easier than porting them to minix"; the kernel itself was meant to use the machine: "The very /idea/ of an operating system is to use the hardware features, and hide them behind a layer of high-level calls." He was also personal, about MINIX ("one hell of a good excuse for some of the brain-damages of minix") and about money ("look at who makes money off minix, and who gives linux out for free"). He ended: "PS. I apologise for sometimes sounding too harsh". [F-L17]

Tanenbaum answered the next day. [F-L32] MINIX's limits were deliberate: "An explicit design goal was to make it run on cheap hardware so students could afford it. In particular, for years it ran on a regular 4.77 MHZ PC with no hard disk." A kernel that needed a 386 left most students out: "Making software free, but only for folks with enough money to buy first class hardware is an interesting concept." On the design he did not move: "I still maintain the point that designing a monolithic kernel in 1991 is a fundamental error. Be thankful you are not my student. You would not get a high grade for such a design :-)" [F-L08]

> **Callout (note): Not a quarrel about copying.** Tanenbaum's objections were the design and the dependence on one processor. He never said Linux took MINIX code, and in 2004 he wrote: "to the best of my knowledge, Linus wrote the whole kernel himself". [F-L10] A later post in the same thread is signed "Ken Thompson", from a student address at Georgia Tech; it is not the Ken Thompson who wrote Unix. [facts.md section 9]

What became of the two claims? Linux is still monolithic. Its file systems, drivers, memory management and scheduler run in kernel mode, in one address space, and a system call is still a call. It can load parts of itself while it runs, as modules (lesson 19.4), but a module runs inside the kernel, not as a separate process. Microkernels did not disappear either. In 2017 Tanenbaum read in the press that a version of MINIX runs inside the management engine of most recent Intel PCs, and wrote to Intel: "I guess that makes MINIX the most widely used computer operating system in the world, even more than Windows, Linux, or MacOS." As for why Intel chose it: "the small size and modular microkernel structure were the primary attractions." [F-L33] Both designs are in use; they suit different jobs.

The objection about portability was met by Linux itself. It did not stay on the 386: by July 1992 Torvalds noted that it had "gotten more portable with newer versions" and "been ported to other architectures by now". [F-L34] In November 2026 Android, which runs on the Linux kernel, led StatCounter's figures for all devices at 45%, and Linux had run every one of the 500 fastest supercomputers on every list since November 2017. [F-C14, F-C11] Making it portable took years of work by many people; article 19.6 shows how that work is organised today.

#### 1.0

After 0.12 the numbers jumped: "The version number went directly from 0.12 to 0.95, as the follow-on to 0.12 was getting feature-full enough to deserve a number in the 0.90's." [F-L30] Version 0.95 came out on 7 March 1992. [F-L19] Version 0.96, in May 1992, could run the X Window System, ported by Orest Zborowski; Torvalds dates Linux's growth in importance from that port. [F-L23]

Version 1.0.0 came out on 14 March 1994, with 176,250 lines of code, about seventeen times the 10,239 lines of 0.01. As the number says, it was the first version considered fit for production use. [F-L11, F-L03] The 0.01 notes had promised as much: "This isn't yet the 'mother of all operating systems', and anyone who hoped for that will have to wait for the first real release (1.0)". [F-L15] By then nobody needed to download a kernel and a copy of MINIX to try Linux. They installed a distribution, a complete system assembled by someone else, which is the subject of article 2.5. Version 2.0 followed in June 1996, able to use more than one processor at once. [F-L25]

#### At your prompt

Four things from this story are on the machine in front of you.

**The kernel.** `uname -r` prints the release of the running kernel. The lab machine prints `6.1.0-59-686`: Linux 6.1, a long-term release still maintained in December 2026, built by Debian for 32-bit x86 processors. [F-C01] Lesson 1.3 explains each part of the number, and why the lab's Debian 13 runs a kernel from Debian 12.

**The system calls.** On this 32-bit machine `write` is system call 4, as in 0.01 and in 1971. [F-C15, F-U26] Chapter 17 shows them one by one with `strace`.

**The shell.** In 1991 the kernel ran `/bin/sh`, and that had to be bash. On Debian `/bin/sh` is a different shell, `dash`, while your login shell is still bash. Lesson 7.3 explains why a script's first line decides which one runs it.

**The licence.** Debian keeps the text of common licences in `/usr/share/common-licenses`. `GPL-2`, the kernel's licence, is there, and so is `GPL-3`, which the kernel never adopted.

> **Try it.**
>
> ```console
> learner@gull:~$ uname -r
> 6.1.0-59-686
> learner@gull:~$ readlink -f /bin/sh
> /usr/bin/dash
> learner@gull:~$ ls /usr/share/common-licenses
> [captured from snapshot core-start before publishing]
> ```

#### Check yourself

Three questions, unscored (specified below).

#### Sources

The list at the end of the published article, built from the fact ids in the text (specified below).

### Figures

| # | What | Built from | Notes |
|---|---|---|---|
| 1 | The 25 August 1991 post with its headers | The text in F-L01, F-L02, laid out as a Usenet message: monospace, headers in a muted colour, the PS set off | A typeset figure, not a screenshot. `alt` gives the subject line and says the full text follows in the article |
| 2 | Two processes and a timer | F-L27 | An illustration in the course style (media.md): a timeline of timer ticks; on each tick the processor switches between process A, printing `AAAA`, and process B, printing `BBBB`; the screen at the bottom fills with alternating runs. Silent loop of about 6 seconds, with a still for reduced motion |
| 3 | The top of `kernel/Makefile` in 0.01 | The file, lines 1 to 11, from the 0.01 archive (F-L03) | A code figure. Notes on line 2 ("FREAX") and on `gar`, `gas` and `gld` (GNU's archiver, assembler and linker). Caption gives the file's date, 17 September 1991 |
| 4 | The system call table, 1991 and 2026 | `include/linux/sys.h` in 0.01 (F-L36); `arch/x86/entry/syscalls/syscall_32.tbl` (F-C15) | Two columns, the first ten entries of each, aligned by number, with `read`, `write`, `open` and `close` highlighted in both. Caption: "61 of 0.01's 67 system calls keep their name and number on 32-bit x86 Linux in December 2026." |
| 5 | One `read`, two designs | F-L15, F-L16 | A diagram. Left, Linux: a process calls `read`; one arrow down into a single kernel box holding the system call table, file system, buffer cache and disk driver; one arrow back. Right, MINIX as Tanenbaum describes it: the process sends a message through the small kernel to the file system process; the file system sends a message to the disk driver task inside the kernel; replies come back as messages. Each message arrow is labelled; a counter shows the number of switches between processes on each side |
| 6 | The timeline, July 1991 to June 1996 | F-L26, F-L01, F-L03, F-L18, F-L30, F-L22, F-L16, F-L06, F-L19, F-L23, F-L11, F-L25 | The shared course timeline component (media.md), filtered to this article's cards: 3 July 1991 POSIX question; 25 August post; 17 September 0.01; 5 October 0.02; December 0.11; 5 January 1992 0.12; 29 January "LINUX is obsolete"; 1 February GPL; 7 March 0.95; May 0.96 and X; 14 March 1994 1.0; June 1996 2.0. Placed after the 1.0 section |

### How the text becomes MDX

The lesson file is `content/unix-history/linux-1991/lesson.mdx`. An article uses `<Article>` as its root instead of `<Lesson>`, has no `<Step>`s, and ends with the platform's "Done reading" button, which the author does not write. The opening and the first figure, exactly as they go in the file:

````mdx
<Article>

<Figure
  src="/media/linux/2-4/first-post.svg"
  alt="Linus Torvalds's post of 25 August 1991 to comp.os.minix, subject 'What would you like to see most in minix?'. The full text is quoted in the article."
  caption="The post, from Torvalds's own 1992 copy of it."
  credit="https://www.cs.cmu.edu/~awb/linux.history.html"
  width={1200}
  height={1040}
  plate
/>

On 25 August 1991 a student at the University of Helsinki sent this message to comp.os.minix, a Usenet discussion group for users of MINIX, a small Unix-like system written for teaching. {/* F-L01, F-L02 */} It is usually quoted for its modesty: "just a hobby, won't be big and professional like gnu".

## A 386 and a copy of MINIX

[...]

<Callout tone="note" title="Not a quarrel about copying">

Tanenbaum's objections were the design and the dependence on one processor. He never said Linux took MINIX code, and in 2004 he wrote: "to the best of my knowledge, Linus wrote the whole kernel himself". {/* F-L10 */}

</Callout>

[...]

<Callout tone="tip" title="Try it">

<Terminal snapshot="core-start" machines={["gull"]} collapsed />

```console
learner@gull:~$ uname -r
6.1.0-59-686
```

</Callout>

## Check yourself

<Quiz>

What did you need to build and run Linux 0.01?

<Option feedback="0.01 could not set itself up: there was no mkfs and no fdisk until 0.11.">A 386 PC and nothing else</Option>
<Option correct>A 386 PC with MINIX installed</Option>
<Option feedback="Linux contained no AT&T code and needed no Unix licence. That was the point of writing it.">A 386 PC and a Unix licence from AT&T</Option>

<Explain>

"Thus you currently need minix to bootstrap the system." 0.11, in December 1991, was the first version that could set itself up. {/* F-L15, F-L30 */}

</Explain>

</Quiz>

<Sources ids={["F-L01", "F-L02", "F-L03", "..."]} />

</Article>
````

In an article, `<Quiz>` is never scored and never blocks the page. `<Terminal collapsed>` shows a button, "Open a terminal", that starts the machine only when pressed, so a reader who does not want it pays nothing. `<Sources>` renders the list of sources from facts.md: each id's source and link, in the order of first use. `<Article>`, `<Terminal collapsed>` and `<Sources>` are among the components proposed in media.md.

### Check yourself (unscored)

1. **What did you need to build and run Linux 0.01?** A 386 PC and nothing else (the wrong answer people give: they assume Linux was a complete system from the start; there was no `mkfs` and no `fdisk` until 0.11). **A 386 PC with MINIX installed** (right: "you currently need minix to bootstrap the system"). A 386 PC and a Unix licence from AT&T (confuses Linux with Unix; Linux had no AT&T code).
2. **Why did Linux move to the GPL in 1992?** The Free Software Foundation required it before GNU tools could be used (wrong: GNU's tools ran on Linux before the change, under their own licences). **People wanted to charge for copies, and Torvalds agreed, on condition that the source stays free** (right). It had always been under the GPL (the myth; 0.01 forbade any fee).
3. **What was Tanenbaum's main objection in "LINUX is obsolete"?** That Linux copied MINIX's code (the myth; he said the opposite in 2004). **That it was a monolithic kernel tied to one processor family** (right). That it was not free (wrong: MINIX was the one that was sold).

### Sources

The published list, in order of first use. Each entry is the fact id, its source and its link, as in facts.md.

- F-L01, F-L02: Torvalds's post of 25 August 1991; Google Groups archive of comp.os.minix; Torvalds, "LINUX's History" (31 July 1992).
- F-L20: Wikipedia, "Linus Torvalds"; "Linux kernel".
- F-L17, F-L08, F-L16, F-L32: the "LINUX is obsolete" thread, as reproduced in *Open Sources* (O'Reilly, 1999), appendix A.
- F-L31: Wikipedia, "History of Linux".
- F-L15, F-L04, F-L05: Linux 0.01 release notes (RELNOTES-0.01), kernel.org.
- F-L09, F-L10: Tanenbaum, "Some Notes on the 'Who Wrote Linux' Kerfuffle" (2004).
- F-L33: Tanenbaum, "An Open Letter to Intel" (2017).
- F-L26, F-L27, F-L28, F-L29, F-L30, F-L34, F-L18: Torvalds, "LINUX's History" (31 July 1992), with his posts of 3 July, 26 August and 5 October 1991 and 19 December 1991, and his reply of 5 May 1992.
- F-L07: Wikipedia, "History of Linux", citing Torvalds, *Just for Fun* (2001).
- F-L03, F-L36: the Linux 0.01 source archive, kernel.org.
- F-C15: `arch/x86/entry/syscalls/syscall_32.tbl` and `syscall_64.tbl` in the kernel source, read on 26 December 2026.
- F-U26: the First Edition manual page for `write` (3 November 1971), The Unix Tree.
- F-L22, F-L06: Linux 0.12 release notes (RELNOTES-0.12), kernel.org.
- F-G05, F-L24: Wikipedia, "GNU General Public License"; "Linux kernel".
- F-L21, F-L35: the kernel's licensing rules and `LICENSES/exceptions/Linux-syscall-note`.
- F-L19, F-L23, F-L11, F-L25: Wikipedia, "Linux kernel"; "Linux kernel version history"; "History of Linux".
- F-C01, F-C11, F-C14: kernel.org releases; TOP500 statistics; StatCounter, all checked in December 2026.

### Notes for the writer

- **Length.** The text above is about 3,200 words, counting the table and the figure captions. Keep it within 2,900 to 3,300 when it becomes MDX; if a section grows, cut from "1.0", not from the debate.
- **Quotes.** Every quotation was checked against the source named in its fact. Keep Torvalds's spellings ("distibute", "protable", "developement") exactly; where the article shows one, say once that the spelling is his.
- **Fairness.** The debate section gives each side at least one strong argument and one sharp remark in its own words. Do not add a verdict. The final paragraph of that section says what became of each claim and leaves the question open where it is open.
- **Times.** Usenet times are GMT as the headers give them. Do not convert them to Helsinki time.
- **The Try it box.** Copy all three outputs from snapshot `core-start` before publishing. `6.1.0-59-686` is measured (lab-environment.md); the other two are expected, not yet captured.
- **Photographs.** None are needed. If the owner wants one, media.md lists a photograph of an Intel 80386 processor for the section "A 386 and a copy of MINIX".
