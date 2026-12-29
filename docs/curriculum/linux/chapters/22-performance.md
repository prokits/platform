# Chapter 22: Performance

Briefs for the four items of `performance`. Read with [linux-item.md](../../../authoring/linux-item.md),
[linux-lab.md](../../../authoring/linux-lab.md), [facts.md](../facts.md) and the finished lessons of chapters 6, 8, 10, 18 and 21. Titles,
summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Load average, `top`, `nice` and states of a process (6.x), units, their limits and drop-ins (8.x), disks and
filesystems (10.x), system calls and `strace` (17.x), memory, page cache and pressure (18.x), control groups by hand (21.2).

**The thread.** "It is slow" is not a fault, it is a complaint. The chapter turns it into a measurement: 22.1 asks of every resource the same three
questions, in a fixed order, and so finds the one that is full, or proves that none is. 22.2 and 22.3 take the two resources that are
full most often, the processor and the disk, and decide **who has to wait**. 22.4 looks inside one program and finds the line.

**The sentence of the chapter:** measure, change one thing, measure again. Every lab ends with the same command as it began, and two numbers beside each
other.

**Everything is real**, with one exception that is said aloud: gull's disks are memory of the browser, and as fast. So 22.3 has a disk that is a program
([hdd.c](../../../../lab/internals/hdd.c)): the kernel sees an ordinary block device, and the program answers as slowly as an arm and a platter. What is marked (tried)
was tried on 28 December 2026 on the machine of 8.5. Print it again on `internals-start`. Times in a browser vary by a third from run to run: write "about", and compare only
what was measured in the same minute.

**The machine must bring** (for whoever builds `internals-start`):

- **It must be saved more than five minutes after its start** (`BOOT` at least six minutes before `HOUR` in `lab/build-snapshot.mjs`): before that `%util` is 0.00 and a limit on I/O stops the kernel (F-L107). After a restart in the page the learner has to wait as long; only 22.3 needs it, and says so.
- `hdd` and `seek` in `/usr/local/sbin` and `/usr/local/bin` (`gcc -O2 hdd.c -lm`, 2 s on gull), and the module `nbd` (it is in the kernel package).
- `libc6-dbg` in `/srv/mirror`, **in the version of gull's `libc6`** (2.41-12+deb13u6 at present, 6.9 MB, 16 MB installed), not installed: the learner installs it in 22.4.
- `gusts` (source [gusts.c](../../../../lab/internals/gusts.c)) comes with `setup.sh` of 22.4.
- There already: `perf` 6.12, `sysstat`, `stress-ng`, `iotop`, `chrt`, `taskset`, `ionice`.

**Lessons build on each other** only in what the learner knows. No `# after:`, no `leaves.sh`.

---

## 22.1 A method for performance: USE (`use-method`, lesson, 14 min)

- **Opens on** a call: "The display is slow since this morning." `curl` with a time (`-w '%{time_total}'`) on `/latest`: 0.02 s, now and then 0.5. Slow, or not? Nobody knows, because nobody has written down what it takes when all is well (tried: `/latest` 4 to 9 ms, `/day/2026-12-25` 0.17 s). First rule: a number for "slow", and one for "normal".
- **What most people do:** look with the tool they know, find something odd and change it. Gregg calls it the streetlight (only if a source in `facts.md` has it; otherwise without the name). The method: list the resources first, and ask each the same three questions (F-A34, F-A109: "Like an emergency checklist in a flight manual").
  - **Utilisation**: how much of the time was it busy?
  - **Saturation**: how much work was waiting for it?
  - **Errors**: did anything go wrong?
