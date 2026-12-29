# Chapter 3: Files and the filesystem

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Briefs for the five items of `filesystem`. Read with [linux-lab.md](../../../authoring/linux-lab.md) (how labs work and how to
capture real output), [guidelines.md](../guidelines.md), [facts.md](../facts.md) and the finished lessons of chapter 1, which set
the voice and the depth: `content/command-line/`. Titles, summaries and minutes are in `content/linux-course.ts`.

What the learner has: commands, options and the manual (1.1), what a terminal and a shell do (1.2), kernel and userland
(1.3), completion and history (1.4), `echo … > file` and `>>` as recipes. They may have read chapter 2. They have not met
pipes, redirection of errors, wildcards, permissions or an editor. `2>/dev/null` may be given with one sentence ("throws
the error messages away") and a link to 4.2.

## 3.1 The directory tree and where things live (`the-tree`, lesson, 15 min)

- **Opens on** `cat /var/lib/station` answering `Is a directory`, or on `cd` to a place and the prompt changing. Within a minute the learner is moving about.
- **Absolute and relative paths.** `pwd`, `cd`, `..`, `.`, `~`, `cd -`. The mechanism: the kernel keeps one current directory for each process, and every path without a leading `/` starts there. Show it: `readlink /proc/$$/cwd`. That is also why `cd` has to be built into the shell and cannot be a program (`type cd`): a child process that changed directory would change only its own.
- **One tree.** Disks have no letters; a second filesystem is attached at a directory. `findmnt` or `df -h` shows that `/proc`, `/run` and `/dev` are not on the disk at all. Name mounting, and leave it to 10.3.
- **What lives where.** `/etc` settings, `/var/lib` data that programs keep, `/var/log` logs, `/usr/bin` programs from packages, `/usr/local/bin` programs installed by hand (here: the station's), `/home`, `/root`, `/tmp` and `/run` (gone at restart), `/boot`, `/srv`, `/opt`. Teach the reasoning, not a list: who writes there, may it be deleted, does it belong in a backup? The Filesystem Hierarchy Standard names the rule. `man hier` is on the machine.
- **Twist.** `ls -ld /bin /lib /sbin`: links to `usr/…`. The split of `/bin` and `/usr/bin` came from a full disk at Bell Labs (facts: F-U14, F-U06; read them, and the myths in section 9). One short history note, or tell the other story that belongs here: when `fork` arrived, `chdir` stopped working, because it now ran in a child (F-U38).
- **Interactive.** A map of this machine's top level, fed from the machine, that follows the shell's current directory live (the learner's shell is the `bash` on `ttyS0`; `readlink /proc/PID/cwd` as root). Selecting a directory says who writes there, whether it survives a restart and whether it goes into a backup, with one command to try. It is local to the lesson.
- **Task** (a `MachineAnswer`): how far back do the readings go? The manual page of `station-collect` names the directory of the readings under FILES; `cd` there, `ls`, and the first name is the oldest month.

## 3.2 Creating, copying, moving and finding files (`file-operations`, lab, 15 min)

- **`setup.sh`** makes `~/incoming/`: about ten readings exports (real lines cut from the station's files; two with spaces in their names), three `.tmp` files, one hidden handover note from pat (`.handover.txt`, with something worth reading that later chapters use: the backup script, the crontab), and a subdirectory. Same content every time.
- **Commands.** `mkdir -p`, `cp`, `cp -r`, `cp -p` (or `-a`) and why the time matters, `mv` as rename and as move, `rm`, `rmdir`, `touch`. Wildcards: the **shell** expands them before the command starts. Prove it with `echo *.csv`, and with `set -x` or `printf '<%s>\n' *.csv`. That explains everything odd: `rm *.tmp` with no match, a name with a space, a file called `-rf` (and `--`, or `./`).
- **There is no undo.** `rm` asks the kernel to remove a name (next lesson says what that means). Habit: the same wildcard with `ls` or `echo` first; `-i` when in doubt; `mv` to a `bad/` directory instead of deleting.
- **Hidden files** are a convention of `ls` and the shell: a name that starts with a dot. History in two sentences (F-U16: an accident).
- **`find`** walks the tree and tests each file: `-name`, `-type`, `-size`, `-mtime`, `-newer`, `-maxdepth`, `-exec … {} +`. The pattern is for `find`, so quote it: show what goes wrong unquoted.
- **Task and check** (labs.md 3.2): copies of every export in `~/archive/`, byte for byte and with their times; the originals untouched; the `.tmp` files in `~/incoming/bad/`; `~/found.txt` holds the path of the handover note. Mistakes: moved instead of copied; a name with a space lost; `.tmp` files deleted; times not kept.

## 3.3 Inodes, hard links and symbolic links (`inodes-and-links`, lab, 15 min)

- **Opens on** two names with the same inode number. Suggestion: the learner deletes a file, and the data is still there under another name.
- **The model.** A directory is a table of names and inode numbers. The inode holds type, mode, owner, size, times, link count and where the blocks are, and not the name. `ls -i`, `stat`, `ls -ld` of a directory (its link count is 2 plus its subdirectories on ext4: let them work out why).
- **`<InodeView directory="/home/learner/links" />`** follows a directory on the learner's machine. Video V4 (`/media/video/linux-inodes.mp4`, 70 s) goes after the learner has made links themselves.
- **Hard links** share the inode, cannot cross a filesystem (`ln` into `/run` fails: show the message and say why) and cannot be made to a directory (why: loops). **Symbolic links** hold a path as text, may dangle, may be relative, and a relative one is read from where the *link* is, which catches everybody once.
- **Deleting.** `rm` is `unlink`: the link count goes down by one, and the blocks are freed when it is 0 and no process has the file open. Show the second half: `tail -f` holds a file, `rm` it, `ls -l /proc/PID/fd` says `(deleted)`. Say where it bites: a deleted log that still fills the disk (10.1).
- **What `cp`, `mv` and an editor do to inodes:** `mv` on one filesystem keeps the inode, `cp` makes a new one, `mv` to another filesystem is a copy and a delete. Used by careful programs: write a new file, then rename over the old one, so that readers see the old or the new and never half.
- **Task and check** (labs.md 3.3): a symbolic link that always points at a file the task names, and a hard link; by target, inode and link count. A `MachineAnswer` on what is left after an `rm`.

## 3.4 Devices, /proc and /sys (`devices-proc-sys`, lesson, 14 min)

- **Opens on** `cat /proc/uptime` twice: a file of size 0 whose contents change. Nobody wrote it.
- **The idea.** `open`, `read`, `write` and `close` are the interface; what answers can be a filesystem on a disk, a driver, or a function in the kernel that writes the text when you read. `ls -l /dev/ttyS1 /dev/sda /dev/null`: `c` and `b`, and major and minor numbers in place of a size. The driver is found by the number, not by the name.
- **`/dev`.** `/dev/null`, `/dev/zero`, `/dev/urandom` (`head -c 16 /dev/urandom | xxd`), the terminal itself (`echo hello > /dev/ttyS0` writes on the learner's own screen), the disk (`sudo head -c 512 /dev/sda | xxd | tail -n 3`, read only, and say what writing there would do).
- **The sensor.** `/dev/ttyS1` answers one line `$WX,…` for `R` and a newline. As `learner`: `Permission denied` (group `dialout`, chapter 5). The collector holds it. Find a safe way for the learner to see a raw answer: test it on the machine, for example with `sudo` and a short script that reads one answer between two of the collector's, or `strace -e trace=read,write -p PID` on the collector for ten seconds, which shows the question and the answer going by without disturbing anything. Prefer the second if it works.
- **`/proc`.** One directory per process: `/proc/$$/` with `cmdline`, `cwd`, `fd`, `status`; and the machine: `meminfo`, `cpuinfo` (it says Pentium III: the emulator), `loadavg`, `interrupts`. `ps`, `free` and `uptime` are readers of these files: prove it with `strace -e trace=openat free`.
- **`/sys`.** The kernel's view of the hardware, one value to a file: `/sys/class/net/eth0/address`, `/sys/block/sda/size` (in 512-byte sectors, whatever the disk's own are: 4096000 × 512 = 2 GB). `/proc/sys` holds settings: read `/proc/sys/vm/swappiness`; changing one is 19.4.
- **`MachineAnswer`s** from `/proc` and `/sys`, and one question where the learner chooses where to look.
- **History** in one note: `/proc` came from Eighth Edition Unix and Plan 9, only if facts.md has it. If it does not, leave it out.

## 3.5 Editing files: nano and vim (`editors`, lab, 15 min)

- **Why two.** nano is on nearly every machine and says its keys at the bottom. `vi` is on every one, and `git`, `crontab -e`, `visudo` and `sudoedit` may open it without asking.
- **nano** in one step: open, change, `Ctrl+O`, Enter, `Ctrl+X`, search with `Ctrl+W` (in a browser on Windows and Linux that closes the tab: `F6` does the same). Test every key in the page's terminal.
- **vim** as a language, not a list: a verb and a motion. Modes first (`i`, `Esc`), then `:w`, `:q`, `:q!`; then `w`, `b`, `0`, `$`, `gg`, `G`, `/word`; then `d`, `c`, `y` with those motions, `dd`, `p`, `u`, `Ctrl+R`, `.`; then `:%s/old/new/gc`. How to leave, and why a million people had to ask (F-T07). Why h j k l, and why Esc (F-T05): one history note.
- **Interactive.** A small drill in the manner of the line drill in `content/command-line/working-fast/` (its model was tested against the real bash): a buffer, a target, and the fewest keys, with a real model of the vim keys it teaches, compared with the vim on the machine by a script.
- **Swap files.** vim writes `.NAME.swp`; what the E325 message means, and what to do (somebody else has it open, or it crashed).
- **Before you edit a settings file:** make a copy; afterwards `diff -u old new`.
- **Task and check** (labs.md 3.5): `~/station.conf.new` is `/etc/station/station.conf` with `units = metric` and no other difference; no swap file left. The real file is changed in 5.3. Mistakes: a second `units` line added; the comment changed as well by a careless `:%s`; quit without saving.
