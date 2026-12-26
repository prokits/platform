# Setpoint course plan: Foundations of Linux

The master plan for the second Setpoint course, second version, rewritten on 26 December 2026 after the owner's feedback on the first. It takes about 20 minutes to read, not counting the lessons table. Lesson authors work from the chapter files in [chapters/](chapters/), the rules in [guidelines.md](guidelines.md), the sourced facts in [facts.md](facts.md), the media list in [media.md](media.md) and the lab requirements in [labs.md](labs.md), which build on the measurements in [lab-environment.md](lab-environment.md). The machine-readable outline is [outline.json](outline.json). It, the tables in section 6 and the chapter files must always agree.

Facts are cited by id (F-U03, F-L07 and so on). Every historical or current claim a lesson makes must come from facts.md, which also lists popular claims that turned out to be false. Current facts were checked on 26 December 2026.

---

## 1. The course in one paragraph

Foundations of Linux teaches Linux on a real Debian 13 server that runs inside the page, from the first command to the kernel underneath. **It is 120 items and about 31.6 hours, in three levels, and a learner can stop after any of them:** Core (10.5 hours: the command line, files, text processing, permissions, processes and bash), Administration (12.6 hours: systemd, packages, storage, networking, SSH, web servers and TLS, security, backups and Ansible, ending with rebuilding the server from nothing) and Internals (8.5 hours: system calls, memory, boot and the kernel, access control, containers built by hand, performance and incident response). The server, `gull`, runs one small real service from the first lesson to the last: a collector that reads a weather sensor on a serial port, an HTTP API, and nginx in front of them. Lessons name the real thing and show the mechanism with real output: the inode behind a file name, the file descriptor table behind a redirection, the system call behind a command, the unit file behind a service, the packet behind a connection. History is told properly: six articles in chapter 2 from Multics to the SCO case, history articles inside the chapters where a story explains a design (systemd, Heartbleed and xz, the Morris worm, failed backups, how the kernel is made), and short sourced notes at the moment the learner meets something odd. Fourteen items are articles, long-form reading with diagrams and code, and fourteen short videos show the mechanisms that move.

### What changed after the owner's feedback

| The owner said | What the plan does now |
|---|---|
| "too abstracted" | Titles name the topic a Linux person would search for: "Inodes, hard links and symbolic links", "Writing a service unit", "Firewalls with nftables". The island story is gone; what remains is a plain running example, one server with one real service (section 5). Lessons show mechanisms with real output and real configuration files instead of metaphors. |
| "you don't need to be that dumb" | The learner is treated as a capable adult who is new to Linux. Each term is defined once and then used. Basics move faster: first commands and the manual are one lab (1.1), the tree and where things live are one lesson (3.1), hidden files are part of 3.2, nano and vim are one lab (3.5). |
| "add more advanced stuff" | The course grows from 68 items (17.7 hours) to 120 (31.6 hours), and every area now reaches a level a working administrator respects (section 8.5). New: inodes and links, file descriptors, regular expressions, sed and awk, bash arrays, traps and locks, ACLs, process states and sessions, service sandboxing, ext4 repair, XFS and Btrfs, LVM, RAID, tcpdump, SSH tunnels and certificates, nginx with TLS, nftables written by hand, restic, Ansible, and a whole Internals level. |
| "have some sections with articles only" | A new kind, `article`: long-form technical reading with diagrams and code, no quiz or lab required. Chapter 2 is articles only; eight other chapters have one article each. |
| "some explainer videos" | Fourteen silent explainers with captions, 45 to 90 seconds each, placed where motion explains a mechanism: a keypress through the terminal, a pipeline, fork and exec, an unlink, a page fault, a system call, boot, a packet through nftables, the TLS handshake, namespaces (section 7.4, shot lists in media.md). |
| "some history lessons too" | Chapter 2 is six history articles. Five more history articles sit where their story explains the topic: 8.2, 9.4, 14.1, 15.1 and 19.6, and 23.4 closes the course with where Linux runs today. The short sourced notes in context stay. |

### What lesson 1.1 shows

Lesson 1.1 ends with a 30-second time-lapse of project 16.4: a blank Debian machine, the learner's Ansible playbook running, restic restoring the data, the services coming up, and the station's page going from "no data" to live readings. Under it, in plain words: "This is the server you are typing on. By the end of the Administration level you can rebuild it from nothing with your own playbook and backups. By the end of Internals you can explain every layer underneath it." The course keeps the promise: 16.4 is that rebuild, checked on the machine.

---

## 2. Open questions for the owner

Each has a recommendation. The plan is written as if every recommendation is accepted.

