# Chapter 18: Memory

Briefs for the three items of `memory`. Read with [linux-item.md](../../../authoring/linux-item.md),
[linux-lab.md](../../../authoring/linux-lab.md), [facts.md](../facts.md), the film's shot list V12 in [media.md](../media.md), and the finished lessons
6.1 (fork and exec), 8.5 (limits) and 17.4. Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** They read `VSZ` and `RSS` in `ps` without knowing why there are two (6.x). They gave a service `MemoryMax=` and saw a
process killed at it (8.5). They know the gate between user and kernel mode, and a process's memory as a list of regions (17.1, 17.4).

**The thread.** What a program sees is not what the machine has. 18.1 finds the table between the two. 18.2 shows what the kernel does with
memory that nobody asked for. 18.3 is about the day on which it has promised more than there is.

**The machine.** gull has 221 MB, no swap, one processor, 4 KB pages, about 37 MB used when idle (tried). That is a gift: every effect of
this chapter is seen in seconds. Two warnings:

- **Without swap, running out of memory for real stands the machine still for about 50 seconds** (tried, twice: nothing answers, then
  `Killed process`). The kernel throws program code out of memory and reads it back, again and again. The learner's page looks broken in that
  time. So no step does it. 18.3 uses a limit, and the kernel's own key (`echo f > /proc/sysrq-trigger`), which calls the killer at once.
- **The same happens inside a limit**, if the program has much code: `python3` in 60 MB without swap was not killed within 100 s (tried); `tail /dev/zero`
  in 40 MB after 2.9 s, `awk` with a large array after some seconds. With a swap file on the machine python was killed after 2.7 s (tried).
  Use `awk` or a small C program for what is to be killed. 8.5 has a case with python that works because it asks for all at once.

Programs in C for this chapter are built by `setup.sh` or lie ready; `gcc` takes 2 s for a small one. Everything marked (tried) was tried on 27 December 2026. Print it again for the lesson.

---

## 18.1 Virtual memory and page faults (`virtual-memory`, lesson, 15 min)

- **Opens on** two processes and one address. `~/memory/same` (C, ten lines) prints the address of a variable and its value, forks, the child changes it, both print again: the same address, two values. Predict it first; most people say it is impossible or that the child changed the parent's. What is an address, then?
- **A view of one's own.** Every process has 4 GB of addresses here (on a 32-bit machine; the kernel keeps the top quarter). `/proc/self/maps` or `<MemoryMap>` on the learner's shell: program, heap, libraries, stack, and between them nothing at all. The page table says what is behind each page of 4,096 bytes: a frame, or nothing. Processor and kernel share the work: the kernel writes the table, the processor reads it at every access.
- **Asking is not getting** (tried, `~/memory/touch 60`): after `malloc` of 60 MB: `VmSize` 64,276 kB, `VmRSS` 1,084 kB; after a byte in each page: `VmRSS` 62,924 kB, and `free` shows 60 MB less. Between the two: 15,359 page faults (`ps -o min_flt`: 104, then 15,463). 60 MB are 15,360 pages. Let the learner work that number out before they see it: a good `<MachineAnswer>`.
- **A page fault** (film V12, `linux-page-fault`, here): the processor finds nothing in the table and enters the kernel; the kernel asks whether the address belongs to the process; it finds a frame, fills it, and the instruction is done again. Not an error. The third outcome is one: the address belongs to nobody, `SIGSEGV`, `Segmentation fault`. 17.1's `halt` died of something else and got the same signal.
- **Major and minor.** `min_flt`: the page was in memory already or needed only zeros. `maj_flt`: it had to be read from the disk. `perf stat -e minor-faults,major-faults /bin/true` (tried): 43 and 2. PID 1: 3,885 and 169. A program is not read in when it starts: its pages come when they are touched.
- **Why `fork` is cheap** (tried, `~/memory/fork20`): a process of 20 MB forks: in the parent `Private_Dirty` falls from 22 MB to 272 kB, `Shared_Dirty` rises to 22 MB, and nothing was copied. The child writes 10 MB: 2,561 faults, 11 MB private, 11 MB still shared. Numbers from `/proc/PID/smaps_rollup`. Here the opening is solved.
- **How much does a process use?** `VSZ`: what it was promised. `RSS`: what is in memory, with everything it shares, so the sum over all processes is more than there is (try it: `ps -eo rss= | awk`, against `free`). `Pss`: each shared page divided by the number of those who share it. A shell (tried): `VSZ` 6,928, `RSS` 3,200, `Pss` about a tenth of that. Which one for "who eats the memory"? `Pss`, or the group's `memory.current` (8.5).
- **History in two sentences:** the VAX of 1977 had virtual memory; Berkeley's 3BSD brought it to Unix at the end of 1979 (F-U27), and Linux's 386 could do it from the start (F-L31, F-L22 for swapping to disk in 0.12).
- **Interactive:** `<MemoryMap process="touch" />` (shared, built, see `docs/authoring/linux-lab.md`). The film carries the mechanism; no second one.
- **Recall:** a server has 100 workers with an `RSS` of 50 MB each on a machine of 2 GB, and runs well. How?

