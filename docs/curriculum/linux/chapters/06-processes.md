# Chapter 6: Processes and signals

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Briefs for the five items of `processes`. Read with [linux-item.md](../../../authoring/linux-item.md), [linux-lab.md](../../../authoring/linux-lab.md),
[facts.md](../facts.md) and the finished lessons of chapters 4 and 5. Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Descriptors and pipes (4.2, 4.3: "bash starts every stage at once"), `/proc` and `strace` (3.4), the numbers
a process carries and who may do what (5.1, 5.3, 5.5), `sudo -u pat`. They have seen `ps` and `pgrep` in passing.

**The thread.** The collector is dead and nothing started it again. By the end of the chapter the learner has found that out (6.1),
knows what could have ended it and how a program is asked to stop or to read its settings again (6.2), has started it so that it
survives a lost connection (6.3), can tell a stuck process from a dead one (6.4) and can say whether the machine is busy (6.5).
What it still has not got is somebody who starts it again: that is `services/…`, chapter 8.

**State of the machine.** A page reload brings back a fresh machine with the collector running and `units = imperial`, so the
`setup.sh` of each item makes the state it needs, and does nothing when the learner's own work is there:
6.1, 6.2 and 6.3 end the collector if it still is the one cron started (its parent chain leads to `cron`). Nothing on the machine
can say why it ended. That is true, and it is the point: a process leaves nothing behind but its exit status, and its messages
went to cron, which had nowhere to send them.

Tried on the machine on 27 December 2026 and true there: everything marked (tried).

## 6.1 Processes and the process tree (`process-basics`, lesson, 15 min)

- **Opens on** a time that is too old: `tail -n 1` of today's file against `date`. The last reading is minutes old, and one should come every ten seconds. `pgrep -a station` finds the API and no collector.
- **What a process is.** An entry in a table in the kernel: a number, a parent, an owner, memory, a current directory, open descriptors. A program is a file; a process is one run of it. `/proc/PID` shows each of these (they have met `fd` and `status`).
- **Listing.** `ps`, `ps -ef`, `ps aux`: two families of options, and where they come from (F-U60, one sentence). Then the one to keep: `ps -eo pid,ppid,user,stat,etime,cmd`, with `--forest`. `pgrep -a`, `pgrep -af`, `pidof`. The famous trap (tried): `ps -ef | grep station` finds the `grep`.
- **`<ProcessTree gate />`** (props in linux-lab.md): start `sleep 60 &` and a `bash` inside bash, and see where they hang.
- **fork and exec.** The film `/media/video/linux-fork-exec.mp4` (poster `.jpg`), then the learner's own trace: `strace -f -e trace=clone,execve,wait4,exit_group bash -c 'ls /srv; true'` (tried; the C library's `fork()` is the system call `clone`). In a `<Reveal>`: without `; true` there is no `clone` at all (tried), because bash sees that nothing is left to do and becomes `ls`.
- **exec keeps the number** (tried): `bash -c 'echo $$; exec ps -o pid,cmd -p $$'` prints the same number twice, and the second time the program is `ps`.
- **What a child gets is a copy.** 3.1 has shown it for the current directory (`bash -c 'cd /tmp'; pwd`) and why `cd` is part of the shell: refer to it in one sentence, and take a variable for the prediction here: `n=1; export n; bash -c 'n=2'; echo $n`. The history note: `fork` was 27 lines of assembly code (F-U17, F-U37).
- **Who started the station?** `pstree -sp $(pidof station-api)`: systemd, cron, cron, sh, station-api (tried). `sudo crontab -u pat -l` shows `@reboot`: started once, when the machine starts. Nobody is waiting to start it again. End there.
- **Optional, in a `<Reveal>`:** fork and exec written in ten lines of C (tried: `fork gave me 737` in the parent, `0` in the child).
- Cost, one line and worth measuring: 50 times `/bin/true` takes 1.4 s and 50 times the builtin `true` 0.01 s (tried). 7.4 uses it.

## 6.2 Signals and kill (`signals`, lab, 14 min)

- **`setup.sh`** starts two programs of pat's, and puts them in `/srv/pressure-map/` where they can be read:
  - `map.py` computes for ever and uses all the processor. It holds `map.lock` and writes `map.part`. On `SIGTERM` it removes both and ends. When it finds a lock at its start it refuses to run and says so.
  - `watch.py` ignores `SIGTERM` and `SIGINT` (tried: Python with `SIG_IGN`), and sleeps.
  - It also makes the settings file say `units = metric` (5.3) without telling the API.
