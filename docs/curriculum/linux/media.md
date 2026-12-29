# Foundations of Linux: media

Everything the Linux course shows besides text and transcripts: the illustration style, the fifteen videos with their shot lists, photographs with their sources, figures made from documents, and the interactive components. The plan says where each is used (course-plan.md sections 6 and 7.4); this file says what each is.

Read [guidelines.md](guidelines.md) section 10 first. Two rules from it govern everything here:

- **Terminals are text, never pictures.** Output is shown as a `console` transcript copied from the lab machine. No screenshot of a terminal appears in the course.
- **Every picture has a job.** A figure, video or interactive is there because it shows something the text and the terminal cannot: a mechanism in motion, a structure too big to list, a document as it was. Decoration is cut.

---

## 1. Illustration style: the machine room

The site's design system ([docs/authoring/design-system.md](../../authoring/design-system.md), "Illustration") is the law here too. Pictures are **scenes, not diagrams**: a tinted backdrop, a few solid, friendly objects, one light from the top of the screen, a strip of each object's near side in its edge colour, a short hard shadow, no outlines, no grid paper, no gradients. Earlier robotics drawings in a CAD style were rejected; Linux drawings must not drift into boxes-and-arrows either.

The robotics course has its practice arena. The Linux course has a **machine room**, seen from slightly above, built from these objects. Draw nothing that is not on this list without adding it here first.

| Thing | How it is drawn | Colour |
|---|---|---|
| Backdrop | The stage tint, flat | `--stage` |
| The kernel | A wide navy slab across the lower part of the scene, its near side showing. Everything the kernel does happens on or inside it. Its top edge is the boundary between user space and kernel space | `--wall`, `--wall-edge` |
| A process | A rounded block standing on the slab, with a name plate showing the command and PID in monospace (`cat 1042`). The process the learner is studying is blue; others are white | `--accent` / `--surface`, edge colours |
| A replaceable program | A sliding name and a matching strip of memory tiles above the block. The PID sits on the fixed half of the plate. A sleeping process turns white and shows a pause mark | Violet for the memory view, ink for the plate |
| A zombie | A recessed process table entry in the slab. The PID stays with the entry until the parent takes the exit status token | `--wall-edge`, green for status 0 |
| A system call | A token carried down through a hatch in the slab and back up with a result written on it | orange going down (a request), green or red coming back (result or error) |
| The processor at a system call | A fixed mode switch above a shutter in the slab. Four register drawers slide together through it. The call token fits the first drawer. A keyed seat marks the entry chosen by the kernel | blue for user mode, ink for kernel mode, yellow for the shutter |
| The system call table | Numbered rows recessed into the slab. A yellow strip picks out the call by number | ink, yellow |
| A buffer and the page cache | A violet strip on the process and a matching recess in the slab. Each cyan tile carries one byte. A copy moves between the two strips, clear of the registers | violet, ink, cyan |
| A file descriptor | A numbered tab on the side of a process (0, 1, 2 always present), with a cord running to what it refers to | ink tabs, cyan cords |
| A file | A white card with a folded corner, its name on a separate small label (names are not part of the file: 3.3) | `--surface` |
| An inode | A tag on the card with its number and link count | `--mark` |
| A directory | A folder holding name labels, each label tied by a cord to a card | `--crate` tones |
| A pipe | A short tube between two processes, filling with cyan beads as data waits in it | cyan |
| A disk | A low cylinder (a drive) with its blocks as tiles on top; partitions as coloured bands | `--crate` tones, chapter colour for bands |
| An open disk | The same drive widened to show the filesystem's books, journal and block sockets together. The books have a spine and the journal has rings | `--crate` tones, blue covers |
| A journal entry | A white name label paired with a yellow inode size tag. A green seal with a tick marks a commit. Replay carries the pair into the books | `--surface`, `--mark`, green |
| File contents | A batch of cyan tiles with short ink lines. Matching seats in kernel memory and on the open disk show where the bytes are | cyan, ink |
| Virtual memory | A strip of numbered pages above a process. A separate pair of counters shows its address space and the part in RAM | violet for the process's view, ink counters |
| A page table | One row per page, with a seat for a frame number and a mark for write access. A cord joins a filled seat to a frame. Two tables can face the same bank | white rows, violet page numbers, cyan cords, yellow for the selected row |
| A page frame | A numbered case in RAM. The number stays put when the kernel copies the contents into a free case | ink case, cyan contents, green for the completed write |
| The processor at a page fault | The same switch and shutter as at a system call. A pause mark holds the write above the shutter while the fault passes through. The same instruction runs again after repair | yellow for a fault, green for a retry, red only for an error |
| A machine (`gull`, `desk`, the router) | A vented server case with a name plate, address and receive lamp | `--surface` with edge, blue for the sender |
| Firmware | A notched chip with two rows of pins. Its face lights up when the processor runs it | ink, crate pins, blue plate |
| A disk driver | A keyed tile that fits a recess in the kernel slab. The disk and the initramfs hold identical copies | cyan, ink recess |
| Boot units | Name plates in parallel rows beside process 1. Each plate gets a tick when the unit starts | white, green for success |
| The network | A track on the table with a socket for each machine. A router has a separate socket for each network | ink track, cyan sockets |
| An encrypted connection | A cutaway sleeve closes over the track, with a collar at each end. We can see the messages inside | cyan |
| A key pair | Matching bars on a fixed private plate and a portable public card. A host key has a different pattern | ink and cyan |
| A TLS key share | A short cyan plate named for its sender. Each end keeps its own dark private part. Matching secret plates appear locally, never on the track | cyan, ink |
| A TLS message | A ticket with the message name and byte count. The two hellos ride on the bare track. Later tickets travel inside the sleeve, opaque from outside | white, cyan, ink |
| A certificate | A folded card with the name, public plate, expiry date, issuer and issuer's stamp. Check it against a key already filed on the client | white, cyan, orange stamp |
| A handshake transcript | A yellow tag listing the messages so far. The signature ticket fits its tabs at both ends | yellow, orange stamp |
| Round trips | A strip of paired outward and return runs. The request ticket sits just after the last return | ink, cyan, orange |
| A signature | A ticket bearing the signer's stamped pattern. Its notches fit the tabs on the data it signs, not those of a different session | white, orange stamp, yellow session tag |
| Login | Two shutters on the server open onto the account name only after the signature passes | ink, green for entry, red for refusal |
| A routing table | Two lines recessed into the kernel slab. A yellow strip picks out the matching route | `--wall`, `--mark` |
| Netfilter hooks | Fixed name plates with a bent hook above the packet track in the kernel. A switch selects local delivery or forwarding | cyan, yellow at the selected hook |
| An input chain | A hanging sheet with numbered rules. A yellow strip moves down it. The policy sits separately in the slab, without a number | white, green for acceptance, red for a drop |
| A tracked packet | A green parcel with addresses, ports and TCP flags in place of the hop counter. A matching entry sits in the kernel's connection table. A clock on an empty track means the sender is still waiting | green, ink, cyan |
| ARP | A question ticket for every neighbour, a single reply ticket with the hardware address | cyan, ink |
| A parcel | A green IP packet sits in the recess of an orange Ethernet frame. The packet carries the destination IP address and a time to live counter. The frame carries the next machine's MAC address | green and orange as in `<WireView>` |
| A signal | A small flag thrown at a process | orange |
| A namespace | A table recessed into the kernel with a raised tab. Follow the cord from the process to the table the kernel reads. Two PID tables can have an entry for the same process | violet tab, cyan cord, blue for the same process in both lists |
| A network interface | A name plate with contacts and a socket. A veth pair has a plate at each end of a cord. A bridge uses the network track | white, crate contacts, cyan cord |
| A control group | A separate bank of stops on the kernel slab. A stop marks the limit, a short fill the amount in use | yellow stops, cyan fill |
| A virtual machine | A process on a second kernel slab standing on a row of imitation hardware with chip pins | white process, navy slab, crate pins |