- **`<UseChecklist />`** (built, `src/components/linux/use-checklist.tsx`; see the guide; used in 22.1 to 22.3 and 23.1): four rows (processor, memory, disk, network), three columns. Each cell has its command under it; **Measure** runs it on the machine and colours the cell with a reason in words ("8 waiting, 1 processor"). It never says what the fault is. A recorded example until the machine runs. The commands:

  | | Utilisation | Saturation | Errors |
  |---|---|---|---|
  | Processor | `mpstat 1 1`: 100 less `%idle` and `%iowait` | `vmstat 1 2`: `r` above the number of processors; `/proc/pressure/cpu` | `dmesg` |
  | Memory | `free -m`: `available` | `vmstat`: `si`, `so`; `/proc/pressure/memory` | `journalctl -k -g "Out of memory"` |
  | Disk | `iostat -dxy 1 1`: `%util` | `aqu-sz`; `/proc/pressure/io` | `journalctl -k -g "I/O error"` |
  | Network | `sar -n DEV 1 1`: kB against the speed of the card | `nstat -az TcpRetransSegs` | `ip -s link` |

- **The first minute** (F-A109): Netflix's ten commands, all on gull: `uptime`, `dmesg | tail`, `vmstat 1`, `mpstat -P ALL 1`, `pidstat 1`, `iostat -xz 1`, `free -m`, `sar -n DEV 1`, `sar -n TCP,ETCP 1`, `top`. One line each: what it answers and which cell it fills. The **first line** of `vmstat` and the first table of `iostat` are averages since the start (tried: `sy 47` on a gull that does nothing); have it predicted. `iostat -y` leaves it out.
- **Three patients.** `~/patient 1`, `2`, `3` (from `setup.sh`; it writes nothing about what it does, and `~/patient 0` ends it). For each: the first minute, `<UseChecklist />`, one sentence, and only then who.
  1. **The processor** (tried: three busy loops): `r` 3, `us` 100, `id` 0; `/proc/pressure/cpu` `some avg10=60`; `pidstat` names three processes with `%CPU` about 33 and **`%wait` about 60**. The API takes 11 to 22 ms in place of 4 to 9.
  2. **The disk** (tried with `hdd` and eight `seek`): `us` 1, `wa` 98, `b` 8, load climbs to 8 with an idle processor. That is Linux's load average: it counts those who wait for the disk too (F-A38). `%iowait` is idle time with a reason: the processor could work.
  3. **None of them** (tried). Everything in the table is green, 100 % idle, and `curl` takes 19 s. `station-api` serves one caller at a time, and one has connected and says nothing (`exec 3<>/dev/tcp/127.0.0.1/8080; sleep 25`). `ss -lnt`: `Recv-Q 2` on port 8080: two are waiting **for the program**. `strace -p`: `read(4,` and nothing more. The queue of a program is a resource too, and no table of hardware has it. What the method did here: it has excluded four things in one minute.
- **Averages hide.** A processor that is at 100 % for ten seconds and idle for the rest of five minutes is at 3 % in the graph (F-A109 has the real case). A small chart that draws the same minute in steps of 1, 10 and 60 seconds: made from `vmstat -n 1 60` of patient 1 switched on and off, recorded.
- **Pressure** in one paragraph (F-L103): utilisation says how busy the resource is, pressure how long **work stood still** for it. The learner has it from 18.2.
- **`<Quiz>`:** which cell says that a second processor would help? (Saturation of the processor, not utilisation: 100 % with nobody waiting is a machine that is worth its money.)
- **No check.** A `<Try>`: fill the table of gull at rest and keep it: `~/normal.txt` with date. The next time somebody calls, there is something to compare with.
- **`man`:** `vmstat`, `mpstat`, `pidstat`, `proc_pressure` (or `proc`).
- **Ends on:** patient 1 has a cause and a name. Who should wait, and who decides? 22.2.

## 22.2 CPU and the scheduler (`cpu-and-scheduling`, lab, 14 min)