- **Opens on** a slow machine: `top` shows `map.py` at the head. `kill PID` is refused: not yours (5.3 gives the way).
- **A signal** is a number that the kernel delivers to a process. For each, the process has a default, ignores it, or has a handler. `kill -l`. `/proc/PID/status` shows it (`SigIgn`, `SigCgt`), and `ps -o pid,stat,ignored,caught,cmd` (tried) says it in two columns. Reading the bit mask goes in a `<Reveal>`: bit 15 for 15 is the hexadecimal `4000`.
- **The ones to know:** INT (`Ctrl+C`), TERM, KILL, HUP, STOP and CONT, TSTP (`Ctrl+Z`), CHLD, PIPE (`text-processing/pipes` has met it), SEGV. A table with what happens by default, and whether it can be caught.
- **Prediction: why not `kill -9` first?** KILL is not delivered to the program at all. The kernel ends it, so it cannot clean up: `map.lock` and `map.part` stay, and the next run refuses to start. Let the learner see both ways: `setup.sh`'s program can be started again with `sudo -u pat setsid -f /srv/pressure-map/map.py`.
- **When it is right:** `watch.py` does not listen. TERM, wait some seconds, look, then KILL. As a line: `kill PID; sleep 5; kill -0 PID && kill -9 PID`, and what `kill -0` does.
- **Exit status** of a program that a signal ended: 128 + the number, so 143, 137, 130 (tried).
- **HUP: from a modem to "read your settings again"** (F-A05). `station-api(8)` says it does this. `sudo kill -HUP $(pidof station-api)`, then `curl -s localhost:8080/latest` answers in knots, and `ps -o lstart` shows that it is the same process (tried). For a program without a handler, HUP means the end: read the manual page first.
- **By name:** `pkill`, `killall`. The trap (tried): `pkill -f station` matches the API, the collector and both of their shells. Look with `pgrep -af` first, with the same pattern.
- **Task.** Both programs of pat's are gone, and `map.py` had the chance to clean up; the API answers in metric units and has not been restarted. **Check:** by state (no process, no lock, no part file; the API's start time is the one `setup.sh` wrote down; `/latest` has `wind_kn`). If the lock is left, say what is there and why. Mistakes: `kill -9` for both; the API killed and started again; HUP to `map.py` only; TERM for `watch.py` and no look afterwards.

## 6.3 Jobs, sessions and terminals (`jobs-and-sessions`, lab, 15 min)

- **Opens on** the obvious way to bring the collector back, tried in a second login: `ssh localhost`, `sudo -u pat station-collect &`, readings come; then the connection breaks (`~.` after Enter ends `ssh` at once). The collector is gone (tried exactly so: `sudo -v` first, so that the job in the background does not stop at the password). Why? `sudo` stands between, with a terminal of its own (two `sudo` processes and the collector on `/dev/pts/1`), so explain the rule on `sleep 501 &` first and come back to the collector at the end.
- **Job control.** `&`, `jobs -l`, `fg`, `bg`, `Ctrl+Z`, `%1`, `$!`. A job is a **process group**; the terminal has one foreground group, and `Ctrl+C` goes to all of it. `ps -o pid,pgid,sid,tpgid,tty,stat,cmd` shows it for a pipeline.
- **A background job that reads the terminal is stopped** (tried: `cat &` gives `Stopped (tty input)`), SIGTTIN. Writing is allowed.
- **Session and controlling terminal.** Login makes a session; its leader is the shell. When the terminal goes, the kernel sends HUP to the leader, and bash passes it on to its jobs. The experiment, all in one `ssh localhost` (tried exactly so), after which the connection is cut:

  | Started as | After the cut |
  |---|---|
  | `sleep 501 &` | gone |
  | `sleep 502 & disown` | there, parent 1 |
  | `nohup sleep 503 &` | there, parent 1 |
  | `setsid sleep 504 &` | there, in a session of its own |
  | `sleep 505` in the foreground | gone |

  Let the learner predict the table before the cut. With `exit` instead of a cut all four background jobs live on (tried: `huponexit` is off, so bash sends nothing). That is why people believe two opposite things about this.
- **What each does:** `disown` takes the job off bash's list; `nohup` makes the program ignore HUP and sends output to `nohup.out`; `setsid` starts a new session without a terminal. After the cut `ls -l /proc/PID/fd` shows `/dev/pts/0 (deleted)`: whoever survives needs somewhere to write.
- **tmux.** The terminal belongs to a server that hangs from PID 1, not from your login (tried). `tmux new -s work`, `Ctrl+B d`, `tmux ls`, `tmux attach -t work`. The answer for work you want to look at again. A window beside another: one key each, no tour.
- **When to use which:** work you watch, tmux; one job tonight, `nohup` or `setsid` with output in a file; a program that should always run, none of these (`<See item="…" />` to the service lesson of chapter 8). On some systems logging out ends everything, tmux too: `KillUserProcesses` in `logind.conf`, which is `no` on gull (tried).
- **One way that works** (tried): `sudo -u pat setsid -f station-collect` in the ssh session, then `exit`. Its parent is 1, it has no terminal, readings come, and descriptors 0, 1 and 2 point to `/dev/pts/1 (deleted)`. So send its messages to a file.
- **Task.** The collector runs again, once, as pat, and would survive the end of every login. **Check:** exactly one `station-collect`, uid 1001, a reading less than 25 s old, and no ancestor that is a login (`login`, `sshd-session`): walk up the parents to PID 1; a tmux server on the way is fine. Mistakes: started with `&` alone from the console; started twice (tried: every reading then stands in the file twice); started as root, so today's file has lines root wrote into a file of pat's; as learner, who may not open the port (5.1).

## 6.4 Process states, zombies and orphans (`process-states`, lab, 14 min)