## 18.2 The page cache, swap and free (`page-cache-and-swap`, lab, 14 min)

- **Opens on** a call for help: "the server has 221 MB and only 23 are free!" `free -m` after a file of 140 MB was read (tried): `free` 23, `available` 184. Is that a problem? Quiz first.
- **The page cache** (tried): `echo 1 | sudo tee /proc/sys/vm/drop_caches`, then `time cat FILE > /dev/null` twice, 60 MB on the disk: 0.45 s, then 0.07 s; with a library of 140 MB 1.08 and 0.25. `free` shows where it went: `buff/cache`. Empty memory is wasted; the kernel gives cached pages back when somebody needs them. `available` is the number to look at. `fincore FILE` (tried) shows how much of a file is in memory. `rm FILE` empties its part at once (tried).
- **Careful:** on gull `/tmp` lies in memory (`tmpfs`). A file there counts as `shared` and is not given back (tried: 60 MB in `/tmp`, `available` fell from 184 to 123). Use `/var/tmp` for the experiment, and make a point of the difference: here is what fills the memory of a server whose processes look innocent.
- **Writing is a promise** (tried): after `dd` of 60 MB `Dirty: 12592 kB`; `sync`; `Dirty: 16 kB`. 10.4 had the power cut. `vm.dirty_expire_centisecs` 3000: up to 30 s.
- **Swap.** Pages of a file can be read again; pages of a program that were written to have no file. Where could they go? A swap area. `dd` 64 MB (2.5 s), `chmod 600`, `mkswap`, `swapon`, `swapon --show`, `free` (tried). Two refusals to meet (tried): `insecure permissions 0644, 0600 suggested` (only a warning: it works, and everybody can read the memory of every process), and a sparse file: `skipping - it appears to have holes`.
- **Watch it** (tried): `vmstat 1` in one step beside a program that fills 190 MB: `so` 17,404 in one second, then quiet; when it reads its pages again `si` 11,624. Used swap is no trouble; movement is. `/proc/pressure/memory` after it: `some avg10=53.23`: for half of the last ten seconds somebody waited for memory. This is the number for "is there too little?".
- **`vm.swappiness`** (60): how readily the kernel swaps a program's pages out rather than drop cached files. Not a percentage of use; the most common wrong explanation. What a database server wants.
- **How much swap?** No rule of "twice the memory" for a server with 64 GB. It buys time and lets idle pages leave; it does not replace memory. Say so plainly.
- **Task.** A swap file of 64 MB, readable by root alone, in use now and after a restart, and `vm.swappiness` 20, now and after a restart. **Check:** `swapon --show`, mode, `/etc/fstab` line (tried: `findmnt --verify` gives a warning for a file, no error; `systemctl daemon-reload` makes `swapfile.swap`), the check switches it off and on with `swapoff -a; swapon -a` (announced), `sysctl` value in `/etc/sysctl.d/` and in force. The disk has room: about 225 MB (tried), less if the learner did not tidy up. **Mistakes:** the mode 644; `fstab` without `sw` or with a mount point; the file sparse (`truncate`); the value set with `sysctl -w` alone; the file in `/tmp`.
- **`leaves.sh`:** the swap file and the setting. 18.3 is quicker with them, and says so.