- **Opens on** two services, both started by `setup.sh` as real units: `forecast.service` (pat's, computes the wind for next week, may take all day) and `thumbs.service` (tomas's, small pictures of the harbour camera). The API's `/day/2026-12-25` takes 0.5 s in place of 0.17 (tried). Three want the processor, there is one.
- **What the learner tries first,** and it is the best surprise of the chapter (tried): `sudo renice -n 19 -p PID` of the forecast. Have the share predicted. Before: 50 and 49 %. After: **50 and 50 %**. Not a bit has changed.
- **How the scheduler divides** (F-L102): it keeps for each process how much it has had, and the one with the least comes next. A nice value makes the clock of a process run faster or slower: a step is a factor of 1.25. But it does so **within a group**, and since systemd every service is a group of its own (8.x, 21.2), and all logins together are one: `systemd-cgls` shows it. Between groups their weights count, 100 each. A drawing: the tree with `system.slice`, `user.slice`, two services, and the shares at each fork; the learner changes a weight or a nice value and sees which shares move (`<CpuTree>`, in the lesson's folder; calculates, does not simulate).
- **The learner's own `nice` in the terminal is right all the same:** two loops of one shell, one with `nice 19` (tried in 6.x). And tomas's job with `nice 19` in his login against a service: 47.9 and 49.1 % (tried), for the same reason.
- **What does count** (tried): `sudo systemctl set-property forecast CPUWeight=10`: 9 and 91 %. It writes a drop-in to `/etc/systemd/system.control/forecast.service.d/50-CPUWeight.conf`, so it lasts; `--runtime` for until the restart. `CPUWeight=idle`: 0 and 100 %: only what nobody else wants. And alone, with a weight of 10? 99 %. **A weight costs nothing when nobody else wants the processor.**
- **A quota is another thing** (tried): `CPUQuota=20%` on `thumbs`: 20 %, also when the machine is idle. `cpu.stat`: `nr_periods 42`, `nr_throttled 41`: 20 ms run, 80 ms stand, in every tenth of a second. When does one want that? When somebody pays for a share, when it must get warm nowhere, or to see today how it will be when it is full. Not to protect others: that is what the weight is for.
- **How often does it change?** `pidstat -w 1`: with three loops about 70 changes a second (tried), `cswch/s` (gave up on its own: it waits for something) against `nvcswch/s` (was taken off). `/proc/PID/sched` and `schedstat` for those who want it; `sudo perf sched record -- sleep 2`, then `perf sched latency`: how long each had to wait before its turn (tried). The API waits, not works.
- **History**, short: a scheduler that needed the same time however many processes there were (O(1), 2003 only if in `facts.md`), the fair one by Ingo Molnár in 2007 after Con Kolivas had shown that it works, and EEVDF since 6.6 (F-L102). gull has the fair one, a new Debian already the other; the weights mean the same in both.
- **In a Reveal:** real-time (`chrt -f 50`): goes before everybody, always. The kernel keeps 5 % for the others (`sched_rt_runtime_us` 950000; tried: "sched: RT throttling activated"). For sound and for motors; for a server never. And `taskset`/`CPUAffinity=`: gull has one processor, so this is only told: why one keeps a program on the processor whose caches know it.
- **Task.** pat writes: "The forecast may have everything that nobody else wants. tomas's pictures never more than a fifth of the machine, he has agreed. Neither may stop. And it has to be like that tomorrow too." **Check:** both units run; `CPUWeight` of `forecast` at most 20 (or `idle`), no quota on it; `CPUQuota` of `thumbs` 20 % (accept 15 to 20); both from files, not from `/run`; **measured**: the check starts a loop in `system.slice` for three seconds and reads `usage_usec` in `cpu.stat`: `forecast` at most a fifth, and without the loop at least half; ends the loop whatever happens. **Mistakes:** `renice` or `Nice=19` (say what it changed: nothing between services); a quota on the forecast; `--runtime`; `forecast` stopped; the weight of `station-api` raised to 1000 in place of it (it works for the API, and `thumbs` still suffers: say so); a weight written to `cpu.weight` by hand (gone at the next start).
- **Numbers at the end:** `/day/2026-12-25` again, beside the first.
- **`man`:** `sched` (7), `systemd.resource-control`, `nice`.
- **Ends on:** the same call the next day. `us` 1, `id` 0. The processor waits, and for what? 22.3.

## 22.3 Disk I/O (`disk-io`, lab, 14 min)

- **Opens on** the disk: "pat has connected the old disk from the harbour office." It is `/dev/nbd0`, 256 MB, mounted at `/srv/gauge`. Say in the first paragraph what it is: gull's own disks are memory; this one is a program that takes as long as an arm and a platter, and everything that you see of it, you see on a real one. On it `gauge-log.service` writes a line per measurement and waits for each until it is on the disk (`dsync`), and `tide-search.service` reads here and there in a file of 60 MB (eight times `seek`).
- **How long does a disk take?** Predict, then `seek /srv/gauge/tides 30` with nothing else running (tried): **mean 10.7 ms, worst 17.5**. The arm goes there (1 to 12 ms), the platter turns until the place comes by (8.3 ms for a turn at 7200 a minute, so half of it on average). That gives 92 reads a second, 0.36 MB/s; read in one go it gives 16 to 20 MB/s (tried). F-L110 for real ones and for flash: 330,000. A drawing with an arm, `<DiskArm>`: choose sequential or random and see where the time goes (in the lesson's folder; small).
- **`iostat -dxy 1`, a column at a time** on the disk under load: `r/s`, `rkB/s`, `r_await` (how long a request took, **with the queue**), `aqu-sz` (how many were on their way), `%util`. The table (tried), have the last line predicted:

  | Readers | r/s | `r_await` | `aqu-sz` |
  |---|---|---|---|
  | 1 | 92 | 10.6 ms | 0.97 |
  | 2 | 90 | 21.7 ms | 1.96 |
  | 8 | 89 | 89 ms | 7.96 |

  The disk does not get faster by asking more. It is Little's law (F-L108): 89 a second × 0.089 s = 7.9 in the queue. `%util` was 100 from the first line on and says nothing about the difference: for a disk with one arm 100 % is the end, for an SSD that serves many at once it is not.
- **Who?** `pidstat -d 1` (tried): eight `seek`. `iodelay` stays 0 and `iotop` asks for `kernel.task_delayacct=1`: switch it on for a minute if you want its table. State `D`, `ps -eo pid,stat,wchan:20,comm`; `sudo cat /proc/PID/stack` of the writer says where it stands: `jbd2_log_wait_commit`, in the journal of the filesystem (tried): for one line it has to write the data, the journal and the end of the journal.
- **Who suffers?** One line of `gauge-log`: 0.03 s on a quiet disk, **0.5 s** beside eight readers (tried).
- **Two ways out** (tried):
  - `IOReadIOPSMax=/dev/nbd0 20` on `tide-search`: 20 r/s, the line takes 0.07 s, `seek` beside it 13.7 ms. `%util` 20. A limit: the disk idles, the search takes five times as long, for ever.
  - `IOSchedulingClass=idle` (what `ionice -c 3` does): the search has 95 r/s, `seek` beside it 12.9 ms on average, **worst 92**; the line 0.2 to 0.3 s. Fair in the mean, and now and then one waits for all that are already on their way. It works with `mq-deadline` and `bfq`, not with `none` (`cat /sys/block/nbd0/queue/scheduler`), and that is what most NVMe disks have.
  - No limit is needed if one asks less: next point.
- **The writer itself** (tried): 200 lines with a sync each **7.9 s**, 200 lines and one sync **0.045 s**. A factor of 170. What is lost when the power goes? A question for the station, not for the kernel: "how many lines may be missing?" Databases do exactly this and call it group commit (only with a fact). The learner knows `fsync` from 17.x and the page cache from 18.x: without any sync the lines go to the disk after 30 s at the latest (`vm.dirty_expire_centisecs`).
- **Task.** pat: "The search may take until Friday. But a line of the gauge must be on the disk within a tenth of a second." **Check:** `tide-search` runs, in all its processes, and reads (`io.stat` grows); its `IOReadIOPSMax` for this disk at most 30, in a file that lasts; `gauge-log` still syncs each line (read its unit and the program); **measured**: the check times five lines of its own with `sync` on `/srv/gauge`, the middle one under 0.15 s. **Mistakes:** `%util` looked at and the disk replaced (no: nothing to do for a check, a sentence); a limit for `/dev/sda`; `ionice` on processes of a running unit (gone at the next start) or `idle` alone, which is too slow now and then (say with which number it failed); the sync taken out of `gauge-log`; the search stopped; a limit on `gauge-log`.
- **`setup.sh`:** `modprobe nbd nbds_max=1`, `hdd` as a unit of its own (it puts `@` before its name, so systemd stops it last), `mkfs.ext4 -E nodiscard`, 60 MB of data with one `dd`: 20 s in all with `lab/test.mjs` (tried), most of it the disk being slow. Better: make the filesystem in the file **before** `hdd` starts, with `mkfs.ext4 -d`; then it takes two seconds. `hdd` keeps its file in `/var/tmp` (needs 256 MB sparse, about 65 used).
- **The first five minutes**, in a Reveal (F-L107), because it is true and because it is ours: while this lesson was being made `%util` was 0.00 on a disk with eight waiting, and a limit stopped the kernel. Both only in the first five minutes, and only on 32-bit machines: the kernel starts its clock five minutes before it overflows, so that such faults show up early. If gull was restarted a moment ago: `uptime` first.
- **`man`:** `iostat`, `ionice`, `systemd.resource-control`.
- **Ends on:** pat's evaluation of the winter has been running for minutes, uses one processor, reads almost nothing. No other program is in the way. Then it is the program itself. 22.4.

## 22.4 Profiling with perf (`perf`, lab, 15 min)

- **Opens on** `time gusts /var/lib/station/readings/2026-12-25.csv`: 2.0 s for 8640 lines, 458 kB (tried). `gusts` prints the highest gust of a day, 21.0. For the year that is twelve minutes. Is that slow? Compare: `awk -F, '$3>m{m=$3} END{print m}'` on the same file (measure it).
- **Before looking: exclude.** `perf stat -e task-clock,page-faults,context-switches gusts …` (tried): 1890 ms of 1900 on the processor, 34 changes, 166 page faults: it waits for nothing. `strace -c`: 28 calls. So it computes. What? The source is in `~/gusts.c`, 45 lines; have the learner read it and **guess** first. Nobody guesses right, which is the point of a profiler. `cycles` and `instructions` are `<not supported>`: the counters of the processor are not passed on to a machine in a browser, nor to many in the cloud.
- **How a profiler works:** 99 times a second it stops and notes where the processor is. 184 notes for two seconds. Where most notes are, most time goes. No clock in the program, nothing changed in it. (Why 99 and not 100: so as not to march in step with something that happens a hundred times a second.)
- **First profile** (tried): `perf record -F 99 -g ./gusts FILE`, `perf report --stdio --no-children`: **`98.37 % gusts libc.so.6 [.] 0x000c0711`**. An address. The program spends its time in the C library, at a place without a name, called from `0x2d32312d`, which is no address at all but the text "-12-". Two things are missing: names and the way there.
- **Names:** `sudo apt install libc6-dbg` (from gull's own mirror). Debian builds every package without them and keeps them in packages of their own. Again (tried): **`98.90 % __strlen_ia32`**.
- **The way there:** `--call-graph dwarf,4096` (tried; `perf report` then takes 1 to 4 s, the first time longer. With `dwarf,2048` some chains end half-way and stand in the picture as towers of their own):

  ```
  __strlen_ia32
  _IO_str_init_static_internal
  __isoc99_sscanf
  highest
  main
  ```

  Why not with `-g` alone? The program has given up the register that would point the way (F-L109); `dwarf` copies 2 to 8 kB of stack with each note and works it out later. On Fedora since 38 and Ubuntu since 24.04 `-g` is enough.
- **Read it aloud:** `main` calls `highest`, that calls `sscanf` for each line, and **that measures how long the text is**. `man sscanf`: it reads "from the string", and a string ends at the zero. There is one zero, at the end of the file. For each of 8640 lines it goes through all that remains: 458 kB / 2 × 8640 = 2 GB (work it out with the learner). Twice the lines, four times the time: measure with half a day and with two days, predict first.
- **The same fault, elsewhere** (F-L106): GTA Online took six minutes to start, for seven years. Somebody without the source did what the learner has just done, found `strlen` under `sscanf`, and got 10,000 dollars. A `<Callout>`; the figures from the fact only.
- **`<FlameGraph />`** (F-L105; built, `src/components/linux/flame-graph.tsx`, see the guide): from `perf script` on the machine (tried: 1 to 4 s), each frame as wide as its share, alphabetical and not in time; select one to zoom. On `gusts` it is one tower. On `station-api` while `/day/…` is asked eight times it has branches (tried: `answer` and `day` 63 %, `parse` with `sscanf` 40 %, of it `strtod` 34 %; `seconds_of` with `timegm` 19 %): the learner says what would be worth improving, and what not even at best: if `timegm` cost nothing, the answer would be a fifth faster. The colours say whose code it is: program, library, kernel. In the usual ones they mean nothing; say so, everybody asks.
- **Task.** Repair `~/gusts.c` and install the new one. Tried: `*end = 0;` before `sscanf`: **0.065 s** in place of 2.0, a factor of 31, and the profile now has twenty small entries and none large. **Check:** `~/gusts` built from the learner's source (or any program at `/usr/local/bin/gusts`) gives the same answer for three days of the year, one of them with a gap and one whose last line has no newline; under 0.4 s for a day; for two days in one file at most three times as long as for one (so that a faster compiler alone does not pass: try `-O2`). **Mistakes:** `gcc -O2` alone (measure: it changes almost nothing, the time is in the library); `awk` in place of the program (accept it, with a smile, if it is quick and right); the last line lost; the text changed so that `load` leaks (not checked).
- **Also:** `sudo perf record -a -g -- sleep 5` for the whole machine, `perf top`, `perf trace -s` (a `strace` that hardly brakes). `kernel.perf_event_paranoid` is 3 on Debian: without root `perf record` refuses even one's own program (tried, with a message that names the setting). So it is `sudo perf record` throughout, and the files belong to root; `perf report` needs `sudo` then too. On Fedora or Ubuntu it may differ: `sysctl kernel.perf_event_paranoid`.
- **History:** `perf` came with 2.6.31 in 2009 (F-L104), from the kernel's own people, and lives in the kernel's source.
- **`man`:** `perf-record`, `perf-report`, `perf-stat`.
- **Ends on:** four lessons, each with one patient and one fault. In the next chapter nobody says in which chapter the fault lies.

---

## Programs and scripts

`lab/internals/hdd.c`: the disk. `lab/internals/seek.c`: the reader. `lab/internals/gusts.c`: the slow program (`gcc -O1 -g`).

The disk as it was tried:

```sh
modprobe nbd nbds_max=1
systemd-run -q --unit=hdd /usr/local/sbin/hdd /dev/nbd0 /var/tmp/hdd.img 256
mkfs.ext4 -q -E nodiscard /dev/nbd0
mount /dev/nbd0 /srv/gauge
dd if=/dev/zero of=/srv/gauge/tides bs=1M count=60 conv=fsync     # 3 s, 20 MB/s
```

How much of the processor two services had in four seconds:

```sh
use() {
  for u in "$@"; do
    eval "a_$u=$(awk '/usage_usec/{print $2}' /sys/fs/cgroup/system.slice/$u.service/cpu.stat)"
  done
  sleep 4
  for u in "$@"; do
    b=$(awk '/usage_usec/{print $2}' /sys/fs/cgroup/system.slice/$u.service/cpu.stat)
    eval "a=\$a_$u"
    echo "$u $(( (b - a) / 40000 )) %"
  done
}
```