1. **Length: 31.6 hours.** This is the honest size of "from zero to a level an administrator respects, and then the internals". **Recommendation: keep it, presented as three levels with a clear stopping point after each** (section 4), and release it level by level (section 10). If it must be shorter, the cleanest cut is to publish Internals as a separate follow-on course, leaving 23.1 hours. Inside the levels, five items can go with nothing depending on them, saving 69 minutes: 1.4 (working fast), 7.6 (here-documents and descriptors), 10.5 (XFS and Btrfs), 12.4 (SSH certificates) and 22.4 (perf).
2. **Levels on the site.** The outline has no field for a level. **Recommendation: add `level` ("core", "administration", "internals") to each chapter in outline.json**, a one-line change to scripts/build-outline.mjs, so the course page can show the levels and their stopping points. Until then the levels live in this plan.
3. **What an article page is.** **Recommendation:** an article has no required quiz and never blocks progress. It is complete when the learner reaches the end and presses "Done reading". It may end with two or three unscored "Check yourself" questions and always ends with its sources.
4. **Where the history chapter goes.** **Recommendation: chapter 2, marked "read any time"**, right after the learner has seen `uname` and `/etc/os-release` name Linux, GNU and Debian in 1.3. Nothing later depends on it, so a learner who wants to keep typing can go straight to chapter 3 and come back. The alternative is to move it to the end as an epilogue, where fewer people would read it.
5. **Videos: silent with captions, or narrated.** **Recommendation: silent with on-screen captions**, as planned for robotics: they work with the sound off, captions can be translated, and they need no voice recording. The Remotion kit's style was rejected for the robotics demos; the Linux videos follow the coloured, illustrated style in media.md.
6. **The second machine.** Two machines in one page worked in Node but are not yet tested in a browser, where memory is the worry (lab-environment.md). **Recommendation:** build chapters 11 to 16 for two machines, `gull` and `desk`, and keep a tested fallback: `desk` as a network namespace and container on `gull`. Decide after a browser test on a mid-range laptop.
7. **Phones.** **Recommendation:** articles and lessons work on a phone, with a key bar for the terminal (Tab, Ctrl, arrows, `|`, `~`, `/`, `-`). Labs and projects show their steps and questions on a phone and say "Continue this lab on a laptop", with progress carried by a link. Labs marked `net2` in section 6 are laptop-only until phones are measured.
8. **One machine for the whole course, or a fresh one per lesson.** A saved machine restores in 0.3 to 0.5 seconds. **Recommendation: each lab starts from a saved machine in the state that lab expects**, including the reference results of earlier labs, so one broken setting in chapter 5 cannot break chapter 9. The learner's home directory travels with them. Revisit a fully persistent machine after release 2.
9. **An own-machine flag.** **Recommendation:** add an `ownMachine` field to lessons later; for now `hardware` is `false` everywhere and section 6 marks the own-machine extras.
10. **Certification.** **Recommendation:** do not shape the course around an exam. 23.4 names the common ones (LPI, LFCS, RHCSA) as possible next steps.
11. **"Linux" or "GNU/Linux".** **Recommendation:** the course says "Linux" for the whole system, as most people and most distributions do, and 2.3 and 2.5 explain fairly why the Free Software Foundation asks for "GNU/Linux" (F-G07, F-G08).

---

## 3. Who it is for, and what they can do at the end

