# Writing for the Linux course

Rules for writers of Linux lessons, labs, articles and projects. They add to [docs/authoring/lesson-authoring.md](../../authoring/lesson-authoring.md), which still holds for this course (the file format, the components, a step's size, one question per step, `<Term>` once per term). Read that first; this file does not repeat it. Then read the course plan ([course-plan.md](course-plan.md)), your chapter file in [chapters/](chapters/), and the two model items written at full depth: the article 2.4 in [chapters/02-unix-history.md](chapters/02-unix-history.md) and the lab 17.2 in [chapters/17-syscalls.md](chapters/17-syscalls.md).

---

## 1. The reader and the voice

**[docs/authoring/linux-language.md](../../authoring/linux-language.md) is the standard for the language of this course.** It was written after the owner had read the first lesson, and it wins over anything below that sounds different. In short: complete, connected sentences that name what they talk about, every new command and every new kind of output explained, a patient and friendly tone, and the full technical depth.

- **The reader** is an adult who is new to Linux, comfortable with a computer, and willing to work. They have not used a terminal much, or have pasted commands without knowing what they did.
- **Name the real thing.** Say "inode", "file descriptor", "system call", "unit file", "TCP handshake", define it once with `<Term>` and in a full sentence, and then use the name. A title or a heading says the topic a Linux person would search for.
- **Show the mechanism.** If the machine can show it, show it: `stat` for an inode, `ls -l /proc/$$/fd` for descriptors, `strace` for system calls, `systemctl cat` for a unit, `tcpdump` for a packet. A comparison with everyday life may introduce it. The next sentence shows the real thing.
- **Exact words for exact things**: "the kernel refuses the `open` call with `EACCES`", not "Linux won't let you". British spelling, as in the rest of the site.
- **Words to leave out:** "simply", "just", "easy", "obviously", "of course", "magic", "under the hood", "behind the scenes", "powerful", "robust" as praise. No em dashes; use a full stop, a colon or a comma.
- **No story.** The course has a running example (section 2), not characters. State problems as facts on the machine: "The collector is not running. The command `systemctl status station-collect` says `inactive (dead)`." Nobody speaks, worries or sends emails.
- **Say what a thing is for before how it works.** Leave out side remarks, but never an explanation the learner needs.

---

## 2. The running example

Every item uses the same machines, names and service. Do not invent others; if a lesson needs something new on the machine, add it to [labs.md](labs.md) first.

| | |
|---|---|
| Server | `gull`, 10.20.0.2/24, Debian 13 programs on Debian 12's 32-bit Linux 6.1 kernel, 256 MB, systemd |
| Workstation (from chapter 11) | `desk`, 10.20.0.3/24 |
| Router and name server | 10.20.0.1 |
| An unknown host (chapter 14) | 10.20.0.66 |
| The learner | `learner`, in the group `sudo`; prompt `learner@gull:~$` |
| Accounts | `pat` (left by the previous administrator), `amara` and `tomas` (created in 5.4, group `devs`), `station` (the service account, from 8.3) |
| The service | `station-collect` reads `/dev/ttyS1` and writes `/var/lib/station/readings/YYYY-MM-DD.csv`; `station-api` answers on 127.0.0.1:8080; nginx serves `/var/www/station/` and, from 13.2, passes `/api/` on |
| Settings | `/etc/station/station.conf` |
| Shared folder | `/srv/team`, group `devs` (5.5) |

A reading line looks like this, one every 10 seconds, 8,640 a day:

```
time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag
2026-12-25T03:12:10Z,18.2,24.9,225,9.8,1008.4,1.6,ok
```

`flag` is `ok`, `gale` (a gust of 34 knots or more) or `retry` (the sensor answered on the second try). Exact files, dates and values are in labs.md section 3; never quote a number from memory, read it from the machine.

---

## 3. The five kinds of item

### 3.1 Lesson

The arc in lesson-authoring.md, with one Linux addition: a **mechanism** step after "Name it", where the learner sees the layer underneath on their own machine. A typical lesson:

1. **Problem on the machine.** Something the learner can see in the terminal and cannot yet explain or do.
2. **Predict.** A `<Quiz>` or `<PredictPanel>` whose wrong options are the beliefs people really hold.
3. **Play.** An interactive fed by the learner's own machine, and the live terminal.
4. **Name it.** The term, defined once.
5. **Mechanism.** The layer underneath, shown with a real tool.
6. **Twist.** The case where the simple version breaks.
7. **Use it.** A short task, checked on the machine.
8. **Recall.** Three questions (this item, a nearby one, one far back), then `<Recap>`.

### 3.2 Lab

A lab is built around one task with a state the machine can prove. Its plan has: the **starting state** (what is true on the machine when the lab opens), the **task** in one or two sentences, **steps** in which the learner does the work and the page explains what just happened, the **check** stage by stage, **hints**, **common mistakes**, **recall questions**, and a **recap**. Explanation is interleaved with doing: no step longer than about 180 words before the learner types something. The lab's last step is gated on its `<TaskCheck>`.

### 3.3 Article

An article is for reading. It has no required questions and never blocks progress; it is complete when the learner presses "Done reading" at the end. Write it as a piece of technical journalism, not as a lesson with the questions taken out.

- **Length.** About 180 words a minute for technical prose with figures, so a 15-minute article is about 2,200 to 2,700 words. The outline's minutes are the promise.
- **Shape.** Open on a specific moment or document (a post, a memo, a commit, a bug report), not on a definition. Sections with plain headings. Each section answers one question. End with what the story means for what the learner does at a Linux prompt today.
- **Evidence.** Primary sources quoted exactly, figures from the original documents, dates and numbers from facts.md. Two to five figures or diagrams per article; real code or configuration where it explains something.
- **Optional extras.** A "Try it" box with one to three short commands, run in a terminal the learner may open from the article (`<Terminal />`); two or three unscored "Check yourself" questions (`<Quiz>` inside `<Article>` is never scored and never blocks); a short video where the plan gives one.
- **Sources.** Every article ends with a "Sources" list, rendered by `<Sources ids={[...]} />` from facts.md: each fact id used, its source and its link.

An article's root is `<Article>`, not `<Lesson>`, and it has no `<Step>`s. Use headings, figures and `<Callout>`s; the platform renders an article as one scrolling page and adds the "Done reading" button.

### 3.4 Project

An open task checked on the machine, usually in stages that save progress, often with faults injected by the checker after the learner says they are done. The plan says which faults, in which order, and what the learner must have done to survive each. A project ends with a short written note from the learner (what they did, what they would do differently), checked only for being present and for naming the things the checker found.

### 3.5 Checkpoint

Mixed questions and short tasks on earlier chapters, no new material. Wrong answers name the item to revisit. The score is shown by chapter, never as one mark.

---

## 4. Showing commands and output

**Transcripts.** Show a session as a fenced block with the language `console`. Each command line starts with the full prompt; everything else is output. The copy button copies the commands only.

````mdx
```console
learner@gull:~$ stat -c '%i %h %n' /var/lib/station/readings/2026-12-25.csv
131379 1 /var/lib/station/readings/2026-12-25.csv
```
````

- **Prompts.** `learner@gull:~$` for the learner, with the real working directory; `root@gull:~#` only where a root shell is the point (prefer `sudo`); `learner@desk:~$` on the workstation. Inside containers and namespaces, the prompt the machine really shows.
- **Output is real.** Copy it from the lab machine with `lab/session.mjs` ([linux-lab.md](../../authoring/linux-lab.md), section 4). Never write output from memory or from another distribution. Shorten long output with a line `[...]` and say what was cut if it matters. Values that differ for every learner (process IDs, times, addresses on `desk`) are fine in a transcript; a check must never depend on them.
- **Commands in prose** go in backticks without a prompt: `ls -l /etc/station`.
- **Placeholders** are capital letters in backticks, as in the manual's synopsis: `ssh USER@HOST`, `chmod MODE FILE`. Never `<file>`: MDX reads `<` as a tag.
- **Options.** Introduce an option in its long form where one exists (`--human-readable`), then use the short form (`-h`) as people do at a prompt. Scripts and unit files use long forms.
- **Keys** are written `Ctrl+C`, `Ctrl+D`, `Tab`, `Up`. Say what each sends the first time (`Ctrl+C` sends SIGINT through the terminal's line discipline, 1.2).
- **Files** are shown with their path as the caption and their real contents. When the parts of a line need explaining, use `<AnnotatedOutput>` instead of a paragraph under the block.
- **Error messages** are quoted exactly, in the order the machine prints them, and explained in plain, complete sentences: "`Permission denied` is how `bash` reports the kernel's `EACCES`."

---

## 5. Dangerous commands

The lab machine is the learner's to break: nothing leaves the page and every lab has **Reset**. Use that freedom to teach care, not to excuse carelessness.

- **Habits taught from the first time they apply, and kept afterwards:** look before you delete (`ls` the glob you are about to `rm`); quote every variable; `--` before file names that come from elsewhere; a dry run where one exists (`rsync -n`, `apt -s`, `nft -c -f`, `sshd -t`, `nginx -t`, `visudo -c`, `systemd-analyze verify`); a copy of a configuration file before editing it; a second session left open while changing SSH, sudo, PAM or the firewall; a timed undo (`systemd-run --on-active=5min ...`) before a firewall change on a remote machine.
- **Commands that destroy the machine** (`rm -rf` on `/` or a home directory, `dd` or `mkfs` on the wrong disk, `chmod -R` on `/`, a fork bomb) appear only where the lesson is about that danger, and then contained: the fork bomb runs inside a cgroup with `pids.max` (21.2); `mkfs` only ever on the lab's second disk. Before any transcript shows such a command, the text says what it would destroy.
- **On the learner's own machine** never ask for anything that can lose their data or lock them out: no partitioning, no `dd`, no firewall changes on a remote server without a console, no `chmod` or `chown` outside their home directory. Steps like these stay in the browser, or carry a `warning` callout that says "only in a virtual machine".
- **Never** pipe a download into a shell, disable a security feature to make a lab pass (`setenforce 0`, `chmod 777`, `ufw disable`), or show a real secret. Keys and passwords made in the lab are fine to show.

---

## 6. Tasks and checks

**Checks inspect the machine afterwards; they never read what the learner typed.** A check is a short script that the check runner executes inside the machine as root, separately from the learner's shell (labs.md section 2). It reads state and changes nothing, except in projects that announce their fault injection.

- **Check the effect, through the interface an administrator would use.** Not "does `sshd_config` contain `PasswordAuthentication no`" but "does `sshd -T` report `passwordauthentication no`, and does a password login from `desk` fail". Not "did they run `chmod 640`" but "is the mode 640, and can `amara` read the file (`sudo -u amara test -r`)".
- **Accept every correct route.** Any editor, letters or numbers for modes, a drop-in or an edited unit, `nft` or `ufw`. If two end states are both right, the check accepts both.
- **Stage the check** so the learner sees which part passed. Each stage has a failure message that says what is wrong in the machine's terms, never what to type: "The unit is enabled but not running: `systemctl is-active station-collect` says `failed`."
- **Every check must fail on the starting state** and pass on the reference end state. The build tests both for every lab (labs.md section 2).
- **Answers that come from the machine** use `<MachineAnswer>`: the right answer is computed on the learner's machine when they answer ("How many reading lines did the collector write since midnight?"), with a tolerance for values that move.
- **Robustness.** Checks may take a few seconds (a restart test waits up to 10). They must not depend on process IDs, timing to the second, or the order of lines a tool does not guarantee.
- **Reset and reference.** Every lab has "Reset the machine" (back to the lab's starting state) and "Show me the reference" (the reference end state, so a learner who is stuck can still go on). The reference is also what the next lab starts from.

---

## 7. Hints and mistakes

**Hints come in three levels, following the six-step method in 23.1**, so learners absorb the method before they are taught it:

1. **Where to look.** "What does the service manager say about the collector?"
2. **Which tool, and what to look for in its output.** "Read the last lines of `systemctl status station-collect`. Which file does the error name?"
3. **The step itself, with why.** "Run `sudo journalctl -u station-collect -n 20`. The line `open /dev/ttyS1: Permission denied` means the service user is not in `dialout`."

The first hint never names the answer. Each hint is offered only after the learner asks for it.

**Common mistakes.** Each lab plan lists the mistakes learners really make, each with its symptom on the machine and the fix: edited the file but did not reload the service; `usermod -G` instead of `-aG`; a unit edited without `daemon-reload`; a trailing slash in `rsync`. Where the check runner can recognise a mistake from the state (the unit file on disk differs from the loaded one), its failure message names it.

**Errors as teaching.** When a lab leads the learner into an error on purpose, say so afterwards and show the exact text. Explain which layer refused and why. Do not apologise for it or hide it.

---

## 8. History and facts

- **Every historical or current claim comes from [facts.md](facts.md)**, cited by id in an MDX comment next to the claim: `{/* F-L01 */}`. If the fact you need is not there, add it with its date, confidence, source and the items that use it, or leave the claim out.
- **Confidence shows in the wording.** High: state it. Medium-high: state it, and link the source in the article's sources. Medium: tell it as someone's account: "Thompson later recalled that the first version took about three weeks."
- **Quotes are exact,** including original spelling (marked "sic" in facts.md). Do not tidy a quote and keep the quotation marks; paraphrase instead.
- **Myths.** Never state anything in facts.md section 9. If a myth is common enough that learners will meet it, name it as a myth and give the true story.
- **Short notes in context:** 60 to 120 words, at the moment the learner meets the odd thing, with a dated card pinned to the course timeline. At most one per lesson or lab.
- **History articles** follow section 3.3. They present disputes fairly: Tanenbaum and Torvalds (2.4), the GNU/Linux name (2.3, 2.5), systemd (8.2), SCO (2.6). Give each side in its own words and do not crown a winner the evidence does not support.
- **Current facts** carry their check date in facts.md. Write "in December 2026", never "now" or "currently", for versions, market shares and support dates.

---

## 9. Versions, distributions and the lab machine

- **Write for Debian 13 as it runs in the lab.** Where Ubuntu 24.04 or 26.04 differs in a way the learner will hit, say so once in the lesson that meets it (the plan lists these: sudo at install, netplan, ufw, snap).
- **"On Fedora and RHEL".** Where a command or file differs on the Red Hat family, add one `<Callout tone="note" title="On Fedora and RHEL">` with the equivalent: `dnf`, `firewall-cmd`, the `wheel` group, `/var/log/secure`, SELinux. One per item at most.
- **The kernel.** `uname -r` prints 6.1.0-59-686 while `/etc/os-release` says Debian 13. Lesson 1.3 explains why; elsewhere avoid printing both, or refer back to 1.3.
- **32 bits.** The machine is 32-bit x86 (`uname -m` prints `i686`). Where that changes what the learner sees (memory addresses in `/proc/PID/maps`, the 2038 limit, a missing 64-bit-only tool), say "on this 32-bit machine".
- **The lab clock.** Chapters 1 to 4 share one saved machine, taken at 09:00:01 UTC on Tuesday 29 December 2026. Its clock runs on from there while the page is open and goes on where it stopped after a reload. Never write "yesterday" or a date without checking the machine.
- **No internet.** Labs never need one. Packages come from the local package source; names resolve through the lab's name server.
- **Untested capabilities.** If your item has a "Needs" entry in the course plan's lessons table, read its fallback in labs.md before writing, and write the steps so they work with either.

---

## 10. Interactives, terminals and media

The shared interactives and the proposed Linux components are defined in [media.md](media.md). All but `<FileView>` exist; [linux-lab.md](../../authoring/linux-lab.md) section 2 has their props, and those of `<CommandParts>`, `<KeyPath>`, `<InodeView>` and `<PipelineView>`.

| Component | What it is for |
|---|---|
| `<Article>` | The root of an article, in place of `<Lesson>`. No steps; quizzes inside it are unscored. |
| `<Lesson machine>` | The live machine beside every step of a lesson or lab. It is one machine for the whole course and stays on between items. |
| `<Terminal />` | In an article: a button that opens the same machine. |
| `<TaskCheck lab="...">` | Runs the item's checks (stored beside the lesson in `lab/checks.sh`) and shows each stage. Gates its step. |
| `<MachineAnswer compute="..." tolerance={...}>question</MachineAnswer>` | A question whose answer is computed on the learner's machine. |
| `<AnnotatedOutput output parts />` | Output with its parts coloured, an arrow from a name to each one, and what each one means. For the first time the learner sees a kind of output. |
| `<FileView path="..." annotate={...} />` | A real file from the machine, with numbered notes on chosen lines. For unit files, configuration and scripts. |
| `<Hints>` with `<Hint>` children | The three-level hints of section 7. |
| `<Sources ids={[...]} />` | The list of sources at the end of an article, built from facts.md. |

**Use the shared interactives before building a new one,** and feed them from the learner's machine where possible (`ProcessTree` from `ps`, `DiskMap` from `lsblk --json`), so what the learner sees in the widget matches the terminal beside it. Every interactive has a job, given by `<Try>`.

**Videos** are the fifteen in course-plan.md section 7.4, silent with captions. If your item has one, place it at the step the plan gives, reference its path even before it is rendered, and keep its still or interactive fallback in the lesson.

**Photographs and figures** of historical documents come from the sources in media.md, with `credit` set. Screenshots of terminals are not used: transcripts are text.

---

## 11. The learner's own Linux

Items marked "Own" in the course plan end with an optional last step titled **"On your own Linux (optional)"**, in a `<Callout tone="note" title="Optional: on your own Linux">`. It says what to run, what will differ from the lab (a 64-bit kernel, NVMe disk names, Wi-Fi interfaces, a desktop's extra services), and what to be careful of. Nothing later in the course depends on it. Recommend, in this order: a virtual machine with Ubuntu Server 26.04 LTS, WSL 2, a Raspberry Pi, and a cloud server only after chapter 14. Where the browser cannot teach something (GRUB, a public server, hardware counters, building a kernel), this step is where it is taught.

---

## 12. A good Linux item, as a checklist

- It opens on something real on the machine, not on a definition.
- The learner types something within the first two steps.
- Every term is defined once, at the moment it is needed.
- The mechanism is shown on the learner's own machine, with real output.
- Every transcript and number was copied from the lab machine.
- The task is checked by the machine's state, accepts every correct route, and fails on the starting state.
- Hints follow the three levels; common mistakes are named with their symptoms.
- Facts are cited by id; nothing from facts.md section 9 appears as true.
- Dangerous commands are contained and explained before they appear.
- The item fits its minutes. An article of 15 minutes is about 2,500 words, not 5,000.

## 13. What to avoid

- Talking down ("Linux is easy once you get used to it"), and its opposite: clipped, clever sentences that the reader has to decode.
- Output that nobody explains, and exercises that are work for the checker instead of a question a person would ask.
- Metaphors that stand in for the mechanism (a file descriptor is "like a ticket") without the real thing next to them.
- Lists of options copied from the manual. Teach the five that matter and show where the rest are.
- Invented output, invented flags, output from another distribution or a 64-bit machine passed off as the lab's.
- Commands the learner is told to type without knowing what they do. Every command in a lab is explained, before or straight after it runs.
- `sudo` sprinkled to make things work. Say why each one needs root.
- Fixing a problem by switching off the thing that reported it.
- History as decoration: a date with no consequence for what the learner is doing.
- Characters, banter, and story beats. The running example is a server, not a plot.