- **`setup.sh`** makes two problems:
  - `/usr/local/bin/station-relay`, run as pat: a parent that starts a short child every few seconds and never waits for it. After a minute there are some ten zombies. It stops at about 40, so that the machine stays usable.
  - A small file system from an image, mounted on `/mnt/archive`, **frozen with `fsfreeze -f`**, as a backup tool does for a moment before it takes a snapshot. This one never thawed it. A `cp` of pat's hangs in state D (tried).
- **Opens on** both in one listing: `ps -eo pid,ppid,stat,wchan:20,cmd` with `Z` and `D` in it, and `kill -9` on each of them: no effect on either (tried). Two different reasons.
- **The letters.** R, S, D, T, Z, I, and the small ones after them (`s` leader, `+` foreground, `<` `N` priority, `l` threads). Most processes sleep, and that is healthy. `<ProcessTree>` with `root="pat"` or a pattern.
- **Zombie.** It has ended. No memory, no files (`/proc/PID/cmdline` is empty); the number and the status wait for the parent to ask. It cannot be killed because it is not running. What to do: the parent has to call `wait`, or go. `kill -CHLD` only helps a parent that listens (tried: ours does not). When the parent ends, PID 1 adopts and collects them. Do they harm? One each, no: they cost a number. By the thousand they use up the numbers a user may have (`ulimit -u`).
- **Orphan.** The parent ends first: `(sleep 200 &)`, and the parent is 1 (tried). Nothing wrong with it; 6.3 made some on purpose.
- **D.** Waiting inside the kernel for something that normally takes milliseconds, and not to be woken by a signal. `wchan` says where, `sudo cat /proc/PID/stack` says it in full (tried: `percpu_rwsem_wait`, `mnt_want_write`, `path_openat`). The KILL is not lost: it is pending (`ShdPnd: …0100` in `status`, tried), and the process ends as soon as the wait does. In life: a disk that does not answer, a network file system whose server is gone. So look for what it waits for.
- **Finding the cause here:** the target of the `cp` is on `/mnt/archive`; `findmnt /mnt/archive`; a new file there hangs as well (use `timeout 2 touch …`, and see that `timeout` cannot help: check this). `sudo fsfreeze -u /mnt/archive`.
- **T:** stop and continue with `kill -STOP` and `-CONT` in one line.
- **Task.** No zombies, nobody in D, `/mnt/archive` can be written to, and it is still mounted. **Check** by state, and never let the check itself hang on the frozen file system (test the write in the background with a limit, and read `/proc` first). Mistakes: `kill -9` on the zombies; the parent ended and the freeze left; the `cp` killed and the freeze left (it stays pending); `umount -l`, which hides the mount and keeps the process.
- History: none needed. The learner knows from the film why a zombie exists.

## 6.5 top, load average and memory (`top-and-load`, lesson, 14 min)

- **Opens on** two readings that frighten people: free memory near nothing after reading some files (tried: `free -m` goes from 107 to 8 MB free, while `available` stays at 184), and a load average of 2.0 on a processor that is idle (a process in D, as in 6.4: make one with a frozen file system in `setup.sh`, and tell the learner so).
- **Memory.** `free -m`: used, buff/cache, available. The kernel keeps in memory what it has read from the disk, since empty memory is of no use, and gives it back when a program wants it. Read the readings files twice with `time`. `available` is the number to watch. Real use, for contrast (tried): a Python program that takes 120 MB brings `available` from 183 to 67. In `ps`, VSZ is what a program has reserved and RSS what it has in memory; shared libraries are counted in everyone's RSS. No swap on gull: what then? One sentence and a link to the memory lesson in chapter 18.
- **Load average.** Prediction: what does `1.00` mean? Not per cent. The average number of processes that run, wait for the processor, or are in D, over about 1, 5 and 15 minutes. Compare it with `nproc` (1 here). Three numbers give a direction: falling or rising. Why D counts (F-A38). So load says that somebody waits, not for what: `vmstat 1 4` separates it (`r` and `b`, `id` and `wa`), and `/proc/pressure/cpu` gives the time lost.
- **top.** The first five lines read one at a time, on the learner's own top; keys `M`, `P`, `1`, `c`, `k`, `q`, and `u`. `%CPU` is per processor; in `ps` it is the average since the process started (tried: `ps` shows 118% for itself). `htop` is there too.
- **nice.** Three `yes > /dev/null`, one of them with `nice -n 10`: 47, 47 and 5 per cent (tried). Predict first. A nice process gets the rest, and all of it when nobody else wants any. Everybody may be nicer; only root may be less nice. `renice`, and `ionice` by name.
- **`<MachineAnswer>`** twice: how much memory could a new program have now; which process has used the most processor time since the start.
- **Close** with the order in which to look when "the machine is slow": `uptime`, `vmstat 1`, `top`, `free -m`, and what each rules out. `performance/…` in chapter 22 takes it up.

## Interactive and film

`<ProcessTree>` is built (linux-lab.md). The film `linux-fork-exec` is built and belongs in 6.1. No others are planned; if an idea needs
moving parts, build it in the item's folder.