**Colour means what it means in the rest of the site:** blue is the thing you are studying or controlling; cyan is data in motion and sensing; orange is a request or a command (system calls, signals, packets being sent); violet is a view or an estimate (virtual addresses, a container's view); green is success; red is an error or a refusal (`EACCES`, a dropped packet); yellow marks a goal; ink is structure.

**Words in scenes.** Real names (`/etc/hostname`, `read`, `eth0`, PIDs) are set in the site's monospace on their objects. Explanations go in the caption or the text, never floating over the scene. Each scene has a title strip, as stages do.

**Both themes.** Every illustration is checked in light and dark mode. Diagrams with a white background take `plate`.

**Where they live.** `public/media/linux/<chapter>-<item>/<name>.svg`, drawn as SVG with the site's tokens so that dark mode works. Scenes that recur (the slab with processes, the two machines on a table) are built once as React components in `src/components/linux/` and reused by figures, interactives and videos.

---

## 2. Videos

Fifteen explainers, **silent, with captions on screen**, 45 to 90 seconds each, made only where motion explains a mechanism that a still cannot (course-plan.md section 7.4). They are produced in the `video/` project like the robotics videos, in the machine-room style, and rendered to `public/media/video/linux-<slug>.mp4` with a poster at `public/media/video/linux-<slug>.jpg`. Each lesson that has one places it with `<Video src poster caption label />` at the step given below, and keeps a still or an interactive that teaches the same thing without the video.

**Rules for every video.**

- **One idea, start to finish.** The first caption says what the video will show; the last says what to remember.
- **Captions** are short sentences in the course's voice, at most two lines, on screen for at least 2.5 seconds plus 0.3 seconds a word. They sit in a band at the bottom of the frame, never over the action.
- **Real names and numbers** only: the commands, paths, PIDs and system call names are those of the lab machine in the item's snapshot. Dates and claims in history videos come from facts.md and carry their ids in the shot list.
- **Pace.** One movement at a time. Hold the end of each movement for a second before the next begins. Nothing moves that the caption is not talking about.
- **Reduced motion.** The player shows the poster and a "Play" button instead of autoplaying; looping clips do not loop.
- **Length** is the target given; a video may run 10 seconds shorter, never longer.

### V1 `keypress`: A keypress, end to end (1.2, step 4, 75 s)

**Why a video.** The echo is the point: the character appears before the program has read it. Only timing shows that.

**Accuracy.** The kernel echoes and edits a line only while the terminal is in canonical mode, as it is when `cat` reads. At its own prompt bash (through its readline library) switches canonical mode and echo off, reads every key itself and draws it itself. The first version of this shot list had the kernel echoing at the bash prompt, which is wrong; the video shows both cases.

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 7 | The terminal shows `learner@gull:~$ cat` and an empty line under it. `cat`, a block on the slab, is asleep in `read(0)`. A key goes down: `h`. One byte, `0x68`, leaves the terminal | "cat is waiting for input. You press h. The terminal sends one byte." |
| 2 | 7 to 17 | The byte travels down a cable to `ttyS0` in the kernel slab, then into a box labelled "line discipline". A copy goes straight back up the cable and `h` appears on screen | "The kernel's line discipline echoes it. cat has not seen it yet." |
| 3 | 17 to 27 | `u`, then Backspace, then `i`: `u` enters the line discipline's buffer, is removed there, and `i` takes its place | "The line waits in the kernel. Backspace edits it there." |
| 4 | 27 to 36 | Enter: the whole line `hi\n` moves up a hatch to `cat`, which wakes | "Enter releases the line. cat wakes and reads hi." |
| 5 | 36 to 45 | `cat` writes to descriptor 1, which leads to the same `ttyS0`; `hi` travels up the cable and appears a second time | "cat writes it to the same terminal, so it appears twice." |
| 6 | 45 to 56 | `Ctrl+C` sends `0x03`; the line discipline does not pass it on but throws an orange flag, `SIGINT`, at `cat`, which ends. The prompt returns | "Ctrl+C never reaches the program. The line discipline turns it into the signal SIGINT." |
| 7 | 56 to 69 | bash now reads. It flips a switch on the line discipline: "echo off, line editing off". `l` goes straight through to bash, and bash sends it back to the screen | "At its prompt, bash switches this off. It reads each key itself and draws it itself." |
| 8 | 69 to 75 | Hold, with a second cable labelled `/dev/pts/0` (an SSH session) joining the same kind of box | "That is how Tab and the arrow keys work." |

**Fallback.** `<KeyPath>` (section 5.2), the same path stepped through by the learner, byte by byte, in both modes.

### V2 `family-tree`: Fifty years of Unix and Linux (2.5, opening, 90 s)

**Why a video.** A family tree is about time: branches appear, merge in ideas, and die. A static tree of this size is unreadable on a phone.

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 8 | A time axis along the bottom, 1969 to 2026. One shoot at 1969: "Unix, PDP-7" | "1969: Unix starts at Bell Labs, on a PDP-7." [F-U03] |
| 2 | 8 to 20 | The trunk grows: First Edition (1971), rewritten in C (1973), Sixth Edition (1975), Seventh Edition (1979) | "It is rewritten in C in 1973, so it can move to new machines." [F-U15] |
| 3 | 20 to 34 | A branch leaves for Berkeley: BSD (1978), growing `vi`, `csh` and TCP/IP; AT&T's own branch becomes System V (1983); commercial Unixes sprout from both | "Universities get the source. Berkeley's branch, BSD, adds networking. AT&T sells System V." [F-U22, F-U27, F-U28] |
| 4 | 34 to 46 | A separate seed, not connected to the trunk: GNU (1983), drawn as a ring of tools around an empty centre. Another: MINIX (1987) | "1983: GNU sets out to write a free Unix from scratch. No Unix code, the same ideas." [F-G01, F-L09] |
| 5 | 46 to 58 | 1991: Linux appears in the empty centre of the GNU ring. The two together grow a new trunk. 1993: BSD's free branches, FreeBSD and NetBSD | "1991: a kernel, Linux, fills the gap. GNU plus Linux is a complete free system." [F-L01, F-L04, F-U30] |
| 6 | 58 to 74 | Distributions grow from the Linux trunk: SLS (1992), then Slackware and Debian (1993), Red Hat; Ubuntu from Debian (2004); Android from the Linux kernel (2008). On the BSD branch, Mac OS X (2001), from BSD and NeXTSTEP | "Distributions package it all. Ubuntu grows from Debian. Android runs on the Linux kernel." [F-D01, F-D02, F-D06, F-D07, F-D10, F-L38, F-U31] |
| 7 | 74 to 90 | The tree dims except one path: Unix's ideas → GNU and Linux → Debian → Debian 13 on Linux 6.1, ending at a small server case labelled `gull` | "The machine in your browser is on this branch: Debian 13 on a Linux kernel." [F-C05] |

**Fallback.** `<FamilyTree>` (section 5.2), the same tree, zoomable, each node a dated card with its fact id. Photograph P17 (the Linux distribution timeline) is linked as further reading.

### V3 `unix-spreads`: How Unix spread (2.2, step 2, 75 s)

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 10 | Bell Labs as a building; a court document stamped 1956 hangs over AT&T's door | "AT&T may not sell computer products: a 1956 court decree says so." [F-U22] |
| 2 | 10 to 24 | Tapes leave Bell Labs by post for universities; each arrives at a campus with a PDP-11 | "So Bell Labs ships Unix to universities for the cost of the tapes, source code included." [F-U22] |
| 3 | 24 to 40 | Berkeley's campus: tapes come back out with additions stacked on them: `vi`, the C shell, TCP/IP | "Berkeley adds its own programs and, paid by DARPA, networking. BSD tapes go out too." [F-U27] |
| 4 | 40 to 52 | The Bell System is broken up; the court document is torn; AT&T puts System V on sale with a price tag | "The antitrust case is settled and the Bell System broken up. AT&T may now sell Unix, and does: System V." [F-U22, F-U28] |
| 5 | 52 to 66 | Berkeley rewrites files one by one to remove AT&T code; a free tape goes out (1991); a company sells it; a lawsuit lands (1992) | "Berkeley rewrites AT&T's code out of BSD. In 1992 AT&T's Unix company sues." [F-U29] |
| 6 | 66 to 75 | The lawsuit settles (1994); free BSD resumes. Beside it, a small 1991 seedling labelled Linux has grown in the meantime | "The case settles in 1994. In the meantime, Linux had grown." [F-U29, F-L10] |

**Fallback.** A still of the final frame with the dates as a list, and the timeline cards.

### V4 `inodes`: Names, inodes and blocks (3.3, step 5, 70 s)

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 10 | A directory (folder) holds the label `report.csv`, tied by a cord to a card with an inode tag `131379, links 1`; the card points to block tiles on the disk | "A name is a label in a directory. It points to an inode, which points to the data." |
| 2 | 10 to 22 | `ln report.csv backup.csv`: a second label appears, tied to the same card; the tag turns to `links 2` | "ln adds a second name for the same inode. Nothing is copied." |
| 3 | 22 to 32 | `ln -s report.csv latest.csv`: a third label tied to a small card of its own that holds the text `report.csv` | "A symbolic link is a separate small file holding a path." |
| 4 | 32 to 44 | `rm report.csv`: the first label goes; the tag says `links 1`; `backup.csv` still reaches the data; `latest.csv` now points at nothing and turns red | "rm removes a name. The data stays while another name refers to it. The symbolic link breaks." |
| 5 | 44 to 58 | A process opens `backup.csv` (a cord from descriptor 3 to the card). `rm backup.csv`: the last label goes, `links 0`, but the card stays, held by the process's cord | "With no names left, a file still lives while a process has it open." |
| 6 | 58 to 70 | The process closes descriptor 3; the card and its blocks fade back into free space | "The space comes back only when the last name and the last open descriptor are gone. Chapter 10 meets this on a full disk." |

**Fallback.** `<InodeView>` (section 5.2) on the learner's own files.

### V5 `pipeline`: A pipeline running (4.3, step 3, 70 s)

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 10 | The command `grep gale 2026-12-08.csv \| cut -d, -f1 \| head -n 3` above three process blocks, all appearing at the same moment | "The shell starts every stage at once, connected by pipes." |
| 2 | 10 to 24 | `grep` reads the file and drops matching lines as cyan beads into the first tube; `cut` takes them out and drops shorter beads into the second | "Each stage reads its standard input and writes its standard output. Data flows while all three run." |
| 3 | 24 to 38 | A variation: `cut` stalls; the first tube fills to its mark; `grep` stops, asleep, until there is room | "A pipe holds 64 KiB. When it is full, the writer waits." |
| 4 | 38 to 54 | `head` takes three beads, prints them, and exits; its end of the tube closes | "head has what it needs and exits, closing its end of the pipe." |
| 5 | 54 to 70 | `cut` writes into a closed tube: an orange flag, `SIGPIPE`, hits it and it stops; then the same reaches `grep` | "Writing to a pipe nobody reads raises SIGPIPE. The whole pipeline stops early, without reading the rest of the file." |

**Fallback.** `<PipelineView>` (section 5.2), which runs the learner's own pipeline with counters on each pipe.

### V6 `fork-exec`: fork and exec (6.1, step 4, 60 s)

[Film](../../../public/media/video/linux-fork-exec.mp4) | [Poster](../../../public/media/video/linux-fork-exec.jpg) | [Captions](../../../video/src/videos/linux-fork-exec/captions.json)

On the course machine the C library implements `fork` with `clone`. The trace shows `wait4` starting before `execve("/usr/bin/ls", ...)` and returning 709 after `exit_group(0)`. The film calls them `fork`, `wait` and `exec` and stretches the brief interval before the parent collects the status.

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 6 | Type `ls /etc/station` at the prompt. `bash 526` has descriptors 0, 1 and 2 connected to `/dev/ttyS0` | "How can bash run ls without replacing itself?" |
| 2 | 6 to 11 | An orange `fork` token drops into the kernel. `bash 709` slides out from behind `bash 526` | "fork copies bash. The child gets PID 709." |
| 3 | 11 to 17 | The two violet memory strips match. Three cords run from the child's tabs to the same terminal | "The child starts with the same memory and open file descriptors." |
| 4 | 17 to 23 | Green results sit under the two blocks: `fork = 709` on the left, `fork = 0` on the right | "fork returns 709 to the parent and 0 to the child." |
| 5 | 23 to 28 | The parent sends down `wait`, turns white and shows a pause mark and `Sleeping` | "The parent sleeps in wait." |
| 6 | 28 to 34 | The child sends down `exec`. Its memory tiles and the program half of its plate roll together to reveal `ls` | "In the child, exec replaces bash with ls." |
| 7 | 34 to 39 | Hold on the fixed 709 and the three connected tabs | "The PID and open descriptors stay the same." |
| 8 | 39 to 44 | A cyan pulse travels along cord 1. The terminal prints `api.d  station.conf` | "ls writes to the terminal through descriptor 1." |
| 9 | 44 to 49 | The child's cords retract. Its block sinks into the slab, leaving a green `status 0` token | "ls exits with status 0." |
| 10 | 49 to 54 | The recess around the token identifies the remaining entry as `Zombie 709` | "The remaining process table entry is a zombie." |
| 11 | 54 to 60 | The parent wakes and takes the token. The empty entry disappears, then the prompt and cursor return | "bash collects the status. The entry disappears. Your prompt returns." |

**Fallback.** `<ProcessTree>` (section 5.2), live, while the learner runs commands in a second session.

### V7 `desk-to-gull`: A request from `desk` to `gull` (11.1, step 5, 80 s)

[Film](../../../public/media/video/linux-desk-to-gull.mp4) | [Poster](../../../public/media/video/linux-desk-to-gull.jpg) | [Captions](../../../video/src/videos/linux-desk-to-gull/captions.json)

Follow the first packet for port 80, not a successful HTTP exchange. The names have already been resolved and `desk` needs to learn both neighbours' hardware addresses. The two labels show destinations. The lab does not expose the hardware address beyond `gw`, so the new label says "next hop". The TCP handshake belongs to 11.3 and 11.4.

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 5 | Type `curl http://gull/`. The track between `desk`, `gw` and `gull` is empty | "How does desk reach port 80 on gull?" |
| 2 | 5 to 11 | Highlight `10.20.0.0/24 dev eth0` for `10.20.0.2`. The slab reads "On eth0, no router" | "First, desk checks its routing table. It can reach gull directly." |
| 3 | 11 to 17 | A cyan question reaches both neighbours. Both lamps light | "ARP asks everyone on the local network: who has 10.20.0.2?" |
| 4 | 17 to 23.5 | One ticket travels back from `gull`: `10.20.0.2 is at 00:22:15:6e:7a:d4` | "Only gull replies with its hardware address, also called a MAC address." |
| 5 | 23.5 to 29 | Beside `desk` and its `eth0` plate, lower the green packet into the orange recess | "desk puts the IP packet inside an Ethernet frame." |
| 6 | 29 to 35 | Both labels say `gull`. The frame crosses the shared track and only the lamp on `gull` lights | "Both addresses point to gull. The frame goes straight there." |
| 7 | 35 to 40 | Type `curl http://outside.test/`. The router joins two separate tracks | "What if the destination is outside.test?" |
| 8 | 40 to 46 | Highlight `default via 10.20.0.1 dev eth0` for `192.0.2.10` | "This time the default route picks the router." |
| 9 | 46 to 52 | Back on the local track, ARP asks for `10.20.0.1`. Only `gw` replies, with `02:00:0a:14:00:01` | "Now desk needs the router's MAC address." |
| 10 | 52 to 58 | Stop under `gw`. Its MAC address is on the orange frame, `outside.test` and `192.0.2.10` on the green packet | "The frame goes to the router. The packet is for outside.test." |
| 11 | 58 to 63 | Slide the orange frame away. Leave the green packet in place | "The router removes the Ethernet frame." |
| 12 | 63 to 68 | Only the counter rolls, from 64 to 63 | "Time to live (TTL) drops by one." |
| 13 | 68 to 74 | Fit a fresh frame marked "next hop" around the packet and send it along the second track | "A new frame carries the packet to the next hop." |
| 14 | 74 to 80 | Compare both frames side by side. Both packets still say `192.0.2.10` | "IP names the destination. MAC changes at each hop." |

**Fallback.** `<RouteTable>` and `<WireView>` (section 5.2) on the learner's own capture.

### V8 `public-key-login`: Logging in with a key (12.2, step 3, 75 s)

[Film](../../../public/media/video/linux-public-key-login.mp4) | [Poster](../../../public/media/video/linux-public-key-login.jpg) | [Captions](../../../video/src/videos/linux-public-key-login/captions.json)

Two signatures do different jobs. During key exchange, `gull` signs the exchange hash with its host private key. `desk` already has the corresponding public key in `known_hosts`. The first exchange hash becomes the session identifier. Later `desk` signs that identifier together with the login request, including the username and public key. The film shows the optional key offer first. When `desk` sends the signed request, we follow just the signature.

The two short identifiers are invented. The tabs and the number on the stamp show which session the signature belongs to. They are not fields read out of a signature. The last scene assumes `stranger` already has a copy, not that anyone can read the messages on the encrypted track.

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 5.5 | Type `ssh gull` on `desk` (`10.20.0.3`). The private plate stays under its case throughout | "How can you log in without sending your private key?" |
| 2 | 5.5 to 10.5 | Go back to setup. The cyan card slides out below the private plate. Show `~/.ssh/id_ed25519`, `~/.ssh/id_ed25519.pub` and the public key text | "First, you make a key pair on desk." |
| 3 | 10.5 to 16 | Slide a duplicate into `~/.ssh/authorized_keys` on `gull` (`10.20.0.2`). Both originals stay on `desk` | "You copy the public key to gull once." |
| 4 | 16 to 22.5 | At login the host signature travels towards `desk`. Check its distinct pattern against the key in `~/.ssh/known_hosts` | "Is this gull? desk checks the signature using the host key in known_hosts." |
| 5 | 22.5 to 28.5 | A sleeve covers the track. Matching yellow tags at both ends read `9c41 e0…` | "SSH encrypts the connection. Both ends get the same session identifier." |
| 6 | 28.5 to 33.5 | An orange tray carries `learner` and the public card through the sleeve | "desk sends the username and public key." |
| 7 | 33.5 to 38.5 | Highlight the stored card beside the offered one | "gull finds that key in learner's authorized_keys." |
| 8 | 38.5 to 45 | On `desk` the `learner` ticket rises to fit the three tabs. An orange stamp appears below the fixed private plate | "The private key signs a request containing the session identifier and username." |
| 9 | 45 to 50 | The stamped ticket marked `9c41 e0…` crosses the track | "desk sends the signature, not the private key." |
| 10 | 50 to 55 | Below the public card on `gull` the ticket fits all three tabs. A green tick appears | "gull checks the signature with your public key." |
| 11 | 55 to 61 | The shutters open on `learner`. Show the `Accepted publickey` entry from the log on `gull` | "It matches. That proves you hold the private key. You're in." |
| 12 | 61 to 66 | A new sleeve joins `stranger` and `gull`. Both tags now read `2f7b 83…` and have two tabs | "A stranger connects and gets a fresh identifier." |
| 13 | 66 to 70 | The same three-notched ticket travels from `stranger` to `gull`. It still reads `9c41 e0…` | "They send your old signature." |
| 14 | 70 to 75 | The ticket tips away from the new tabs. A red cross appears and the case reads "Refused" | "The signature doesn't fit the new identifier." |

**Fallback.** A two-panel still and the step's own `<Order>` question on the sequence.

### V9 `tls13`: The TLS 1.3 handshake (13.3, step 4, 104 s)

[Film](../../../public/media/video/linux-tls-handshake.mp4) | [Poster](../../../public/media/video/linux-tls-handshake.jpg) | [Captions](../../../video/src/videos/linux-tls-handshake/captions.json)

This is a first visit, with TCP already open. The two hellos are readable in this capture. The shared secret never travels. The handshake keys derived from it protect the rest of the server's reply, including the certificate. The signing key on `gull` proves identity, not secrecy. Station CA is not on the network path: `desk` already trusts its public key.

The counts are handshake message lengths from the lab, not packet sizes. The film slows down one server reply to show its parts. The tabs stand for this particular handshake transcript. `CertificateVerify` signs a context string and the transcript hash, not a list of message names. The two `Finished` messages authenticate the transcript up to their respective positions. The opaque blocks show differences in length and timing, not a packet trace.

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 5 | Type `curl https://gull.station.internal/` on `desk` (`10.20.0.3`). The track reaches `gull` (`10.20.0.2`) on port 443. Station CA's key is already in `/etc/ssl/certs` | "How does curl know it's talking to gull?" |
| 2 | 5 to 11 | `ClientHello` (1524 bytes) crosses the bare track in view of `stranger`. The name and share travel, the private plate stays | "Anyone listening can read the name and desk's key share." |
| 3 | 11 to 16 | `ServerHello` (1206 bytes) carries the other share back. The exchange is `X25519MLKEM768` | "gull replies with its own public key share." |
| 4 | 16 to 23 | Lay out the public shares at all three cases. Matching secret plates appear under `desk` and `gull`, one at a time | "Each side uses its private part and both shares to compute the same secret." |
| 5 | 23 to 28.5 | Under `stranger` there is no private part and no secret plate | "A listener can't compute the secret from both shares." |
| 6 | 28.5 to 33.5 | Close the sleeve between the two ends. Show `TLS_AES_256_GCM_SHA384` | "TLS now encrypts every message." |
| 7 | 33.5 to 40 | Inside the sleeve, `EncryptedExtensions` (2 bytes) and `Certificate` (431 bytes) travel to `desk` | "In the same reply, gull sends extensions, then its certificate." |
| 8 | 40 to 46.5 | Pick out the ECDSA P-256 public key on the card. Fit the ticket to the four messages so far and stamp it with the matching private plate | "gull signs the handshake so far with the private key matching its certificate." |
| 9 | 46.5 to 51.5 | The notched `CertificateVerify` ticket (75 bytes) travels to `desk`, followed by `Finished` (48 bytes) | "gull sends the signature, then Finished." |
| 10 | 51.5 to 58 | Compare the issuer's stamp with the ECDSA P-256 plate in `/etc/ssl/certs` on `desk`. A green tick appears | "desk checks the certificate's signature with the Station CA key it already trusts." |
| 11 | 58 to 63 | Compare `gull.station.internal` in the address with the highlighted name on the card | "Does the name match the address curl used?" |
| 12 | 63 to 67.5 | Compare the lab date, 5 January 2027, with the expiry date, 5 April 2027 | "Is the certificate still valid?" |
| 13 | 67.5 to 74 | On `desk`, fit the ticket to the same four messages. Check the stamp against the public key on the certificate | "desk uses the public key on the card to check gull's handshake signature." |
| 14 | 74 to 81 | A second card slides out, complete with the CA stamp. Compare the copy with the separate private plate and signed transcript on `gull` | "Anyone can copy the certificate. Only the private key holder can sign this handshake." |
| 15 | 81 to 86.5 | `Finished` (48 bytes) leads `GET /` through the sleeve to `gull` | "desk sends Finished, then the request." |
| 16 | 86.5 to 92.5 | From `stranger`, see the addresses and the name from `ClientHello`. Opaque blocks of different lengths pass at intervals | "A listener sees both addresses, the name, message sizes and times." |
| 17 | 92.5 to 97 | Hold on the outside of the sleeve. There is no cutaway here | "The certificate and page stay hidden." |
| 18 | 97 to 104 | Trace two returns for TLS 1.2 and one for TLS 1.3. Compare the positions of `GET /` | "Before the first request, TLS 1.2 needed two round trips. TLS 1.3 needs one." [F-A30] |

**Fallback.** `<TlsChain>` (section 5.2) on the learner's own certificates.

### V10 `netfilter`: A packet through netfilter (14.3, step 3, 98 s)

[Film](../../../public/media/video/linux-netfilter.mp4) | [Poster](../../../public/media/video/linux-netfilter.jpg) | [Captions](../../../video/src/videos/linux-netfilter/captions.json)

The hooks are fixed points in the kernel on `gull`. The sheet hanging from `input` is the administrator's chain. It shows the five rules used for the lab trace, not the full ruleset the learner writes later. The trace gives `continue` for the log rule and `drop` for the policy. An `accept` ends this chain, not necessarily all processing at the hook.

The `sshd` block marks its listening socket. The kernel answers the SYN, not the SSH process. The table shows the original direction of each connection. On the ACK the TCP entry reads `tcp ESTABLISHED src=10.20.0.3 dst=10.20.0.2 sport=45502 dport=22`. The name server's port is the destination of the question and the source of the answer.

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 5 | A TCP SYN crosses from `stranger` (`10.20.0.66:49152`) to `gull` (`10.20.0.2:22`) | "Who can reach port 22 on gull?" |
| 2 | 5 to 11.5 | Inside `gull`, the packet travels from `eth0` to `prerouting` | "Incoming packets pass fixed points called hooks. First comes prerouting." |
| 3 | 11.5 to 17.5 | At the fork the packet takes the local track to `input`. `sshd` waits beyond it | "For gull or passing through? Packets for gull reach input." |
| 4 | 17.5 to 23 | Hang five numbered rules above the unnumbered policy. Pick out the first line | "Your input rules run in order. The first decision wins." |
| 5 | 23 to 28.5 | `ct state established,related accept` finds a new connection. `iif "lo" accept` sees `eth0` | "New connection. It came from outside gull." |
| 6 | 28.5 to 33.5 | `ip saddr @trusted tcp dport 22 accept` compares the sender with the sole entry, `10.20.0.3` | "The trusted set contains only desk." |
| 7 | 33.5 to 38.5 | Compare the destination with `tcp dport { 80, 443 } accept` | "Port 22 matches neither 80 nor 443." |
| 8 | 38.5 to 44 | `log prefix "dropped: "` writes one entry. The packet stays put beside `Continue` | "The last rule logs the packet, then continues." |
| 9 | 44 to 49.5 | The strip leaves the sheet. `policy drop` turns red. The packet disappears into the slab | "No rule decided. The chain's policy drops the packet." |
| 10 | 49.5 to 54.5 | The clock runs. The track stays empty | "No reply. The stranger waits. sshd sees nothing." |
| 11 | 54.5 to 59 | A SYN from `desk` (`10.20.0.3:45502`) crosses to `gull:22` | "Now desk tries the same port." |
| 12 | 59 to 63.5 | The strip visits the same first two rules | "Another new connection, again through eth0." |
| 13 | 63.5 to 69 | This time the sender matches `@trusted`. Rule three turns green, the rest fade and the SYN reaches the listening socket | "Rule three lets desk reach sshd. The search stops." |
| 14 | 69 to 75 | A SYN with ACK returns to port `45502`. Show the two ends in the connection table | "gull replies. The kernel records both addresses and ports." |
| 15 | 75 to 80.5 | The ACK from `desk` matches the established connection. Only rule one lights up | "The next packet matches the entry. Rule one is enough." |
| 16 | 80.5 to 86 | A DNS question travels from `gull` to `10.20.0.1:53`. Show its table entry | "gull asks the name server. The kernel remembers." |
| 17 | 86 to 91.5 | The reply from `10.20.0.1:53` matches the question in reverse. Stop at rule one | "Rule one accepts the reply. No rule names port 53." |
| 18 | 91.5 to 98 | Pull back. The lower branch passes `forward`. The track from `output` joins it before `postrouting` | "Other hooks handle packets gull forwards or sends." |

**Fallback.** `<NetfilterPath>` (section 5.2) on the learner's own ruleset.

### V11 `system-call`: A system call (17.1, step 4, 98 s)

[Film](../../../public/media/video/linux-system-call.mp4) | [Poster](../../../public/media/video/linux-system-call.jpg) | [Captions](../../../video/src/videos/linux-system-call/captions.json)

On `gull` (Debian 13, 32-bit x86), the trace reads `read(3, "gull\n", 262144) = 5`. The last argument is the room available, not the file size. The film follows a cache hit. The cyan tiles show the first five bytes of the buffer, including one for the newline. Only the numbers and addresses in the drawers pass through the gate. The processor changes mode, not process.

Replay the same scene with a different pathname. `openat` is call 295, not the older `open` at 5. The drawers show `AT_FDCWD` (-100), the address of the path and `O_RDONLY | O_LARGEFILE` (32768). The owner is `root`, the group is `shadow` and the mode is `0640`. The kernel returns `-13`; only the C library turns that into a return value of `-1` and `errno` 13.

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 5 | `learner@gull:~$ cat /etc/hostname`. Follow tab 3 on `cat 1042` to the open file | "How does cat read a file on gull?" |
| 2 | 5 to 12 | Direct access stops at the shutter above the disk. The processor stays in user mode | "In user mode, the processor blocks direct disk access. cat must ask the kernel." |
| 3 | 12 to 17 | Show `read(3, buf, 262144)` and the empty violet buffer | "cat calls read. Descriptor 3 is already open." |
| 4 | 17 to 23.5 | Put an orange 3 in `eax`. The three argument drawers are empty | "The C library fills the processor's registers. Call number 3 means read." [F-C15] |
| 5 | 23.5 to 29.5 | Match `ebx` to tab 3, `ecx` to `buf` and `edx` to 262144, one at a time | "The arguments give the descriptor, buffer address and space in bytes." |
| 6 | 29.5 to 35 | Open the shutter, lower the register drawers together and switch modes | "One special instruction switches the processor to kernel mode." |
| 7 | 35 to 41 | Pick out the fixed seat that fits the drawers. The PID stays put | "The kernel chooses the entry address. Same processor, same process." |
| 8 | 41 to 46.5 | Highlight `3 read` among `1 exit`, `2 fork`, `4 write`, `5 open` and `6 close` | "Entry 3 in the system call table selects read." [F-C15] |
| 9 | 46.5 to 53 | Tick the open file first, then the buffer on `cat` | "Can cat read from descriptor 3? Can the kernel write to its buffer?" |
| 10 | 53 to 59.5 | A copy of `gull\n` rises into the buffer beside the gate. The original stays in memory | "The kernel copies five bytes from the page cache. No disk access." |
| 11 | 59.5 to 65 | Replace the orange 3 in `eax` with a green 5. Raise the drawers | "The processor returns to user mode with 5 in eax." |
| 12 | 65 to 70 | Complete the function call with `= 5` and resume on the user side | "read returns 5. cat runs the next instruction." |
| 13 | 70 to 76 | `cat /etc/shadow`. Take `openat`, number 295, through the same shutter | "Now learner tries cat on /etc/shadow. The call is openat." |
| 14 | 76 to 81.5 | Show `root shadow 0640`. Mark the last zero and refuse access | "The kernel checks owner and mode. No access for learner." |
| 15 | 81.5 to 86.5 | The first drawer returns with a red `-13` | "The kernel returns -13 in eax." |
| 16 | 86.5 to 92.5 | Separate the two values in user space. `cat` prints `cat: /etc/shadow: Permission denied` | "The C library returns -1 and sets errno to 13 (EACCES)." |
| 17 | 92.5 to 98 | One hatch above `read`, `connect`, `fork` and `nanosleep` | "System calls let programs reach beyond their own memory." |

**Fallback.** A five-panel still, and strace on `cat` in the same lesson.

### V12 `page-fault`: A page fault, then copy-on-write (18.1, step 5, 108 s)

[Film](../../../public/media/video/linux-page-fault.mp4) | [Poster](../../../public/media/video/linux-page-fault.jpg) | [Captions](../../../video/src/videos/linux-page-fault/captions.json)

On `gull` (Debian 13, 32-bit x86), 60 MB spans 15,360 pages of 4,096 bytes. Before the writes, `VmSize` was 64,276 kB and `VmRSS` was 1,084 kB. Afterwards `VmRSS` was 62,924 kB. The film rounds the readouts to 64, 1 and 62 MB. The child took 2,561 faults in all, 2,560 for the pages it wrote. The extra fault is not another copied page.

The four pages stand for part of the new private, writable region. The frame numbers and sample bytes illustrate the mapping, not a dump of RAM. `buf` stands for the address returned by the allocator. The empty rows show missing translations, not a claim that Linux has already allocated all the page tables. Unlike the system call in V11, a repaired fault resumes at the instruction that stopped. Only the child's entry becomes writable here.

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 5.5 | On `gull`, `report` requests 60 MB through `malloc`. Five frames are free | "When does report get the 60 MB it requests?" |
| 2 | 5.5 to 11.5 | Show `buf` and extend the violet strip. `VmSize` reads 64 MB, `VmRSS` still reads 1 MB | "It gets an address at once. No new frames in RAM." |
| 3 | 11.5 to 17 | Four rows appear under the strip. Each has an empty seat for a frame number | "One row per page. These pages have no frames yet." |
| 4 | 17 to 23 | Close in on the write and pick out page 2 and its row in yellow | "report tries to write A. The processor checks page 2." |
| 5 | 23 to 29 | A pause mark holds the instruction above the shutter. The fault sits beneath it | "No frame. The processor pauses the write: a page fault." |
| 6 | 29 to 35.5 | Pass the fault through the shutter. Switch modes and check the address range | "In kernel mode, the same processor checks: does this address belong to report?" |
| 7 | 35.5 to 42 | Fill frame 42 with zeros. Seat 42 in row 2 and connect it to the frame | "Yes. The kernel zeroes a free frame and records its number." |
| 8 | 42 to 48 | Return to user mode. Run the paused instruction again and show `A` in frame 42 | "The processor retries the write. It works. report notices nothing." |
| 9 | 48 to 54 | Fill the other sample rows. After 60 MB of writes, `VmRSS` reads 62 MB | "Each first write brings a page into RAM. That's 15,360 faults." |
| 10 | 54 to 60 | `fork` brings up a second process, strip and table. Mark both sets of rows read-only | "report calls fork. The child gets its own page table." |
| 11 | 60 to 66 | Compare the two sets of cords. Frame 43 is still free | "Both tables share the same frames. No data pages are copied." |
| 12 | 66 to 72 | The processor finds frame 42 but cannot write `B`. Pause and switch modes again | "The child's write hits a read-only row. Another page fault." |
| 13 | 72 to 78 | Copy the contents of 42 into 43. Move only the child's second cord and mark that row writable | "The kernel sees a shared page and copies only that frame." |
| 14 | 78 to 84 | In user mode the child writes `B` in 43. Frame 42 still holds `A` | "The child retries on its writable copy. The parent keeps A." |
| 15 | 84 to 90 | Compare 2,560 pages written with 2,561 faults. Mark one sixth of the 60 MB as copied | "The child wrote 10 MB. The other 50 MB stayed shared." |
| 16 | 90 to 96 | Revisit V6. `bash 709` becomes `ls 709` and releases its old mappings. `bash 526` keeps its frames | "Most children call exec straight away. Almost nothing gets copied." |
| 17 | 96 to 102 | Put the empty and read-only rows side by side. Reserve red for an address outside the process | "An address outside the program's memory causes a segmentation fault." |
| 18 | 102 to 108 | Compare zeroing a free frame with copying a shared one. Both end with a retry | "For both writes, the processor retries the same instruction." |

**Fallback.** `<MemoryMap>` (section 5.2) on the learner's own processes.

### V13 `boot`: From power to prompt (19.1, step 2, 115 s)

[Film](../../../public/media/video/linux-boot.mp4) | [Poster](../../../public/media/video/linux-boot.jpg) | [Captions](../../../video/src/videos/linux-boot/captions.json)

Follow an ordinary PC boot with GRUB, using the files and log of `gull` (Debian 13, 32-bit x86). The times are cuts in the film, not measurements of a boot. The driver here is a module, not built into the kernel. The empty seat shows why the kernel needs a second copy, not a failed mount in the log.

The yellow `/` marks the current root. Only the program half of the plate and its memory turn during `exec`. The units are a selection, not a complete ordering: the cord shows that `ssh` starts after network setup, not that the network is reachable.

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 5.5 | Switch on the blue case beside empty memory and a disk with blocks in use | "How does gull get from power to login?" |
| 2 | 5.5 to 11 | The plate on the BIOS or UEFI chip and the processor window light up together | "The processor runs firmware from a chip on the board." |
| 3 | 11 to 17 | Check memory, then disk. A copy of GRUB rises from the disk into memory | "Firmware checks the hardware, then loads a boot loader from disk." |
| 4 | 17 to 22 | GRUB takes the processor. Pick out `Debian GNU/Linux` in yellow | "The boot loader, GRUB, offers a menu." |
| 5 | 22 to 27.5 | Copy the tiles of `vmlinuz-6.1.0-59-686` (5.7 MB) into the first seat | "GRUB copies the kernel from /boot into memory." |
| 6 | 27.5 to 33 | Copy `initrd.img-6.1.0-59-686` (16 MB) into the second seat. Both files stay on disk | "It copies a second file, the initramfs." |
| 7 | 33 to 39 | `root=/dev/sda ro quiet` rises from GRUB. The processor window changes to Kernel | "GRUB passes the command line and jumps into the kernel." |
| 8 | 39 to 44 | The kernel slab appears. Tick memory, then the processor in kernel mode | "The kernel sets up memory and the processor." |
| 9 | 44 to 49.5 | The lead from the empty driver seat stops short of the disk | "To mount its root filesystem, Linux needs a disk driver." |
| 10 | 49.5 to 55 | Show the matching tile on a folded file card beyond the red stop | "But the driver is a file on that very disk." |
| 11 | 55 to 60.5 | Open the archive in RAM. Among 532 files are a matching driver and `/init` | "The kernel unpacks a small filesystem in memory: the initramfs." |
| 12 | 60.5 to 65.5 | Follow `/init` out of memory to the first blue process block. The log says `Run /init as init process` | "It runs the /init script as process 1." |
| 13 | 65.5 to 71 | Seat the copy from memory in the kernel. Complete the lead to `sda` | "/init loads the driver. The disk appears as sda." |
| 14 | 71 to 76.5 | The ext4 filesystem reveals `/sbin/init`. Move `/` from memory to the disk | "/init mounts /dev/sda and makes it the new root." |
| 15 | 76.5 to 82 | Read `/sbin/init` from disk. Roll the name and memory to `systemd` under the same PID | "/init uses exec to run /sbin/init from disk. That's systemd." |
| 16 | 82 to 87.5 | Take away the initramfs. The loaded driver and the kernel remain | "No fork. PID 1 stays. The temporary files go." |
| 17 | 87.5 to 93 | Tick filesystems, journal and devices together. Reach `sysinit.target`, then start the network | "systemd starts independent units side by side." |
| 18 | 93 to 99 | Trace the network lead to `ssh`. Start `ssh`, `station-collect` and `station-api` together. Reach `multi-user.target` | "Others wait for what they need, like ssh for the network." |
| 19 | 99 to 104.5 | Connect the getty to `ttyS0`. Hold on `gull login:` | "A getty opens the terminal. Who are you?" |
| 20 | 104.5 to 115 | One row from firmware to login. Check the boot device, GRUB menu, kernel output, root, failed units and prompt | "If boot stops, which stage ran last? What did it need next?" |

**Fallback.** `<BootTimeline>` (section 5.2) from `systemd-analyze` on the learner's machine.

### V14 `namespaces`: One kernel, several views of it (21.1, step 3, 110 s)

[Film](../../../public/media/video/linux-namespaces.mp4) | [Poster](../../../public/media/video/linux-namespaces.jpg) | [Captions](../../../video/src/videos/linux-namespaces/captions.json)

Follow `station-api` on `gull` (Debian 13). Each violet tab stands for one kind of question. The cords show which table the kernel consults for each caller, not a path the process travels. The first three lookups show the processes and network card of interest, not a complete inventory of `gull`.

The blue block keeps its place across runs. `unshare --uts` gives the new run its own hostname, initially `gull`. The PID example starts a child in a new PID namespace with its own `/proc`. A running process cannot change its own PID namespace. The two blue rows are the same process, seen before anyone runs `ps` inside. The mount table is separate, and `pivot_root` makes the existing directory its root. The stops are control group limits, not part of any namespace.

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 5 | Connect `systemd 1`, `sshd` and `station-api` to one hostname table on the slab | "How can one kernel give different answers?" |
| 2 | 5 to 10.5 | Three orange name requests. Pick out `gull` in yellow and return three green answers | "What is this computer called? The kernel answers gull." |
| 3 | 10.5 to 16 | Follow the same requests to the shared process list | "Which processes are running? Everyone sees the whole list." |
| 4 | 16 to 21.5 | Look up the network card. Return `eth0` to all three | "Which network card? All see eth0. Same tables, same answers." |
| 5 | 21.5 to 27.5 | `unshare --uts`. Reconnect only the blue block to a second hostname table on the same slab | "Start station-api with its own hostname table: a UTS namespace." |
| 6 | 27.5 to 32 | `hostname box`. Turn the name in the new table. The old one stays `gull` | "It writes box in its table." |
| 7 | 32 to 38.5 | Repeat the first lookup. Hold on `gull`, `gull`, `box` above the two tables | "The same kernel checks different tables. Two hear gull. One hears box." |
| 8 | 38.5 to 44.5 | Open two process lists. The only entry inside is `1 station-api` | "Start it in a new PID namespace too. It's process 1." |
| 9 | 44.5 to 49.5 | Trace a cord to the matching row outside. Read `NSpid: 865 1` | "On gull, that same process is number 865." |
| 10 | 49.5 to 55 | Mark the outside list, then the inside one. Only the outside list includes `sshd` and `systemd` | "You can see in from gull. It can't see out." |
| 11 | 55 to 62 | `pivot_root`. Run a cord from `/` to the label on the existing folder | "With its own mount table, it uses /srv/box as its root. That's 4.6 MB." |
| 12 | 62 to 67 | `br0` on the left. On the right `lo` has no cable | "Its own network starts with only lo." |
| 13 | 67 to 72.5 | Seat `box0` on the bridge and run a cable from `eth0` inside to `box0` | "A veth pair connects it to the bridge on gull." |
| 14 | 72.5 to 78.5 | Keep the three answers visible. The three tracks beside them have no stops | "It could still take all the memory and processor time." |
| 15 | 78.5 to 84.5 | Set the memory stop, then the process stop. The answers stay put | "A control group sets limits: 16 MB of memory, 20 processes." |
| 16 | 84.5 to 91 | Set the processor stop one fifth of the way along. Show the small fill against the memory limit | "At most a fifth of the processor. Memory in use: 0.4 MB." |
| 17 | 91 to 97 | Put a guest kernel beside the container. Fit the imitation hardware under the guest alone | "A virtual machine runs its own kernel on imitation hardware." |
| 18 | 97 to 102 | Send a name request straight from the blue block to `gull`'s kernel. Return `box` | "The container asks gull's kernel directly." |
| 19 | 102 to 110 | Hold on the three questions and answers, the separate control group stop and the one shared kernel | "A container is a process like any other. The kernel gives it other answers." |

**Fallback.** `<NamespaceView>` (section 5.2) on the learner's own processes.

### V15 `power-cut`: What a power cut leaves (10.4, 75 s)

[Film](../../../public/media/video/linux-power-cut.mp4) | [Poster](../../../public/media/video/linux-power-cut.jpg) | [Captions](../../../video/src/videos/linux-power-cut/captions.json)

On `gull` ([10.4](chapters/10-storage.md)), `seq 20000 > new.txt` writes 108,894 bytes. Copies of the mounted ext4 image show no file after 2 seconds, an empty file after 7 seconds and the whole file after about 35 seconds. A copy taken straight after `sync new.txt` has the whole file. These are observations on this machine, not deadlines. The film stretches the wait in `fsync` and uses the same view of a fresh image for the second run.

| # | Time | Picture | Caption |
|---|---|---|---|
| 1 | 0 to 5 | Type `seq 20000 > new.txt` at `learner@gull:~$`. Below the kernel slab sit the books, journal and empty blocks of one disk | "What survives a power cut after seq finishes?" |
| 2 | 5 to 11 | The name, size tag and cyan tiles stop in memory. The `write` token turns green, then the prompt returns | "The kernel accepts 108,894 bytes into memory. Your prompt returns." |
| 3 | 11 to 16.5 | The clock reads `2 s`. Nothing on the disk has changed | "Two seconds later, new.txt is missing from the disk." |
| 4 | 16.5 to 23 | At `5 s` the name and a `0 bytes` tag drop into the journal. A green tick marks the commit | "On gull, ext4 records names and inodes in its journal every 5 seconds." |
| 5 | 23 to 28.5 | At `7 s` compare the two sizes. All six cyan tiles are still in memory | "At 7 seconds, the disk holds an empty file." |
| 6 | 28.5 to 35.5 | The room darkens. The terminal goes blank and memory empties. The disk keeps the marked entry | "Here the bytes take about half a minute. The power fails at 7 seconds." |
| 7 | 35.5 to 40.5 | The light returns. The name and size travel from the journal into the books | "At restart, ext4 replays the journal." |
| 8 | 40.5 to 46 | `wc -c new.txt` prints `0 new.txt`. The block sockets are empty | "The filesystem is consistent. new.txt is empty." |
| 9 | 46 to 52 | Repeat the write on a fresh image. Type `sync new.txt` with the full file in memory | "Write the file again, then run sync new.txt." |
| 10 | 52 to 57 | An orange `fsync` token sits on the slab. No new prompt | "sync calls fsync and waits." |
| 11 | 57 to 62 | A copy of the cyan tiles drops into the block sockets. The journal is still empty | "First, the kernel writes the bytes to disk." |
| 12 | 62 to 68 | The journal receives `new.txt` and `108894 bytes`, then the tick. Only then do `fsync = 0` and the prompt appear | "Then ext4 commits the journal entry. Your prompt returns." |
| 13 | 68 to 75 | Blackout and replay in the same places. The blocks stay full. `wc -c new.txt` prints `108894 new.txt` | "After another power cut, the whole file survives. Wait for fsync to succeed." |

**Fallback.** The table of 10.4 and the learner's own copies of a mounted image.

---

## 3. Photographs

All checked on Wikimedia Commons on 26 December 2026: the file exists, and its size, licence and author are as given. Use them with `<Figure credit="...">` pointing at the file page. Licences do not constrain the course for now (course plan), but the credit is always shown.

| # | What | File page | Size | Licence | Author | Used in |
|---|---|---|---|---|---|---|
| P1 | Ken Thompson and Dennis Ritchie, 1973 | <https://commons.wikimedia.org/wiki/File:Ken_Thompson_and_Dennis_Ritchie--1973.jpg> | 310 × 201 | Public domain | Unknown | 2.1 (small: use at its own size) |
| P2 | A PDP-7, Oslo, 2005 | <https://commons.wikimedia.org/wiki/File:Pdp7-oslo-2005.jpeg> | 1201 × 949 | CC SA 1.0 | Toresbe | 2.1 |
| P3 | Dennis Ritchie, 2011 | <https://commons.wikimedia.org/wiki/File:Dennis_Ritchie_2011.jpg> | 558 × 717 | CC BY 2.0 | Denise Panyik-Dale | 2.1 |
| P4 | Teletype Model 33 ASR, Computer History Museum | <https://commons.wikimedia.org/wiki/File:ASR-33_at_CHM.agr.jpg> | 3264 × 2448 | CC BY-SA 3.0 | ArnoldReinhold | 1.2 |
| P5 | DEC VT100 terminal | <https://commons.wikimedia.org/wiki/File:DEC_VT100_terminal.jpg> | 2776 × 2464 | CC BY 2.0 | Jason Scott | 1.2 |
| P6 | Lear Siegler ADM-3A terminal | <https://commons.wikimedia.org/wiki/File:Adm3aimage.jpg> | 1887 × 1860 | CC BY-SA 3.0 | Chris Jacobs | 3.5 |
| P7 | ADM-3A keyboard layout (arrows on H, J, K, L; "HOME" on the `~` key) | <https://commons.wikimedia.org/wiki/File:KB_Terminal_ADM3A.svg> | 950 × 320 | CC BY-SA 3.0 | StuartBrady (assumed) | 3.5. Show the keys; do not claim they are why `~` means home (facts.md section 9) |
| P8 | Bill Joy, 2003 | <https://commons.wikimedia.org/wiki/File:Bill_Joy_at_World_Economic_Forum_(Davos),_2003-01_(cropped).jpg> | 415 × 519 | CC BY 2.0 | via English Wikipedia | 2.2 |
| P9 | IBM PC 5150 | <https://commons.wikimedia.org/wiki/File:IBM_PC_5150.jpg> | 962 × 708 | CC BY-SA 3.0 | not given | 2.3 or 2.4 (optional) |
| P10 | Intel 80386DX processor | <https://commons.wikimedia.org/wiki/File:KL_Intel_i386DX.jpg> | 1212 × 1203 | CC BY-SA 3.0 | Konstantin Lanzet | 2.4 (optional) |
| P11 | Richard Stallman, 2014 | <https://commons.wikimedia.org/wiki/File:Richard_Stallman_-_F%C3%AAte_de_l%27Humanit%C3%A9_2014_-_010.jpg> | 3456 × 5184 | CC BY-SA 3.0 | Thesupermat | 2.3 |
| P12 | Andrew Tanenbaum | <https://commons.wikimedia.org/wiki/File:AndrewTanenbaum.JPG> | 640 × 480 | CC BY 2.5 | GerardM | 2.4 (optional) |
| P13 | Linus Torvalds at LinuxCon Europe | <https://commons.wikimedia.org/wiki/File:LinuxCon_Europe_Linus_Torvalds_03_(cropped).jpg> | 975 × 1357 | CC BY-SA 4.0 | Krd | 2.4 (optional), 19.6 |
| P14 | Patrick Volkerding, LinuxWorld 2000 | <https://commons.wikimedia.org/wiki/File:Patrick_Volkerding_at_Linuxworld_2000_in_New_York_City.jpg> | 640 × 480 | Public domain | not given | 2.5 |
| P15 | Slackware 1.01 running (a screenshot of an emulated 1993 system) | <https://commons.wikimedia.org/wiki/File:Slackware_1.01_screenshot.png> | 720 × 404 | GPL | Seth Kenlon | 2.5 (the one allowed terminal picture: it is a historical artefact, not a lab transcript) |
| P16 | Lennart Poettering, 2012 | <https://commons.wikimedia.org/wiki/File:Lennart_Poettering_2012.jpg> | 1200 × 800 | CC BY-SA 3.0 | Harald Hoyer | 8.2 |
| P17 | Linux distribution timeline | <https://commons.wikimedia.org/wiki/File:Linux_Distribution_Timeline.svg> | 3520 × 12510 | GFDL 1.3 | Andreas Lundqvist and others | 2.5 (link, or a zoomable figure) |
| P18 | Unix family tree, simplified | <https://commons.wikimedia.org/wiki/File:Unix_history-simple.svg> | 1920 × 1080 | CC BY-SA 3.0 | Eraserhead1 and others | 2.5 (reference for V2 and `<FamilyTree>`) |
| P19 | The Morris worm's source code on a floppy disk, Boston Museum of Science | <https://commons.wikimedia.org/wiki/File:Morris_Worm.jpg> | 450 × 600 | CC BY-SA 2.0 | Go Card USA | 14.1 |
| P20 | The Heartbleed logo | <https://commons.wikimedia.org/wiki/File:Heartbleed.svg> | 567 × 678 | CC0 | Leena Kurjenniska, Codenomicon | 9.4 |
| P21 | Tux | <https://commons.wikimedia.org/wiki/File:Tux.svg> | 512 × 607 | Attribution | Larry Ewing, Simon Budig, Garrett LeSage | 2.5 |
| P22 | A laptop hard drive, opened | <https://commons.wikimedia.org/wiki/File:Laptop-hard-drive-exposed.jpg> | 4600 × 3520 | CC BY-SA 3.0 | Evan-Amos | 10.2 |
| P23 | NASA's Ingenuity helicopter on Mars, photographed by Perseverance | <https://commons.wikimedia.org/wiki/File:Mastcam-Z_Gives_Ingenuity_a_Close-up.jpg> | 1604 × 1196 | Public domain | NASA/JPL-Caltech/ASU/MSSS | 23.4 |
| P24 | Version 5 Unix running in an emulator | <https://commons.wikimedia.org/wiki/File:Version_5_Unix_SIMH_PDP11_Emulation.png> | 652 × 416 | CC0 | Huihermit | 2.1 (a historical artefact, like P15) |

**Still to find** (not yet located with a clear source): a Multics or Honeywell 6180 photograph (2.1); Ian Murdock (2.5); Robert Tappan Morris (14.1); the Bell Labs Unix room (2.1). If none is found, those articles use document figures instead.

---

## 4. Figures from documents

Documents are typeset, not photographed: the text set in the site's monospace on a `surface` card, laid out like the original (headers, indentation, line breaks), with the source in `credit`. This keeps them sharp, searchable and readable in dark mode. Exact text comes from the fact cited; long documents are excerpted with `[...]`.

| Item | Figure | Source fact |
|---|---|---|
| 2.4 | The post of 25 August 1991, with headers | F-L01, F-L02 |
| 2.4 | `kernel/Makefile` lines 1 to 11, Linux 0.01 | F-L03 |
| 2.4 | The system call table, 0.01 and 2026, side by side | F-L36, F-C15 |
| 2.4 | One `read`, two designs (an illustration, not a document) | F-L15, F-L16 |
| 17.1, 17.2 | The First Edition manual page for `write`, 3 November 1971 | F-U26 |
| 2.1 | Ritchie's account of the PDP-7, excerpt; McIlroy's 1964 memo on "screwing in another segment" when it is needed (pipes) | F-U01 to F-U03, F-U07 |
| 2.3 | Stallman's announcement of 27 September 1983, excerpt | F-G01 |
| 2.2, 2.6 | Court documents: the 1956 consent decree's terms (2.2); the 2007 ruling that Novell, not SCO, owned the Unix copyrights, and the 2010 jury verdict that confirmed it (2.6) | F-U22, F-L37 |
| 8.2 | The Debian technical committee's 2014 resolution on the default init system | F-D11 |
| 9.4 | The Heartbleed fix in OpenSSL (the missing length check, as a diff); the timeline of the xz backdoor | F-A17, F-A32, F-A19, F-A33 |
| 13.3 | RFC 8446's handshake diagram beside RFC 5246's, redrawn in the course style | F-A30 |
| 14.1 | The four ways the Morris worm got in, and what followed: the CERT Coordination Center, and the first indictment under the Computer Fraud and Abuse Act | F-A15, F-A31 |

---

## 5. Interactives

### 5.1 Platform components for the Linux course

Proposed in guidelines.md section 10. They do not exist yet; their props here are the contract the platform builds to. All talk to the lab machine through the machine bridge (labs.md section 2).

| Component | Props | What it does |
|---|---|---|
| `<Terminal>` | `snapshot`, `machines` (default `["gull"]`), `collapsed` | The live machine. Restores the snapshot (0.3 to 0.5 s measured) the first time the item opens and keeps the session across steps and page reloads. With two machines, tabs. With `collapsed`, a button that starts the machine only when pressed (articles). Shows the boot progress if a restore is not possible. Has **Reset the machine** and **Show me the reference** in its menu |
| `<TaskCheck>` | `lab` (the name of a check in the item's `checks.sh`) | Runs the check through the check runner, shows each stage as it passes or fails with its message, and gates the step. Re-runs on request; never runs on its own |
| `<MachineAnswer>` | `compute` (the name of an answer function in the item's `checks.sh`, run as root on the machine: labs.md section 2.4), `tolerance`, `kind` (`number`, `text`, `path`) | A question whose right answer is computed on the learner's machine when they answer. Shows the function's code after the answer, so the learner can see how it was worked out |
| `<FileView>` | `path`, `machine`, `annotate` (line numbers to notes), `lines` | A real file from the machine, read when shown, with numbered notes on chosen lines. Falls back to the snapshot's copy if the machine is not running |
| `<Hints>`, `<Hint>` | none | The three-level hints (guidelines section 7). Each opens only on request; opening one is recorded, never penalised |
| `<Article>` | none | The root of an article. One scrolling page, quizzes unscored, a "Done reading" button at the end |
| `<Sources>` | `ids` | The list of sources at the end of an article, generated from facts.md |

### 5.2 Shared Linux interactives

Built once in `src/components/linux/`, used by several items. Each reads the learner's machine where it can, so the widget and the terminal beside it agree; each has a static fallback from the snapshot for when the machine is off. Each is introduced in a step with `<Try>`, which says what to do with it.

| Interactive | Shows | Reads from the machine | Used in | Release |
|---|---|---|---|---|
| `<CourseTimeline>` | The dated history cards of the whole course, filterable by item or years; each card cites its fact id | nothing (facts.md) | 2.1 to 2.6, every history note | 1 |
| `<FamilyTree>` | Built. The three families of distributions as a tree to choose from, each system with its date and the lines of its `/etc/os-release`. It stands beside V2, which has the Unix side | nothing | 2.5 | 1 |
| `<CodeVersions>` | Built. One function of the kernel in Unix of 1973, Unix of 1979 and Linux of 2003, with the lines that carried over marked | nothing | 2.6 | 1 |
| `<KeyPath>` | A keypress stepped byte by byte through terminal, `ttyS0` or `/dev/pts/N`, line discipline and the reading process, with echo and `Ctrl+C`, both while `cat` reads (canonical mode) and at bash's prompt (bash reads and draws each key itself) | `stty -a` for the current settings | 1.2 (V1 fallback) | 1 |
| `<InodeView>` | Names, inode numbers, link counts and blocks for files the learner picks; updates as they run `ln`, `rm`, `mv` | `stat`, `ls -li`, `/proc/PID/fd` | 3.3, 10.4, 17.3 (V4 fallback) | 1 |
| `<PipelineView>` | The learner's own pipeline as processes and pipes, with bytes and lines counted through each pipe and `SIGPIPE` shown when it happens | the pipeline, run with counting wrappers | 4.3, 4.5 (V5 fallback) | 1 |
| `<RegexLab>` | A pattern tried on real lines from the station's readings, with matches highlighted as `grep -E` would and the difference between basic and extended syntax | the readings files | 4.4, 4.6 | 1 |
| `<FdTable>` | A process's descriptors, the open file descriptions they point to (offset, flags) and the inodes behind them | `/proc/PID/fd`, `/proc/PID/fdinfo` | 4.2, 7.6, 17.3 | 1 |
| `<PermissionBits>` | A file's mode as letters, numbers and switches; an access test for a chosen user that explains which bits decided it | `stat`, `id USER` | 5.1, 5.2, 5.5, 5.6 | 2 |
| `<ProcessTree>` | The process tree, live: PID, parent, user, state, command; select one to see its descriptors, cgroup and namespaces | `ps -eo ... --forest`, `/proc` | 6.1 (V6 `fork-exec` fallback), 6.4, 8.1, 21.1, 21.2 | 2 |
| `<UnitGraph>` | A unit's dependencies and ordering, with each unit's state | `systemctl list-dependencies`, `systemctl show` | 8.1, 8.3, 19.1 | 3 |
| `<DiskMap>` | Disks, partitions, LVM volumes, RAID members, file systems and mount points, as bands on drives | `lsblk --json`, `pvs`, `vgs`, `lvs`, `/proc/mdstat` | 10.2, 10.3, 10.6, 10.7 | 3 |
| `<RouteTable>` | Built. The routing table of `desk` or `gull`, longest prefix first; type a destination and see bit by bit which routes fit and which decides | `ip -json addr`, `ip -json route` | 11.1, 11.5, 21.3 | 4 |
| `<DeskBrowser>` | Built. A browser on `desk`: the page as `desk` gets it, error pages, certificate refusals, and the list of requests with their headers | curl on `desk`, headers and bodies in base64 | 11.3, 11.5, 13.2, 13.4, 14.3, 16.4 | 4 |
| `<WireView>` | Built. Every frame on the lab's network as it passes, as a ladder between the computers; one opened shows Ethernet, IP, TCP or UDP and the payload inside each other, with the bytes. With `file`, the same for a capture that `tcpdump -w` made | the page's own network, or a capture file on the machine | 11.1 to 11.5, 12.1, 13.1, 13.3, 14.3 | 4 |
| `<NetfilterPath>` (built) | The learner's nftables ruleset as chains on netfilter's hooks; send a real packet and see which rule decides | `nft list ruleset`, `nft monitor trace` | 14.3, 21.3 (V10 fallback) | 4 |
| `<TlsChain>` (built) | A certificate chain, recorded from www.debian.org or read from gull: names, issuers, dates, the signature on each link, and what fails when the name, the date, the middle or the root is wrong | `openssl s_client`, `openssl x509`, `openssl verify` on `desk` | 13.3, 13.4 (V9 fallback) | 4 |
| `<TraceView>` | An strace output file with each line explained (call, arguments, result, error), failures marked, and a filter by call class | a trace file on the machine | 17.2, 17.3, 17.4, 23.2 | 5 |
| `<MemoryMap>` | A process's 32-bit address space from `/proc/PID/maps`, by region, with resident and shared sizes | `/proc/PID/maps`, `/proc/PID/smaps_rollup` | 17.4, 18.1, 18.2 (V12 fallback) | 5 |
| `<BootTimeline>` | Built. This start's stages to scale, the units a target had to wait for, and the ten that took longest | the times and `After=` lines systemd keeps, `systemctl show` | 19.1, 19.3 (V13 fallback) | 5 |
| `<CgroupTree>` | The cgroup tree with each group's memory, CPU and process limits and current use | `/sys/fs/cgroup` | 8.5, 18.3, 21.2 | 3 |
| `<NamespaceView>` | Processes grouped by the namespaces they share, from the namespace links in `/proc` | `/proc/PID/ns/*` | 21.1, 21.4 (V14 fallback) | 5 |
| `<UseChecklist>` | The USE method as a table of resources (CPU, memory, disk, network) by utilisation, saturation and errors, filled from the machine on request | `vmstat`, `iostat`, `/proc/pressure`, `ip -s link` | 22.1 to 22.3, 23.1 | 5 |

**Lesson-local interactives** are allowed when only one item needs them, built in the item's folder as in the robotics course. The chapter files name them where they are planned.

### 5.3 The machine bridge, briefly

Interactives that read the machine send a named, fixed query to the check runner's helper inside the machine (never an arbitrary command typed by the learner) and receive JSON. Queries are read-only and listed per interactive in labs.md section 2, so a widget cannot change the learner's machine or see more than it shows.

---

## 6. What release 1 needs

Chapters 1 to 4 (course-plan.md section 10) need:

- **Platform:** `<Terminal>`, `<TaskCheck>`, `<MachineAnswer>`, `<FileView>`, `<Hints>`, `<Article>`, `<Sources>`.
- **Interactives:** `<CourseTimeline>`, `<FamilyTree>`, `<KeyPath>`, `<InodeView>`, `<PipelineView>`, `<RegexLab>`, `<FdTable>`.
- **Videos:** V1, V2, V3, V4, V5.
- **Photographs:** P1 to P15, P17, P18, P21, P24.
- **Figures:** chapter 2's document figures, including the four for 2.4.