## 18.3 Running out: overcommit and the OOM killer (`oom-killer`, lab, 15 min, `# after: memory/page-cache-and-swap`)

- **Opens on** a line in the journal of a real night: `Out of memory: Killed process 412 (mariadbd)`, and the service was not the one that had grown. Why does a kernel kill at all? It could say no.
- **It mostly cannot** (tried): one request for 230 MB is refused at once, `malloc: Cannot allocate memory`; three programs with 100 MB each all get a yes. 18.1: memory is given at the first touch, long after the promise. `Committed_AS` against `CommitLimit` in `/proc/meminfo`. And a page fault has no return value: there is nobody to say no to. So somebody has to go.
- **The other way** (tried): `vm.overcommit_memory=2`: 60 MB yes, 130 MB no, and `fork` of a large program fails although nothing would be copied. In a `<Reveal>`: who uses it, and why so few.
- **Who goes?** `/proc/PID/oom_score` (tried): about the share of memory, plus the adjustment. `setup.sh` starts two harmless programs, one of pat's with 50 MB, one of the learner's with 30 (tried: 838 and 777; `station-api` 666; `sshd` 0 because its adjustment is -1000). Predict, then call the killer by hand: `echo f | sudo tee /proc/sysrq-trigger` (tried, 0.1 s): it takes pat's. In production nobody does this. Say it, and that `kernel.sysrq` allows it here.
- **Read its report** (tried, about 60 lines): who asked (`invoked oom-killer`, not the guilty one), memory of the machine, `Tasks state` with one line for each process, `rss` **in pages, not kB**: a `<MachineAnswer>` for this (14,585 pages are 58 MB), the verdict. An annotated figure with `<DocumentFile>` or `<CommandParts>`.
- **Steering:** `OOMScoreAdjust=` in the unit, -1000 to 1000. Lower only as root (tried: `choom: failed to set score adjust value: Permission denied`), raise it for yourself at any time. -900 on one, call the killer again (tried): now it takes the learner's `systemd --user`, which is small and has +100. Everything has to be paid by somebody: protect one thing, not ten.
- **What it is like for real:** tell it, with the transcript (tried): gull without swap stood still for 50 seconds, 3,600 pages read back from the disk, then the kernel killed. People press the power button long before. Hence limits, and `systemd-oomd`, which kills earlier, by `/proc/pressure/memory`.
- **So give the guest a limit, not the host a rescue.** `MemoryMax=` on the job that may grow (8.5): then the killer looks only inside the group (tried: `constraint=CONSTRAINT_MEMCG`, `Failed with result 'oom-kill'`), and nobody else is touched. `MemoryHigh=` slows down before (tried: at 30 MB, 161 times `high`, never killed, just slow). `OOMPolicy=` for services with several processes.
- **Task.** `station-year.service`, a job that makes the figures of the year: an `awk` program that first builds a table with a row for every ten seconds of the year, about 3 million, and dies or takes the machine with it. The learner gives it a limit so that nothing else suffers, protects `station-api`, and mends the job: only the rows that exist (or: sums instead of rows; 252,832 lines need no memory at all, tried: the same average). To the writer: measure the size and the time of the array first, keep the data to a few days (reading all 31 MB takes 37 s the first time, tried), and make sure that the unmended job is killed in its limit within 10 s with the swap file of 18.2 present. **Check**, announced: starts the job as it is now (ends well, right figure, peak under the limit from `memory.peak`), then runs the *old* program in the learner's unit settings and sees it killed inside the group while `station-api` answers. **Mistakes:** the limit on `station-api` in place of the job; `MemoryMax` above what gull has; `OOMScoreAdjust=-1000` on the job; swap raised to make it fit; the limit gone after the mend.
- **Recall:** a service was killed by the OOM killer at 03:12. What three questions do you ask, in which order? (Whole machine or group? Who had grown? What was promised to whom?)