**The learner.** An adult who is comfortable with a computer and new to Linux: they may never have opened a terminal, or have only pasted commands they did not understand. They need no programming; bash is taught from the start in chapter 7. They do not need the robotics course. Typical learners: a developer or data analyst who has to work on servers; someone in IT support moving to operations; a robotics student whose robot runs Linux (ROS 2's main platform is Ubuntu, F-C10); someone aiming for a first administration or DevOps job; someone who wants to know how the machine really works.

**What they can do, as things you could watch them do.**

After **Core** (chapter 7), on a Linux machine they have not seen before, the learner:

1. Says which kernel, distribution and tools it runs, and finds out what an unfamiliar command does from the manual.
2. Moves anywhere in the tree, finds files by name, size, age or owner, and explains what a directory entry, an inode and a link are, including why deleting a file that a program still has open frees no space.
3. Answers a question about a large log or data file with one pipeline of grep, regular expressions, sort, uniq, awk or sed, and sends output and errors where they belong.
4. Explains any "Permission denied" from `ls -l`, `id` and the kernel's rules, and sets owners, modes, setgid directories and ACLs for a team.
5. Finds, signals and controls processes and jobs, recognises zombies and stuck processes, and reads `top` and `free` correctly.
6. Writes a bash script with arguments, functions, arrays, traps and a lock that stops safely on errors and passes shellcheck.

After **Administration** (chapter 16), on a server they are responsible for:

7. Runs a program as a sandboxed systemd service that restarts when it fails, schedules jobs with timers, and finds the cause of a failure in the journal.
8. Installs, updates and removes software, explains how apt decides to trust a repository, and sets up automatic security updates.
9. Frees a full disk safely; adds a disk with a partition, a filesystem and an fstab entry that survives a reboot; grows an LVM volume while it is mounted; rebuilds a RAID 1 array after a disk fails; repairs a damaged ext4 filesystem.
10. Reads addresses, routes, DNS answers and listening sockets, captures packets with tcpdump, and finds the layer where a connection fails.
11. Administers the server from another machine over SSH with keys, tunnels and certificates.
12. Serves a page and an API through nginx over HTTPS, with certificates from their own certificate authority.
13. Writes an nftables firewall, hardens SSH and accounts without locking themselves out, and passes an audit.
14. Backs up with tar, rsync and restic, restores exactly what was lost with its owners and permissions, and runs backups that report their own failure.
15. Rebuilds the whole server on a blank machine from an Ansible playbook and backups.

After **Internals** (chapter 23):

16. Explains what a system call is, finds why a program fails with strace, and follows file descriptors and shared libraries to what they point at.
17. Explains virtual memory, page faults and the page cache, and reads and steers the OOM killer.
18. Explains each stage of boot, recovers a machine that will not boot, and works with kernel modules, sysctl and udev.
19. Grants capabilities instead of root, confines a program with AppArmor, reads an SELinux denial, and records changes with auditd.
20. Builds a container by hand from namespaces, a cgroup and a veth pair, and says what Docker and Kubernetes add.
21. Finds the resource that limits a slow system with the USE method and standard tools.
22. Runs an incident from the first alert to a written postmortem.

At any point, from **chapter 2**: tells the history from Multics to the SCO case with dates and sources, and corrects the common myths.

---

## 4. Three levels, and where to stop

| Level | Chapters | Items | Hours | Ends with | Stop here if |
|---|---|---|---|---|---|
| **Core** | 1 to 7 | 41 | 10.5 | 7.7, a maintenance script the checker attacks, and 7.8, a checkpoint on the whole level | You use Linux as a developer, data scientist or robotics engineer and want to be fluent at the command line and in bash. |
| **Administration** | 8 to 16 | 48 | 12.6 | 16.4, rebuilding the server from nothing | You run servers, or want a first operations, support or DevOps role. |
| **Internals** | 17 to 23 | 31 | 8.5 | 23.3, an incident under time pressure | You debug below the surface, work with containers or performance, or want to understand the whole machine. |
| **Whole course** | 1 to 23 | 120 | 31.6 | | |

**What the hours mean.** They are the sum of the item times in outline.json: reading, interactives and lab work at a steady pace, the same convention as the robotics course. A learner who explores or gets stuck in a lab will take longer.

**Shorter routes.** Chapter 2 (1.6 hours of history) can be read at any time and nothing depends on it, so the hands-on part of Core is 8.9 hours. Each level assumes the levels before it. Inside Internals, chapters 17 and 18 come first; chapters 19 to 22 can then be taken in any order; chapter 23 comes last.

---

## 5. The running example: one server, one real service

There is no story. There is one server the learner is responsible for from lesson 1.1, with one small real service on it, and the problems an inherited server really has.

**The machine.** `gull` is a Debian 13 server running in the page: Debian 13.8 programs on Debian 12's 32-bit Linux 6.1 kernel, because Debian 13 has no 32-bit kernel (F-C07, lab-environment.md), 256 MB of memory, a 2 GB disk, systemd. The learner's account is `learner`, with sudo; the prompt reads `learner@gull:~$`. From chapter 11 a second machine, `desk`, is the administrator's workstation on the same network.

**The service.** Three programs, written for the course in C so that their system calls are short and readable in strace:

- `station-collect` reads a weather sensor on the serial port `/dev/ttyS1` (fed by the page) and appends a line every 10 seconds to `/var/lib/station/readings/YYYY-MM-DD.csv`: time, wind, gust, direction, temperature, pressure, wave height and a flag. That is 8,640 lines a day. The machine holds the last 30 days as daily files and the year before as monthly compressed archives; one day has a three-hour gap.
- `station-api` answers HTTP on 127.0.0.1:8080 with the latest reading and daily summaries as JSON.
- nginx, installed by the learner in 9.2, serves the station's status page and, from 13.2, passes `/api/` to `station-api`.

Settings are in `/etc/station/station.conf`. The data gives chapters 3 and 4 real files to search and summarise; the serial port gives chapter 3 a device to read and chapter 19 a device to name with udev; the programs give chapter 8 services to write, chapter 17 something to trace and chapter 21 something to put in a container.

**What is wrong when the learner arrives.** Each fault is found and fixed where its topic is taught, so the server gets better as the learner does.

| At the start | Found in | Fixed in |
|---|---|---|
| The settings file can be changed only by root, and its units are wrong | 3.5 | 5.3 |
| The readings belong to `pat`, the previous administrator's account | 5.1 | 5.2 |
| The collector is started by an `@reboot` line in `pat`'s crontab, runs as `pat`, and stays dead when it crashes | 6.1 | 8.3 |
| A nightly backup job fills the disk at 03:00 and the collector dies until it frees the space | 8.4 | 10.1 |
| The nginx site file that ships with the station's software, enabled in 9.2, listens only on 127.0.0.1, so `desk` cannot see the page | 11.3 | 11.3 |
| Password logins over SSH, a weak password on `pat`, no firewall | 14.2 | 14.3 to 14.5 |
| No backups at all | 15.1 | 15.2 to 15.5 |
| Nothing is written down, so nobody could rebuild the server | 16.1 | 16.4 |

The only other accounts are `pat`, left behind, and two colleagues' accounts the learner creates in chapter 5, `amara` and `tomas`, in the group `devs`.

---

## 6. Chapters and lessons

Kinds: **lesson** (one idea, with interactives and a live terminal for short tries), **article** (long-form reading with diagrams and code; no quiz or lab required), **lab** (built around a task on the machine, checked by inspecting the machine afterwards), **project** (an open task checked on the machine, often with faults injected), **checkpoint** (mixed review, no new ideas). "Own" means the item ends with an optional part on the learner's own Linux; every item is complete without it.

"Needs" names a capability the item depends on that lab-environment.md has **not** yet confirmed. Everything else the labs use was measured working. Each has a fallback in labs.md.

- `serial`: the page feeding the emulator's second serial port as the sensor. Fallback: a program inside the machine writes readings to a pseudo-terminal.
- `net2`: two machines in one browser page (worked in Node only). Fallback: `desk` as a network namespace and container on `gull`, which was tested.
- `gcc`: compiling C. The test image could not install `libc6-dev`; this is a build fix, not a limit.
- `lvm-snapshot`: LVM snapshots. Creating and growing volumes worked.
- `swap`: a swap file.
- `tls-proxy`: nginx as a TLS reverse proxy. nginx and openssl each worked.
- `ansible-speed`: a whole playbook against a second machine. `ansible localhost -m ping` took up to 21 seconds.
- `kexec`: booting a changed kernel command line or initramfs from inside the machine. Fallback: the page restarts the emulator with the changed command line, a 25 to 28 second cold boot.
- `perf-record`: sampling with `perf record`. `perf stat` with software events worked; hardware counters do not exist in the emulator.

### Chapters

| # | Slug | Title | Items | Minutes | Level | History it carries |
|---|---|---|---|---|---|---|
| 1 | `command-line` | The command line | 4 | 53 | Core | Teleprinters and the tty; the three projects named in `uname` and `/etc/os-release` |
| 2 | `unix-history` | History: from Multics to Linux | 6 | 94 | Core | The whole chapter: Multics, Bell Labs, Berkeley, GNU, Linux, distributions, SCO |
| 3 | `filesystem` | Files and the filesystem | 5 | 74 | Core | `/usr/bin` born from a full disk; dotfiles by accident; devices as files (1974); vi and the ADM-3A |
| 4 | `text-processing` | Text processing and pipelines | 7 | 118 | Core | grep's name; pipes in one night; why there is a standard error |
| 5 | `permissions` | Users, groups and permissions | 6 | 86 | Core | Time-sharing; the 1979 password paper; sudo in 1980; the patented setuid bit |
| 6 | `processes` | Processes and signals | 5 | 72 | Core | fork in 27 lines of assembler; "hang up" |
| 7 | `bash` | Bash scripting | 8 | 133 | Core | The Bourne shell and bash; `#!`; Shellshock |
| 8 | `systemd` | systemd, services and logs | 7 | 102 | Administration | Init scripts to systemd (article); daemons; syslog; time in sixtieths of a second; 2038 |
| 9 | `packages` | Packages and software | 5 | 72 | Administration | dpkg and APT; Heartbleed and the xz backdoor (article) |
| 10 | `storage` | Disks, filesystems, LVM and RAID | 7 | 103 | Administration | The 512 KB disk of 1971; ext2 to ext4; no `mount` in Linux 0.01 |
| 11 | `networking` | Networking | 5 | 73 | Administration | HOSTS.TXT and DNS; net-tools to iproute2 |
| 12 | `ssh` | SSH and remote administration | 5 | 71 | Administration | A sniffing attack in 1995 and port 22; OpenSSH; rsync |
| 13 | `web-and-tls` | Web servers, reverse proxies and TLS | 4 | 59 | Administration | SSL to TLS 1.3 |
| 14 | `security` | Security and hardening | 6 | 100 | Administration | The Morris worm (article); firewalls from ipfwadm to nftables |
| 15 | `backups` | Backups and recovery | 5 | 73 | Administration | tar's tapes; GitLab 2017 and Toy Story 2 (article) |
| 16 | `config-management` | Configuration management with Ansible | 4 | 104 | Administration | From hand-built servers to CFEngine, Puppet and Ansible |
| 17 | `syscalls` | System calls and the kernel interface | 4 | 60 | Internals | The First Edition's system calls |
| 18 | `memory` | Memory | 3 | 44 | Internals | Virtual memory reaches Unix on the VAX |
| 19 | `boot-and-kernel` | Boot, the kernel and devices | 6 | 86 | Internals | How the kernel is developed (article); Git in 2005 |
| 20 | `access-control` | Access control in depth | 5 | 68 | Internals | Where SELinux and AppArmor came from |
| 21 | `containers` | Namespaces, cgroups and containers | 5 | 104 | Internals | chroot (1979) to Docker (2013) |
| 22 | `performance` | Performance | 4 | 57 | Internals | The USE method |
| 23 | `incidents` | Troubleshooting and incidents | 4 | 88 | Internals | The 75-cent error; the half-second that exposed xz; Linux on Mars (article) |
| | **Core (chapters 1 to 7)** | | **41** | **630 (10.5 h)** | | |
| | **Administration (chapters 8 to 16)** | | **48** | **757 (12.6 h)** | | |
| | **Internals (chapters 17 to 23)** | | **31** | **507 (8.4 h)** | | |
| | **Whole course** | | **120** | **1,894 (31.6 h)** | | |

### Lessons

| # | Chapter slug | Lesson slug | Title | Kind | Min | Own | Needs |
|---|---|---|---|---|---|---|---|
| 1.1 | command-line | first-commands | Commands, options and the manual | lab | 14 | yes |  |
| 1.2 | command-line | terminals-and-shells | Terminals, shells and the kernel | lesson | 15 | yes |  |
| 1.3 | command-line | kernel-and-distribution | Kernel, userland and distribution | lesson | 12 | yes |  |
| 1.4 | command-line | working-fast | Working fast: completion, history and keys | lab | 12 | yes |  |
| 2.1 | unix-history | multics-to-unix | Multics to Unix, 1964 to 1974 | article | 18 | no |  |
| 2.2 | unix-history | bsd-and-the-unix-wars | Berkeley, AT&T and the Unix wars | article | 16 | no |  |
| 2.3 | unix-history | gnu-and-free-software | GNU and free software | article | 14 | no |  |
| 2.4 | unix-history | linux-1991 | Linux, 1991 to 1994 | article | 18 | no |  |
| 2.5 | unix-history | distributions | Distributions, from SLS to Ubuntu | article | 15 | no |  |
| 2.6 | unix-history | sco-and-linux-in-business | SCO, IBM and Linux in business | article | 13 | no |  |
| 3.1 | filesystem | the-tree | The directory tree and where things live | lesson | 15 | yes |  |
| 3.2 | filesystem | file-operations | Creating, copying, moving and finding files | lab | 15 | yes |  |
| 3.3 | filesystem | inodes-and-links | Inodes, hard links and symbolic links | lab | 15 | yes |  |
| 3.4 | filesystem | devices-proc-sys | Devices, /proc and /sys | lesson | 14 | yes | serial |
| 3.5 | filesystem | editors | Editing files: nano and vim | lab | 15 | yes |  |
| 4.1 | text-processing | reading-and-searching | Reading and searching text | lab | 14 | no |  |
| 4.2 | text-processing | streams-and-redirection | Standard streams and redirection | lesson | 15 | yes |  |
| 4.3 | text-processing | pipes | Pipes and pipelines | lesson | 15 | yes |  |
| 4.4 | text-processing | regular-expressions | Regular expressions | lab | 15 | no |  |
| 4.5 | text-processing | sort-cut-uniq | Sorting, columns and counting | lab | 14 | no |  |
| 4.6 | text-processing | sed-and-awk | sed and awk | lab | 15 | no |  |
| 4.7 | text-processing | data-report | Project: a report from raw data | project | 30 | no |  |
| 5.1 | permissions | permission-bits | Ownership and permission bits | lesson | 15 | yes |  |
| 5.2 | permissions | chmod-chown-umask | chmod, chown and umask | lab | 14 | yes |  |
| 5.3 | permissions | root-and-sudo | Root, su and sudo | lesson | 14 | yes |  |
| 5.4 | permissions | users-and-groups | Managing users and groups | lab | 15 | no |  |
| 5.5 | permissions | special-bits | setuid, setgid and the sticky bit | lab | 15 | no |  |
| 5.6 | permissions | acls | Access control lists | lab | 13 | no |  |
| 6.1 | processes | process-basics | Processes and the process tree | lesson | 15 | yes |  |
| 6.2 | processes | signals | Signals and kill | lab | 14 | no |  |
| 6.3 | processes | jobs-and-sessions | Jobs, sessions and terminals | lab | 15 | yes |  |
| 6.4 | processes | process-states | Process states, zombies and orphans | lab | 14 | no |  |
| 6.5 | processes | top-and-load | top, load average and memory | lesson | 14 | yes |  |
| 7.1 | bash | expansion-and-quoting | How bash reads a command line | lesson | 15 | yes |  |
| 7.2 | bash | environment-and-path | Variables, the environment and PATH | lab | 14 | yes |  |
| 7.3 | bash | first-scripts | Scripts, arguments and exit codes | lab | 15 | no |  |
| 7.4 | bash | loops-functions-arrays | Loops, functions and arrays | lab | 15 | no |  |
| 7.5 | bash | robust-scripts | Robust scripts: errors, traps and locks | lesson | 15 | no |  |
| 7.6 | bash | advanced-redirection | Here-documents, process substitution and descriptors | lab | 14 | no |  |
| 7.7 | bash | maintenance-script | Project: a maintenance script | project | 30 | no |  |
| 7.8 | bash | core-checkpoint | Checkpoint: the command line | checkpoint | 15 | no |  |
| 8.1 | systemd | units-and-targets | Units, targets and systemctl | lesson | 15 | yes |  |
| 8.2 | systemd | init-to-systemd | From init scripts to systemd | article | 14 | no |  |
| 8.3 | systemd | writing-a-service | Writing a service unit | lab | 15 | no |  |
| 8.4 | systemd | the-journal | The journal and log files | lab | 15 | yes |  |
| 8.5 | systemd | service-sandboxing | Sandboxing a service | lab | 15 | no |  |
| 8.6 | systemd | timers-and-cron | Timers and cron | lab | 15 | yes |  |
| 8.7 | systemd | time-and-ntp | Time, time zones and NTP | lesson | 13 | no |  |
| 9.1 | packages | packages-and-repositories | Packages, repositories and signatures | lesson | 15 | no |  |
| 9.2 | packages | apt | Installing, inspecting and removing software | lab | 14 | yes |  |
| 9.3 | packages | updates | Updates and unattended upgrades | lab | 14 | yes |  |
| 9.4 | packages | heartbleed-and-xz | Heartbleed, xz and trusting software | article | 15 | no |  |
| 9.5 | packages | other-package-managers | dnf, apk, pacman and building from source | lesson | 14 | yes | gcc |
| 10.1 | storage | disk-space | Disk space: df, du and a full disk | lab | 15 | yes |  |
| 10.2 | storage | block-devices | Block devices and partitions | lesson | 14 | yes |  |
| 10.3 | storage | filesystems-and-mounts | Filesystems, mounts and fstab | lab | 15 | no |  |
| 10.4 | storage | ext4-internals | Inside ext4: inodes, extents and the journal | lab | 15 | no |  |
| 10.5 | storage | xfs-and-btrfs | XFS and Btrfs | lab | 14 | yes |  |
| 10.6 | storage | lvm | LVM: volumes that can grow | lab | 15 | no | lvm-snapshot |
| 10.7 | storage | raid | Software RAID with mdadm | lab | 15 | no |  |
| 11.1 | networking | addresses-and-routes | Interfaces, addresses and routes | lesson | 15 | yes |  |
| 11.2 | networking | dns | Names and DNS | lab | 14 | yes | net2 |
| 11.3 | networking | ports-and-sockets | TCP, UDP, ports and sockets | lab | 14 | no | net2 |
| 11.4 | networking | tcpdump | Watching packets with tcpdump | lab | 15 | no | net2 |
| 11.5 | networking | network-troubleshooting | Finding where a connection fails | lab | 15 | no | net2 |
| 12.1 | ssh | ssh-basics | How SSH works | lesson | 14 | yes | net2 |
| 12.2 | ssh | ssh-keys | Keys, agents and client configuration | lab | 15 | yes | net2 |
| 12.3 | ssh | ssh-tunnels | Port forwarding and jump hosts | lab | 15 | yes | net2 |
| 12.4 | ssh | ssh-certificates | SSH certificates | lab | 14 | no | net2 |
| 12.5 | ssh | file-transfer | Copying files: scp, sftp and rsync | lab | 13 | yes | net2 |
| 13.1 | web-and-tls | http | HTTP by hand | lesson | 14 | yes |  |
| 13.2 | web-and-tls | nginx | nginx as a web server and reverse proxy | lab | 15 | yes |  |
| 13.3 | web-and-tls | tls | TLS and certificates | lesson | 15 | yes |  |
| 13.4 | web-and-tls | https | HTTPS with your own certificate authority | lab | 15 | yes | net2, tls-proxy |
| 14.1 | security | morris-worm | The Morris worm and what it taught | article | 13 | no |  |
| 14.2 | security | reading-attacks | Reading attacks in the logs | lab | 14 | yes |  |
| 14.3 | security | nftables | Firewalls with nftables | lab | 15 | yes | net2 |
| 14.4 | security | ssh-hardening | Hardening SSH and accounts | lab | 14 | yes | net2 |
| 14.5 | security | least-privilege | Least privilege: sudo rules and service accounts | lab | 14 | no |  |
| 14.6 | security | hardening-project | Project: harden and audit the server | project | 30 | yes | net2 |
| 15.1 | backups | backup-failures | Backups that failed | article | 13 | no |  |
| 15.2 | backups | tar-and-rsync | Backups with tar and rsync | lab | 15 | yes |  |
| 15.3 | backups | restic | Encrypted, deduplicated backups with restic | lab | 15 | yes | net2 |
| 15.4 | backups | restore | Restoring files, directories and settings | lab | 15 | no |  |
| 15.5 | backups | scheduled-backups | Scheduled backups that report failure | lab | 15 | no |  |
| 16.1 | config-management | ansible-basics | Configuration management and Ansible | lesson | 14 | yes |  |
| 16.2 | config-management | playbooks | Writing a playbook | lab | 15 | yes | net2, ansible-speed |
| 16.3 | config-management | templates-and-roles | Templates, handlers and roles | lab | 15 | no | net2, ansible-speed |
| 16.4 | config-management | rebuild | Project: rebuild the server from nothing | project | 60 | yes | net2, ansible-speed |
| 17.1 | syscalls | system-calls | User space, kernel space and system calls | lesson | 15 | yes |  |
| 17.2 | syscalls | strace | Tracing programs with strace | lab | 15 | yes |  |
| 17.3 | syscalls | file-descriptors | File descriptors in depth | lab | 15 | no |  |
| 17.4 | syscalls | executables-and-libraries | Executables, shared libraries and the loader | lesson | 15 | yes | gcc |
| 18.1 | memory | virtual-memory | Virtual memory and page faults | lesson | 15 | yes |  |
| 18.2 | memory | page-cache-and-swap | The page cache, swap and free | lab | 14 | yes | swap |
| 18.3 | memory | oom-killer | Running out: overcommit and the OOM killer | lab | 15 | no |  |
| 19.1 | boot-and-kernel | boot-process | How Linux boots | lesson | 15 | yes |  |
| 19.2 | boot-and-kernel | rescue-modes | The kernel command line and rescue modes | lab | 15 | yes | kexec |
| 19.3 | boot-and-kernel | initramfs | Inside the initramfs | lab | 13 | no | kexec |
| 19.4 | boot-and-kernel | modules-sysctl-dmesg | Kernel modules, sysctl and dmesg | lab | 14 | yes |  |
| 19.5 | boot-and-kernel | udev | Devices and udev | lab | 14 | no | serial |
| 19.6 | boot-and-kernel | kernel-development | How the kernel is made | article | 15 | yes |  |
| 20.1 | access-control | capabilities | Capabilities: root in pieces | lab | 14 | no |  |
| 20.2 | access-control | pam | PAM: how logins are checked | lesson | 14 | no |  |
| 20.3 | access-control | apparmor | AppArmor: confining a program | lab | 15 | no |  |
| 20.4 | access-control | selinux | SELinux: labels, types and denials | article | 12 | no |  |
| 20.5 | access-control | auditd | Auditing with auditd | lab | 13 | no |  |
| 21.1 | containers | namespaces | Namespaces | lab | 15 | yes |  |
| 21.2 | containers | cgroups | Control groups | lab | 15 | yes |  |
| 21.3 | containers | virtual-networks | veth pairs, bridges and NAT | lab | 15 | no |  |
| 21.4 | containers | container-by-hand | Project: a container by hand | project | 45 | yes |  |
| 21.5 | containers | docker-and-kubernetes | What Docker and Kubernetes add | article | 14 | no |  |
| 22.1 | performance | use-method | A method for performance: USE | lesson | 14 | yes |  |
| 22.2 | performance | cpu-and-scheduling | CPU and the scheduler | lab | 14 | no |  |
| 22.3 | performance | disk-io | Disk I/O | lab | 14 | no |  |
| 22.4 | performance | perf | Profiling with perf | lab | 15 | yes | perf-record |
| 23.1 | incidents | troubleshooting-method | A method for when things break | lesson | 14 | no |  |
| 23.2 | incidents | broken-servers | Three broken servers | lab | 15 | no |  |
| 23.3 | incidents | incident-drill | Project: an incident under time pressure | project | 45 | no |  |
| 23.4 | incidents | linux-today | Where Linux runs, and where to go next | article | 14 | no |  |

**Totals.** 120 items: 29 lessons, 14 articles, 70 labs, 6 projects and 1 checkpoint. 61 have an optional own-machine part. 1,894 minutes, about 31.6 hours.

---

## 7. How the course is built

### 7.1 Mechanisms from the first chapter

Depth is not saved for the Internals level. Core already shows what is underneath: the serial line and pseudo-terminal behind the prompt (1.2), the inode behind a file name (3.3), the device files behind `/dev` and the kernel's own files in `/proc` and `/sys` (3.4), the file descriptor table behind a redirection (4.2), `pipe`, `fork` and `dup2` behind a pipeline (4.3), the kernel's permission check in the order it is made (5.1), process states and sessions (6.3, 6.4), and the exact order of bash's expansions (7.1). Administration shows the unit file, the journal's fields, the signed index behind `apt update`, the partition table, the packet. Internals then takes each of those one layer lower. A term is defined once, where it first matters, and used without apology afterwards.

### 7.2 Kinds of item, and when each is used

Lessons carry one idea with an interactive and a live terminal. Labs carry most of the course (70 items) because administration is learned by doing it, and every lab is checked on the machine. Projects come at the end of a level or a big chapter: the report from raw data (4.7), the maintenance script (7.7), hardening (14.6), the rebuild (16.4), the container by hand (21.4) and the incident drill (23.3).

Articles are used where reading is the best form, never as filler: history (chapter 2, 8.2, 9.4, 14.1, 15.1, 19.6, 23.4), and the two subjects the machine cannot show, SELinux (20.4; Debian uses AppArmor) and what Docker and Kubernetes add (21.5). An article has diagrams, real code or configuration, figures from primary sources, and its sources at the end.

### 7.3 History

Three layers. **Chapter 2** tells the story from Multics to Linux in business as six articles, read in order or at any time. **History articles in their chapters** tell the story where it explains the design in front of the learner: why systemd replaced init scripts and why that was a fight (8.2), what Heartbleed and the xz backdoor showed about trusting software (9.4), the Morris worm (14.1), backups that were not there (15.1), how the kernel is made (19.6), and where Linux runs now (23.4). **Short notes in context** stay where the learner meets something odd: `/usr/bin` from a full disk (3.1), the dot that hides files (3.2), the ADM-3A keyboard behind vi's `hjkl` (3.5), pipes in one night (4.3), "hang up" (6.2), port 22 (12.1). Each note pins a dated card to a course-wide timeline the learner can open from the course map.

Every story comes from facts.md with its source and confidence. Lessons quote the people involved where possible (Torvalds's 1991 post, McIlroy's memo, Ylönen's email to IANA) and say "he later recalled" when the only source is someone's memory decades later. facts.md section 9 lists the myths writers must not repeat.

### 7.4 Videos

Fourteen silent explainers with captions, 45 to 90 seconds, only where motion explains a mechanism that a still cannot. Shot lists are in media.md.

| Video | Item | What moves |
|---|---|---|
| V1 | 1.2 | A keypress through the terminal, the serial line or pseudo-terminal, the line discipline and bash, and the echo back |
| V2 | 2.5 | Fifty years of the Unix and Linux family tree, growing and branching |
| V3 | 2.2 | How Unix spread: tapes from Bell Labs to universities, Berkeley's branch, the lawsuit |
| V4 | 3.3 | Names, inodes and blocks: what `ln`, `rm` and an open file do to the link count |
| V5 | 4.3 | A pipeline running: three processes, two pipes, every stage at once, SIGPIPE |
| V6 | 6.1 | fork and exec: the shell copies itself and the copy becomes another program |
| V7 | 11.1 | A request's path from `desk` to `gull`: ARP, the routing decision, the reply |
| V8 | 12.2 | Public-key login: a signature proves who you are without sending the key |
| V9 | 13.3 | The TLS 1.3 handshake |
| V10 | 14.3 | A packet through netfilter's hooks and nftables' chains |
| V11 | 17.1 | A system call: from `read()` in a program to the kernel and back |
| V12 | 18.1 | A page fault, then copy-on-write after fork |
| V13 | 19.1 | From power to prompt: firmware, kernel, initramfs, systemd |
| V14 | 21.1 | Namespaces: one kernel, several views of it |

### 7.5 Checks inspect the machine

Tasks are checked by asking the machine questions afterwards, never by matching what was typed: does the file exist, who owns it, does the unit come back after `systemctl kill -s KILL`, does `curl` from `desk` get the page, does the firewall drop a probe, does the restored file match its checksum. Any command that reaches the right state passes. Questions whose answers come from the machine ("which system call failed, and with which error?") are checked against the machine's own answer. Projects inject faults and check that the learner's work survives them.

### 7.6 Recall

Lessons and labs end with three recall questions: one on this item, one on a nearby item, one far back, as in the robotics course. Wrong answers are the ones people really give, each with feedback. Articles have no required questions.

---

## 8. Decisions, with reasons

### 8.1 Order

**Core** starts at the prompt (1), offers the history (2), then files (3) and text (4), because those are what a new user does first. Permissions (5) and processes (6) come before bash (7) because scripts need `chmod +x` and the exit status, and `trap` needs signals; bash then ends the level with a project and a checkpoint. **Administration** follows the order in which a real server's problems arrive: a program that must keep running (systemd, 8), software to install and patch (9), storage running out (10), then the network (11), remote access (12), a public web service (13), the attackers a public service attracts (14), backups (15), and finally writing the whole server down so it can be rebuilt (16). **Internals** goes from the boundary every program crosses (system calls, 17) to memory (18), the boot and the kernel (19), access control below the permission bits (20), containers, which combine all of it (21), performance (22), and an incident that needs everything (23).

### 8.2 Distribution and tools

- **Debian 13 in the lab, measured.** Debian 13 with systemd boots in the page in 25 to 28 seconds and restores from a saved state in under half a second (lab-environment.md). apt, systemd, bash and the Debian layout are what learners meet on Debian, Ubuntu, Raspberry Pi OS and most cloud images. Ubuntu cannot run in a 32-bit emulator, and its differences are taught where they bite: the first user gets sudo at install (5.3), netplan (11.1), ufw installed by default (14.3), snap (9.5).
- **The kernel version.** `uname -r` says 6.1 while `/etc/os-release` says Debian 13. Lesson 1.3 uses this as a lesson in itself: the kernel and the rest of the system are separate pieces, and here they come from different Debian releases.
- **Fedora and RHEL.** A standard callout, "On Fedora and RHEL", gives the equivalent wherever a command differs: dnf, firewalld, the `wheel` group, SELinux as a second cause of "Permission denied". 9.5 compares the families, 10.5 covers XFS, Red Hat's default filesystem, and 20.4 covers SELinux.
- **Tools.** The tool a learner meets on a current system, with the older one named once so old guides make sense: `ip` and `ss` (net-tools' `ifconfig` and `netstat`, F-A20); the journal with `/var/log`; nftables written by hand, then ufw and firewalld as the front ends people use (14.3); systemd timers and cron (8.6); tar, rsync and restic (chapter 15); Ansible (chapter 16).
- **Shell.** bash, the default login shell on Debian and Ubuntu. 7.5 explains `/bin/sh` (dash on Debian) and why a script's first line matters.

### 8.3 The lab machine

Every item with hands-on work has the real machine in the page, restored from a saved state in the condition that item expects. Measured on 26 December 2026: a saved machine is 20.4 MB compressed and restores in 0.29 to 0.51 seconds in Chromium, Firefox and WebKit; the first command answers in 12 to 19 ms; `man ls` takes under 2 seconds and `systemctl restart nginx` about 1 second; installing a package from the local source takes 6 to 9 seconds; a reboot takes 32 seconds. strace, systemd, cgroup limits, a second disk, LVM, RAID 1, XFS, Btrfs, namespaces, a container by hand, nftables, tcpdump, two machines with SSH (in Node), AppArmor, auditd, file capabilities, openssl and Ansible against localhost all worked. bpftrace, perf's hardware counters and anything 64-bit cannot work. The untested items are marked in section 6, each with a fallback in labs.md, which also lists what the build has to do that the test image did not (set the clock after a restore, restore file capabilities, give two machines different identities, fix the C library headers, sign the local package source).

### 8.4 The learner's own Linux

Every item is complete in the browser, and the learner's own Linux is an optional, clearly marked extra at the end of 61 items. The guide recommends, in order: a virtual machine running Ubuntu Server 26.04 LTS (F-C02), closest to a real server and safe to break; WSL 2 on Windows, quickest to start but with no real disks and a different network; a Raspberry Pi; a small cloud server, which has a real public address and real attackers, so only after chapter 14.

Five things cannot be learned fully in the browser, and the course says so where they come up: **installing Linux** (an optional guide installs Ubuntu Server in a virtual machine); **GRUB**, because the lab machine boots its kernel without a boot loader (19.1 explains GRUB with real screens and configuration, and 19.2's own-machine part uses it); **a server on the real internet**, with real attackers, real DNS and certificates from Let's Encrypt (14.2, 13.4); **hardware performance counters and eBPF** (22.4); and **building a kernel**, which takes too long in an emulator (19.6).

### 8.5 How deep each area goes

| Area | Where | The learner ends able to | Beyond this course |
|---|---|---|---|
| Shell and text | 1, 3, 4 | Answer real questions with pipelines, regular expressions, sed and awk | awk as a language, Perl or Python for text |
| Bash | 7 | Write robust scripts with functions, arrays, traps and locks | Large programs in bash (use another language) |
| Permissions and access | 5, 14.5, 20 | Use modes, ACLs, sudo rules, capabilities, AppArmor; read SELinux | Writing SELinux policy, LDAP, Kerberos |
| Processes and services | 6, 8 | Write, sandbox, schedule and debug systemd units | Writing daemons |
| Storage | 10 | Partition, format, mount, repair, LVM, RAID 1, XFS and Btrfs | Encryption, ZFS, network storage, quotas |
| Networking | 11, 12, 13 | Configure and debug addresses, DNS, sockets, packets, SSH, nginx and TLS | Routing protocols, VPNs, running DNS or mail servers |
| Security | 14, 20 | Harden and audit a server; firewall by hand | Penetration testing, compliance frameworks |
| Backups and configuration | 15, 16 | Back up, restore and rebuild with restic and Ansible | Large-scale configuration management |
| Internals | 17 to 22 | Explain and observe system calls, memory, boot, kernel, namespaces, cgroups, performance | Kernel programming, eBPF |

### 8.6 Videos

Fourteen, listed in section 7.4, 45 to 90 seconds each, about 15 minutes in all. Every video has a still or interactive fallback in its lesson, so an item can ship before its video.

### 8.7 The two model lessons

Written at full depth in their chapter files as the standard for other writers: **2.4 Linux, 1991 to 1994**, an article built from primary sources (the first post, the 0.01 release notes, the Tanenbaum debate), and **17.2 Tracing programs with strace**, a lab in which a service fails with a useless error message and the system calls show why.

---

## 9. What is left out

Named so nobody adds them by accident. Several appear in 23.4 as next steps.

- Installing Linux on real hardware, dual booting and repairing a boot loader on disk (an optional guide covers installing in a virtual machine).
- The desktop: GNOME, KDE, graphical applications.
- Running Docker, Podman or Kubernetes day to day; any one cloud provider's tools; Terraform. 21.5 explains what these add to what the learner built.
- eBPF and bpftrace (no 32-bit package), and perf's hardware counters (own machine only).
- Disk encryption, ZFS, NFS, Samba, iSCSI and disk quotas.
- Running mail, DNS or database servers; LDAP, Active Directory, Kerberos and FreeIPA. dnsmasq appears only as a lab tool.
- VPNs (WireGuard is named), VLANs, bonding, routing protocols, and IPv6 beyond reading addresses and routes.
- Writing kernel modules or drivers. Building a kernel is an own-machine part of 19.6.
- Programming languages other than bash; git beyond a mention.
- Monitoring systems and central logging (named in 22.1 and 23.4).
- Exam preparation.

---

## 10. Build order and the first slice

| Release | Chapters | Items | Hours | What it needs from the lab |
|---|---|---|---|---|
| 1 | 1 to 4 | 22 | 5.7 | The measured base machine, the sensor feed (or its fallback); videos V1 to V5 |
| 2 | 5 to 7 | 19 | 4.9 | Several accounts, sudo with a password, a second login over `ssh localhost` for sessions; V6. Completes Core |
| 3 | 8 to 10 | 19 | 4.6 | systemd, the journal with history, a signed local package source, a 128 MB second disk |
| 4 | 11 to 16 | 29 | 8.0 | Two machines (or the fallback), Ansible; V7 to V10. Completes Administration |
| 5 | 17 to 23 | 31 | 8.5 | Already measured, apart from the items marked in section 6; V11 to V14 |

**The first slice is release 1**: chapters 1 to 4, 5.7 hours, a complete short course on the command line, text processing and Unix history. It needs nothing the lab spike did not already show, and chapter 2's six articles cost no lab work at all.

**Items most likely to lose people, and what the plan does about each.**

- **1.2 Terminals, shells and the kernel**, abstract in the first hour: kept concrete with `tty`, `stty` and `ps` on the learner's own session, and video V1.
- **4.4 Regular expressions and 4.6 sed and awk**: an interactive that shows matches and awk's fields and variables line by line on the real data.
- **7.1 How bash reads a command line**: an interactive that shows each expansion stage of the learner's own line.
- **10.6 LVM**: a disk map interactive that draws physical volumes, the volume group and logical volumes from the learner's machine.
- **11.1 Addresses and routes**: a subnet calculator, and video V7.
- **13.3 TLS**: video V9, and a certificate-chain explorer built from the learner's own certificates in 13.4.
- **17.1 and 18.1**, the first Internals lessons: videos V11 and V12, and strace on commands the learner already knows.
- **21.4 A container by hand**, 45 minutes: split into five checked stages, so progress survives a break.
