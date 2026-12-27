# Chapter 17: System calls and the kernel interface

Chapter slug `syscalls`. 4 items, 60 minutes. Level: Internals.

The first Internals chapter goes underneath every command the learner has typed. A program cannot open a file, send a packet or start a process by itself: it asks the kernel, through a system call, and the kernel checks and does the work. Once the learner can see those requests, problems that produced only vague messages become readable.

## Arc

| # | Item | Kind | What the learner does |
|---|---|---|---|
| 17.1 | User space, kernel space and system calls | lesson | Sees why a program cannot touch hardware, what happens in a system call (video V11), what `errno` is, and why call numbers never change |
| 17.2 | Tracing programs with strace | lab | Uses strace to find why `station-api` fails with a useless message, fixes it without giving away more access, and watches the running service handle a request |
| 17.3 | File descriptors in depth | lab | Follows descriptors through `/proc/PID/fd` to open files and inodes, shares an offset across `fork`, finds a leak with `lsof` |
| 17.4 | Executables, shared libraries and the loader | lesson | Reads an ELF header, watches the loader find `libc`, uses `ldd` and `LD_LIBRARY_PATH` |

## How to read this file

Read with [linux-item.md](../../../authoring/linux-item.md) and [linux-lab.md](../../../authoring/linux-lab.md). **17.2** was written first, at full
depth, as the model for the labs of the course; where it and the two guides differ (snapshot names, `[capture]` marks), the guides are right.
17.1, 17.3 and 17.4 are briefs in the form of chapters 8 to 16: they say what each item must contain, and what was tried.

**What the learner has.** Two levels: a server that they built, broke and rebuilt. They have used `strace` never, descriptors as numbers in
redirections (4.1, 7.6), `/proc/PID/fd` in passing (6.x, 10.1), and `gcc` once (9.5). They cannot program in C, and need not. Every
program here is ready on the machine, short enough to be read aloud, and explained line by line where it matters.

**The thread.** One gate between a program and everything else. 17.1 finds the gate and counts through it. 17.2 watches what passes. 17.3
looks at what the kernel keeps on its side for each open file. 17.4 asks how the program got into memory in the first place.

**The machine.** 32-bit x86. The number of a call goes into `eax`, the arguments into `ebx`, `ecx`, `edx`, `esi`, `edi`, `ebp`, and `int $0x80`
opens the gate. Say once that a 64-bit machine has other registers, another instruction (`syscall`) and other numbers, and that nothing else
in this chapter changes. `man 2 syscall` has the table.

Everything marked (tried) was tried on 27 December 2026. Print it again for the lesson.

---

## 17.1 User space, kernel space and system calls (`system-calls`, lesson, 15 min)

- **`setup.sh`** puts four programs of ten lines each into `~/gate` with their sources: `halt.s`, `hi.s`, `shadow.s`, `port.s` (as below), built. Assembler, on purpose: nothing stands between the reader and the kernel. `as` and `ld` take a tenth of a second.
- **Opens on** a program of one instruction. `hlt` stops the processor; every kernel uses it when there is nothing to do. What if a user's program does it? (tried): `Segmentation fault`, and `sudo dmesg | tail -n 1` says `traps: halt[694] general protection fault ip:8049000`. The machine runs on. Who prevented it? Not the kernel, which was not running at that moment: the processor. As root the same (tried, with `in` from the serial port): root is a rule of the kernel's, and this is not one of the kernel's rules.
- **Two modes.** The processor runs in user mode or in kernel mode. In user mode it refuses some instructions and some addresses, and when it refuses, it jumps to a place in the kernel. So a program can compute, and read and write its own memory. For everything else it asks.
- **How it asks:** `hi.s` (tried): `mov $4, %eax`, `mov $1, %ebx`, address, length, `int $0x80`. Prints `hi`; `echo $?` says 3, because the program ends with what `write` returned. Predict that 3. Film V11 here (`linux-system-call`).
- **The numbers.** `/usr/include/i386-linux-gnu/asm/unistd_32.h` (tried): `exit` 1, `fork` 2, `read` 3, `write` 4, `open` 5, `close` 6, `waitpid` 7, `creat` 8, `link` 9, `unlink` 10, `execve` 11, `chdir` 12, `time` 13. The First Edition's manual of 1971 says `write = 4` (F-U26), Linux 0.01 had the same table (F-L36), and 61 of its 67 calls keep their number to this day (F-C15). Why does nobody ever tidy up? Because the number is in every program that was ever compiled. This is the one promise of the kernel: a program from then runs now. 450 calls today (tried: `grep -c __NR_`).
- **Saying no:** `shadow.s` opens `/etc/shadow` and ends with minus the result (tried): 13. `grep 13 /usr/include/asm-generic/errno-base.h`: `EACCES`, `Permission denied`. The kernel gives back -13; the C library makes -1 of it and puts 13 into `errno`; the program looks the words up. So the texts that the learner has read for months are a list of about 130, and the first ones are worth knowing: `EPERM` 1, `ENOENT` 2, `EIO` 5, `EBADF` 9, `EAGAIN` 11, `ENOMEM` 12, `EACCES` 13, `EEXIST` 17, `ENOSPC` 28. A `<Quiz>`: `EPERM` or `EACCES`? (13: the file's mode says no. 1: only root may, whatever the mode; `chown` by a user.) Try both.
- **Look at one:** `strace echo hi` (tried): some thirty lines, one of them is the work. A line has call, arguments, result. 17.2 is about reading them. Here only find `write(1, "hi\n", 3) = 3`, and the last one.
- **What it costs** (tried): `dd if=/dev/zero of=/dev/null bs=1 count=200000` 0.86 s, of which 0.66 `sys`; the same bytes with `bs=4096` 0.01 s. 200,000 trips against 50. This is why programs collect before they write, and why the output of a program in a pipe comes in lumps (4.x). `time` tells `user` from `sys`: now the learner knows what the two are.
- **In a `<Reveal>`:** `strace date` shows no call for the time (tried). The kernel puts a page of its own into every program, `[vdso]` in `/proc/self/maps`, from which the C library reads the clock without going through the gate.
- **Interactive in the item's folder**, or a figure if time is short: the four registers and the result for `read`, `write`, `open`, `kill`, with a wrong value in one of them; which error comes back? (`EBADF`, `EFAULT`, `ENOENT`, `ESRCH`.)
- **No task.** `<MachineAnswer>`: the number of the call `mkdir` (39), found on the machine.
- **Ends on** 8.5: a unit with `SystemCallFilter=` closes parts of the gate. And on the question 17.2 begins with.

---

## 17.2 `strace`: Tracing programs with strace

- **Kind** lab. **Minutes** 15. **Own machine** optional part.
- **Summary** Watch every system call a program makes, and use that to find why a service fails with a useless error message.
- **Objective.** The learner can (1) read a line of strace output: call, arguments, result, error name; (2) trace a program as another user, follow its children, filter by class and save the trace (`-u`, `-f`, `-e trace=`, `-o`); (3) find the cause of a failure by reading a trace from the bottom; (4) explain why a program can work as root and fail as its service user; (5) fix a permission problem for one account only; (6) attach to a running process with `-p` and explain what tracing costs.
- **Prerequisites.** 17.1 (system calls, `errno`). From earlier levels: 5.1 and 5.2 (permission bits, `chgrp`, `chmod`), 6.3 (background jobs), 6.4 (process states), 8.3 (the `station-api` unit and the `station` account).
- **Snapshot.** `17.2-start` (labs.md section 4).
- **Needs.** Nothing untested: strace with `-f` and `-c` was measured working (lab-environment.md).
- **Facts.** F-C15 and F-U26 (the history note in step 3), F-A27 (strace's `-u` and `-n`), F-A28 (`ptrace_scope`, own-machine part).
- **Media.** One annotated figure (a line of strace output, step 3). One interactive, `<TraceView>`, which shows the learner's own `~/api-fail.trace` with each line explained (media.md). No video: V11, a system call from inside, belongs to 17.1.
- **Model.** This is the model lab. Other labs follow its pattern: a real fault on the machine with a message that does not explain it; a tool learned on a case whose answer is known; the tool turned on the fault; a twist that catches the usual wrong conclusion; a fix that gives away nothing extra; checks that inspect the result and accept every correct route; and a final look at the mechanism and its cost.

**Transcripts.** The output below is what the lab is designed to produce. The parts fixed by the lab's design (file names, modes, the program's messages, error names) are exact. Everything marked `[capture]` (process IDs, times, sizes) is filled in from snapshot `17.2-start` before publishing, as guidelines section 4 requires. Lines printed by programs the course did not write (the loader, `cat`, `ls`, `man`) show what Debian 13 is expected to print, and are checked against the same capture.

### Starting state

- `station-api.service` is **failed**. After five failed starts in ten seconds, systemd stopped trying (its default start limit). The journal holds the failures, each with the program's only message: `station-api: cannot load configuration`.
- nginx answers `/api/latest` with **502 Bad Gateway**, because nothing listens on 127.0.0.1:8080.
- `/etc/station/station.conf` is unchanged and readable by everyone (`-rw-r--r-- root root`).
- `/etc/station/api.d/` holds two drop-in files, read after `station.conf` in name order: `10-cache.conf` (`-rw-r--r-- root root`) and `40-alerts.conf` (`-rw------- root root`, modified at 02:10 on the snapshot's date). `40-alerts.conf` holds the URL and token the service uses to send gale alerts.
- `man 8 station-api` names only `station.conf`. It does not mention `api.d`.
- `strace` and `manpages-dev` (the section 2 manual pages) are installed. No trace files exist in `~`.

### The task

Find out, with strace, why `station-api` cannot load its configuration, and save the trace that shows it as `~/api-fail.trace`. Then make the service run again as `station`, without letting any other account read the alert token and without letting the service change its own settings.

### Steps

#### Step 1: The API is down

The station's API has stopped answering. nginx passes `/api/` to `station-api` on 127.0.0.1:8080 (13.2), so the status page shows no readings. Start where you always start: ask systemd, then read the service's log.

```console
learner@gull:~$ curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1/api/latest
502
learner@gull:~$ systemctl status station-api --no-pager
× station-api.service - Station API on 127.0.0.1:8080
     Loaded: loaded (/etc/systemd/system/station-api.service; enabled; preset: enabled)
     Active: failed (Result: exit-code) since [capture]
[...]
learner@gull:~$ journalctl -u station-api -n 3 --no-pager
[capture] gull station-api[[capture]]: station-api: cannot load configuration
[capture] gull systemd[1]: station-api.service: Main process exited, code=exited, status=1/FAILURE
[capture] gull systemd[1]: station-api.service: Failed with result 'exit-code'.
```

The program says that it failed, but not where or why: no file name, no reason. Its manual page (`man 8 station-api`) names one settings file, `/etc/station/station.conf`. `ls -l` shows that every user can read it and that it has not changed for days.

#### Step 2: Predict

**Question** (`<Quiz>`). `station.conf` is readable by everyone and has not changed for days, and the service ran yesterday. What is the most likely cause of "cannot load configuration"?

- A syntax error in `station.conf`. *Feedback:* The file has not changed since the service last ran, so its contents are an unlikely cause.
- **A file the program reads that you have not looked at yet.** (right)
- The machine is out of memory. *Feedback:* The program got far enough to print a sentence and exit with status 1. Out of memory, the kernel's OOM killer would end it with a signal instead (18.3).
- The network is down. *Feedback:* Loading configuration means reading files, and the service listens only on 127.0.0.1, which does not go down.

*Explain:* Programs read more files than their manuals name: libraries, locale data, drop-in directories, files named inside other files. You cannot list them by reading documentation. You can watch the program ask the kernel for each one.

#### Step 3: Read a trace

`strace` runs a program and prints each system call it makes: the name, the arguments and the result. It writes to standard error, so the trace and the program's own output share your terminal. Start with a program whose work you can predict. `cat /etc/hostname` must open the file, read it, write it to standard output and exit.

```console
learner@gull:~$ strace cat /etc/hostname
execve("/usr/bin/cat", ["cat", "/etc/hostname"], [capture]) = 0
[...]
access("/etc/ld.so.preload", R_OK)      = -1 ENOENT (No such file or directory)
openat(AT_FDCWD, "/etc/ld.so.cache", O_RDONLY|O_LARGEFILE|O_CLOEXEC) = 3
[...]
openat(AT_FDCWD, "/etc/hostname", O_RDONLY|O_LARGEFILE) = 3
[...]
read(3, "gull\n", [capture])            = 5
write(1, "gull\n", 5gull
)                   = 5
read(3, "", [capture])                  = 0
close(3)                                = 0
[...]
exit_group(0)                           = ?
+++ exited with 0 +++
```

**Figure** (annotated line): `openat(AT_FDCWD, "/etc/hostname", O_RDONLY|O_LARGEFILE) = 3`, with notes on (1) the call, documented in `man 2 openat`; (2) the arguments, decoded: `AT_FDCWD` means "relative to the current directory", and the flags are shown by name; (3) the result, a new file descriptor. Below it the failed `access` line, with notes on `-1` (the call failed), `ENOENT` (the error code the kernel set in `errno`, 17.1) and the description in brackets.

Most of this trace is not `cat`'s work. The lines before `/etc/hostname` are the dynamic loader finding and mapping the C library (17.4). Its first check fails, `ENOENT` on `/etc/ld.so.preload`, and that is normal: the loader looks for an optional file that almost no system has. A trace holds many failed calls that mean nothing. What matters is the failure immediately before a program gives up. The `gull` in the middle of the `write` line is `cat`'s own output, printed between strace's two halves of the line.

**Question** (`<Quiz>`). In `read(3, "gull\n", ...) = 5`, what is the 5?

- **The number of bytes the kernel copied into the buffer.** (right)
- The file descriptor. *Feedback:* That is the 3, the first argument: the descriptor `openat` returned.
- The size of the buffer. *Feedback:* That is the third argument, how much `cat` offered to take.
- The system call's number. *Feedback:* strace prints names. `-n` adds the numbers, as the note below shows.

**History note** (`<Callout tone="note" title="Call number 4">`, 60 to 120 words, with a timeline card):

```console
learner@gull:~$ strace -n -e trace=write cat /etc/hostname
[capture: the write line, prefixed with its number, 4]
```

`-n` prints each call's number. On this 32-bit machine `write` is 4. It was 4 in Linux 0.01 in September 1991, and the First Edition of Unix documented it in November 1971 as "write = 4." On a 64-bit PC it is 1, because the 64-bit table was numbered afresh. Lesson 17.1 explains why a kernel never renumbers a call once programs use it. [F-C15, F-U26, F-A27]

#### Step 4: Trace the service as its own user

Now trace the service the way systemd runs it: as the user `station` (the unit says `User=station`). Four options do the work:

- `-u station` runs the program as `station`, with its groups. strace must be root to do that, hence `sudo`.
- `-f` follows any child processes the program starts.
- `-e trace=%file,write` keeps only calls that take a file name, and writes.
- `-o ~/api-fail.trace` sends the trace to a file instead of the terminal.

`--check` makes `station-api` load its configuration and exit without starting the server.

```console
learner@gull:~$ sudo strace -f -u station -e trace=%file,write -o ~/api-fail.trace /usr/local/bin/station-api --check
station-api: cannot load configuration
learner@gull:~$ tail -n 6 ~/api-fail.trace
[capture] openat(AT_FDCWD, "/etc/station/station.conf", O_RDONLY|O_LARGEFILE) = 3
[capture] openat(AT_FDCWD, "/etc/station/api.d", O_RDONLY|O_NONBLOCK|O_LARGEFILE|O_CLOEXEC|O_DIRECTORY) = 3
[capture] openat(AT_FDCWD, "/etc/station/api.d/10-cache.conf", O_RDONLY|O_LARGEFILE) = 3
[capture] openat(AT_FDCWD, "/etc/station/api.d/40-alerts.conf", O_RDONLY|O_LARGEFILE) = -1 EACCES (Permission denied)
[capture] write(2, "station-api: cannot load configu"..., 39) = 39
[capture] +++ exited with 1 +++
```

(With `-f` and `-o` together, strace starts each line with the process ID: the `[capture]` column.)

Read a failing trace from the bottom. The program wrote its message to descriptor 2, standard error, and exited with status 1. The call immediately before the message is the last one that failed: the kernel refused to open `/etc/station/api.d/40-alerts.conf` for `station`, with `EACCES`. The manual never mentioned `api.d`; the trace shows the program reading every `.conf` file in it, in name order, after `station.conf`.

`<TraceView path="/home/learner/api-fail.trace" />` (built, see `docs/authoring/linux-lab.md`) shows the learner's own file with each line explained and the failing line marked.

**Check** (`<TaskCheck lab="strace-diagnose">`): stages A1 and A2 below. Gates step 5.

#### Step 5: What EACCES means

Each system call's manual page, in section 2, lists the errors the call can return and what they mean for it. Open the page for `openat` (it shares a page with `open`), search for the error by typing `/EACCES`, and quit with `q`. Then look at the file.

```console
learner@gull:~$ man 2 openat
[...]
       EACCES The requested access to the file is not allowed, or search permission is denied for one of the
              directories in the path prefix of pathname, or the file did not exist yet and write access to the
              parent directory is not allowed.  (See also path_resolution(7).)
[...]
learner@gull:~$ ls -l /etc/station/api.d/
total 8
-rw-r--r-- 1 root root [capture] 10-cache.conf
-rw------- 1 root root [capture] 40-alerts.conf
```

The file can be read and written by its owner, root, and by nobody else. `station` is not root, so opening it for reading fails with `EACCES`. Had the file been missing, the error would have been different, and so would the fix; the program prints the same sentence for both. That is why the trace beats the message.

**Question** (`<Quiz>`). Which error would `openat` have returned if `40-alerts.conf` did not exist?

- **`ENOENT`.** (right)
- `EACCES`. *Feedback:* `EACCES` means the file exists and this user may not open it this way.
- `EPERM`. *Feedback:* `EPERM`, "Operation not permitted", is for operations that need privilege, such as giving a file to another owner. Mode bits give `EACCES`.
- `EBADF`. *Feedback:* That means a bad file descriptor: a number that is not open.

#### Step 6: Root sees no problem

Run the same check as root, the way many people would try it first.

```console
learner@gull:~$ sudo /usr/local/bin/station-api --check
station-api: configuration OK
```

Nothing changed but the user. Root's capabilities include `CAP_DAC_OVERRIDE`, which lets a process open a file whatever its mode bits say (20.1). So the program works under `sudo` and fails as a service, and a trace taken as root would show `= 3` for this file and hide the cause. That is why step 4 used `-u station`. When something works with `sudo` and fails without it, suspect permissions first.

The quick fixes that make the error go away all give the service, or everyone, more than it needs. Remember what the file holds: the token for sending alerts.

**Question** (`<Quiz>`). Which change should you make?

- `chmod 644` the file. *Feedback:* Every account on the machine, `pat` included, could then read the alert token.
- `chown station` the file. *Feedback:* The service could then rewrite its own alert settings, and so could anyone who took over the service.
- Run the service as root (`User=root`). *Feedback:* That gives the service every privilege on the machine, to read one file.
- **Keep the owner root, give the group `station` read access: mode 640.** (right)

*Explain:* Root keeps sole write access; the group `station`, whose only member is the service account, may read; other accounts get nothing. An ACL for the user `station` (`setfacl -m u:station:r FILE`, 5.6) is equally good, and the check accepts it.

#### Step 7: Fix it and test it

Change the group and the mode. Test as `station` before touching the service, then restart it and ask it for the latest reading.

```console
learner@gull:~$ sudo chgrp station /etc/station/api.d/40-alerts.conf
learner@gull:~$ sudo chmod 640 /etc/station/api.d/40-alerts.conf
learner@gull:~$ sudo -u station /usr/local/bin/station-api --check
station-api: configuration OK
learner@gull:~$ sudo systemctl restart station-api
learner@gull:~$ curl -s http://127.0.0.1:8080/latest
[capture: one JSON object, the latest reading]
```

Each `sudo` has a reason: the file belongs to root, `-u station` switches to another user, and only root may restart a system service. Testing as `station` first matters: every failed restart counts towards systemd's start limit (five starts in ten seconds by default, 8.3), and once it is reached even a fixed service will not start until `sudo systemctl reset-failed station-api`.

#### Step 8: Watch the running service

strace can attach to a process that is already running, with `-p PID`, and detach without stopping it. Tracing another user's process needs root. Attach for five seconds in the background, then send a request while strace watches. `timeout 5` ends strace on time; `&` gives you the prompt back (6.3).

```console
learner@gull:~$ sudo timeout 5 strace -p "$(pidof station-api)" &
[1] [capture]
strace: Process [capture] attached
accept4(3, NULL, NULL, SOCK_CLOEXEC
learner@gull:~$ curl -s -o /dev/null http://127.0.0.1:8080/latest
) = 4
read(4, "GET /latest HTTP/1.1\r\nHost: 127."..., 4096) = [capture]
openat(AT_FDCWD, "/var/lib/station/readings/[capture].csv", O_RDONLY|O_LARGEFILE) = 5
_llseek(5, -1024, [[capture]], SEEK_END) = 0
read(5, [capture], 1024)               = 1024
close(5)                                = 0
write(4, "HTTP/1.1 200 OK\r\nContent-Type: a"..., [capture]) = [capture]
close(4)                                = 0
accept4(3, NULL, NULL, SOCK_CLOEXEC
```

Read it by descriptor. 3 is the listening socket. When strace attached, the service was asleep inside `accept4`, which is what the `S` state in `ps` means (6.4). The connection arrived as descriptor 4. The service read the request from 4, opened today's readings file as 5, moved to its last kilobyte, read it, closed it, wrote the response to 4 and closed 4. Then it went back to sleep. On this 32-bit machine the move is `_llseek`, a call that passes a 64-bit file position in two 32-bit halves.

How does strace see all this? Through the system call `ptrace`, defined here with `<Term>`: "the system call a debugger or tracer uses to stop another process, read its registers and memory, and let it go on". The kernel stops the traced process at every system call entry and exit, and lets strace look before the process continues.

```console
learner@gull:~$ sudo timeout 5 strace -p "$(pidof station-api)" -o /dev/null &
[1] [capture]
learner@gull:~$ grep TracerPid /proc/$(pidof station-api)/status
TracerPid:	[capture]
```

`TracerPid` is the process ID of the tracer, and 0 when nobody is tracing. A process has at most one tracer, so a debugger cannot attach while strace is there.

**Question** (`<Quiz>`). When strace attached, the service was inside `accept4`. What was it doing?

- **Sleeping until a connection arrived.** (right)
- Using the processor to check for connections over and over. *Feedback:* A blocked system call uses no processor time: the kernel wakes the process when a connection arrives. `top` would show it at 0%.
- Nothing: it had crashed. *Feedback:* A crashed process makes no system calls and cannot be attached to; this one answered your request.

#### Step 9: What tracing costs

A traced process stops twice at every system call while strace reads and prints it. Measure what that costs on a program that makes many calls. `-c` counts the calls and prints one table at the end. `time` reports how long a command took.

```console
learner@gull:~$ strace -c ls -lR /usr/share/doc > /dev/null
% time     seconds  usecs/call     calls    errors syscall
------ ----------- ----------- --------- --------- ----------------
[capture]
learner@gull:~$ time ls -lR /usr/share/doc > /dev/null
[capture]
learner@gull:~$ time strace -o /dev/null ls -lR /usr/share/doc > /dev/null
[capture]
```

Compare the two `real` times: the traced run is [capture: the ratio, rounded] times slower. Look at the `errors` column too [confirm from the capture which calls fail, and cut this sentence if none do]: `ls -l` asks every file whether it has extended attributes such as an ACL, and most files have none, so thousands of failed calls are normal (5.6). On a busy server, attach briefly, filter with `-e`, and use `-c` when counts are enough.

A trace also copies what the program reads and writes. A full trace of `station-api` would contain the alert token, in a `read` line. Treat trace files like the files they show, and delete them when you are done.

**Question** (`<Quiz>`). A busy web server makes 50,000 system calls a second. What happens if you attach strace to it without a filter?

- **It slows down a great deal, because every call now stops twice and waits for strace.** (right)
- Nothing: strace only watches. *Feedback:* Watching with `ptrace` means stopping the process at every call. Observation is not free.
- strace skips the calls it cannot keep up with. *Feedback:* Sampling tools do that. strace never skips a call: it makes the process wait instead.

#### Step 10: Check, recall and recap

**Check** (`<TaskCheck lab="strace">`): stages B1 to B8 below. Gates the recap.

Recall questions and the recap, as below. Then the optional part.

### Checks

Both checks run as root inside the machine, through the check runner (labs.md section 2). They read state and change nothing. `FILE` is `/etc/station/api.d/40-alerts.conf`.

**`strace-diagnose`** (step 4)

| Stage | Passes when | Failure message |
|---|---|---|
| A1. Trace saved | `/home/learner/api-fail.trace` exists and is not empty | "There is no trace at `~/api-fail.trace`, or it is empty." |
| A2. It shows the failure | a line matches `"/etc/station/api\.d/40-alerts\.conf".*= -1 EACCES` | If the file appears with `= 3`: "In this trace `40-alerts.conf` opened without error, so the program ran with more rights than the service has. Trace it as the user `station`." Otherwise: "The trace does not show `40-alerts.conf` failing. Trace `station-api --check`, run as `station`, with file calls included." |

**`strace`** (step 10)

| Stage | Passes when | Failure message |
|---|---|---|
| B1. Running | `systemctl is-active station-api` is `active`, and 5 seconds later it still is, with the same `MainPID` | "station-api is not running: `systemctl is-active` says `STATE`." or "station-api restarted while being checked: it is failing and being restarted." |
| B2. Answering | `curl -s -m 3 http://127.0.0.1:8080/latest` returns HTTP 200 with a body containing `"flag":` | "Nothing answers on 127.0.0.1:8080." or "The service answered with HTTP CODE." |
| B3. Still `station` | `systemctl show -p User --value station-api` is `station`, and the main process's user (`ps -o user= -p MAINPID`) is `station` | "The service now runs as USER. It works because root ignores file modes (step 6). Undo that change and fix the file instead." |
| B4. `station` can read | `runuser -u station -- test -r FILE` succeeds | "`station` still cannot read `40-alerts.conf`." |
| B5. `station` cannot change it | `runuser -u station -- test -w FILE` fails, and so does `test -w /etc/station/api.d` | "`station` can write to `40-alerts.conf` (or to `api.d`), so the service could change its own alert settings. Read access is enough." |
| B6. Nobody else can read | `runuser -u pat -- test -r FILE` fails | "`pat` can read `40-alerts.conf`, so every account can read the alert token. Allow `station`, not everyone." |
| B7. File intact | the file exists and its SHA-256 equals the value recorded for the snapshot | "`40-alerts.conf` has changed or gone. Reset the lab to get it back, and change only who may read it." |
| B8. No new groups | `id -nG station` is `station`, as at the start | "`station` has been added to the group GROUP. That gives the service every file the group can read; give it this one file instead." |

**Routes accepted.** `chgrp` and `chmod 640` (in letters or numbers); `chown root:station` with `chmod 640`; `install -m 640 -g station` from a copy; an ACL for the user `station` with the mode left at 600 or 640. **Routes refused, each by a named stage:** `chmod 644` (B6), `chown station` (B5), `User=root` or a drop-in setting it (B3), adding `station` to `root` or another group (B8), emptying or deleting the file (B7), fixing the file but not restarting the service (B1).

**Start and reference.** On the starting state A1, A2 and B1 fail. On the reference end state (the commands of step 7, plus the trace of step 4) every stage passes. The build runs both for every lab (labs.md section 2).

### Hints

For finding the cause (step 4):

1. The program does not say which file it failed on. How could you see every file it tries to open?
2. Run `station-api --check` under strace as the user the service runs as, save the trace, and read it from the bottom. Which call failed last before the message?
3. Run `sudo strace -f -u station -e trace=%file,write -o ~/api-fail.trace /usr/local/bin/station-api --check`, then `grep EACCES ~/api-fail.trace`. The line names the file `station` cannot open.

For the fix (step 7):

1. Who needs to read this file, who must not, and who should be able to change it?
2. Look at the file with `ls -l`. Which owner, group and mode let `station` read it and nobody but root change it?
3. Run `sudo chgrp station FILE` and `sudo chmod 640 FILE`, test with `sudo -u station /usr/local/bin/station-api --check`, then `sudo systemctl restart station-api`.

### Common mistakes

| Mistake | What the learner sees | Fix |
|---|---|---|
| `sudo -u station strace -o ~/api-fail.trace ...` | `strace: Can't fopen '/home/learner/api-fail.trace': Permission denied` | strace itself runs as `station` and cannot write in your home. Run strace as root and the program as `station`: `sudo strace -u station ...` |
| Tracing as root, without `-u` | The trace shows `40-alerts.conf` opening with `= 3`, and the program prints `configuration OK` | Trace as the user the service runs as (step 6) |
| Reading the first error in the trace | Time spent on `ENOENT` for `/etc/ld.so.preload` | Read from the bottom: the last failure before the message |
| Leaving out `--check` after the fix | With the service running, the hand-started copy fails; its trace shows `bind(...) = -1 EADDRINUSE (Address already in use)` | Use `--check`, or stop the service first. The error is itself worth reading: the port is taken |
| Restarting before the fix works | `Job for station-api.service failed`, and the journal says `Start request repeated too quickly` | Fix and test as `station` first, then `sudo systemctl reset-failed station-api` and start it |
| `strace -p` without `sudo` | `strace: attach: ptrace(PTRACE_SEIZE, [capture]): Operation not permitted` | Tracing another user's process needs root |
| `sudo ... &` asking for a password | The job stops at once: `[1]+ Stopped` | A background job cannot read the terminal (6.3). Run `sudo true` first, then start the job again |
| `chmod 644`, `chown station`, `User=root`, `usermod -aG root station` | The check names the stage that failed (B6, B5, B3, B8) | Step 6 |

The check runner recognises the first two from the state: a trace file in which `40-alerts.conf` opens successfully (A2), and a service running as root (B3).

### Recall questions

1. **This lab.** A program prints only `error: failed`. The last lines of its trace are `connect(3, {sa_family=AF_UNIX, sun_path="/run/app/app.sock"}, 110) = -1 ENOENT (No such file or directory)` and `write(2, "error: failed\n", 14) = 14`. What is wrong?
   - **The socket file it connects to does not exist: whatever should create it is probably not running.** (right)
   - It has no permission to use the socket. *Feedback:* That would be `EACCES`.
   - The network is down. *Feedback:* `AF_UNIX` is a local socket, a file on this machine.
   - Its `write` failed. *Feedback:* `write` returned 14, the number of bytes it was asked to write.
2. **Nearby (17.1).** Why must `cat` ask the kernel to read `/etc/hostname` instead of reading the disk itself?
   - **A user program cannot reach devices or other processes' memory; the kernel does that for it and checks permissions on the way.** (right)
   - Because the kernel is faster at reading. *Feedback:* Speed is not the reason: a program in user space is not allowed to touch the disk controller at all.
   - Only to turn the name into a disk address. *Feedback:* The kernel does that too, but it also checks who is asking, and does the reading.
3. **Far back (5.1).** A file is `-rw-r----- root station`. Can `pat`, who is not in the group `station`, read it without `sudo`?
   - **No: `pat` is not the owner and not in the group, and other users have no permissions.** (right)
   - Yes, every user can read files in `/etc`. *Feedback:* Many files in `/etc` are readable by everyone because their mode says so, not because of where they are. `/etc/shadow` is not.
   - Yes, because `r` appears in the mode. *Feedback:* The `r` is in the owner's and the group's columns. The last three characters, for everyone else, are `---`.

### Recap

- strace prints every system call a program makes, with its arguments and result. A failed call shows `-1`, the error name and its description.
- Read a failing trace from the bottom: the last failed call before the error message is usually the cause. Earlier `ENOENT` lines are usually normal.
- Trace a service as its own user (`sudo strace -u USER`). Root ignores file modes, so a trace taken as root hides permission errors.
- Tracing stops the process at every call: attach briefly, filter with `-e`, and treat trace files as secret.

### On your own Linux (optional)

In `<Callout tone="note" title="Optional: on your own Linux">`:

strace is packaged everywhere: `sudo apt install strace`, or `sudo dnf install strace` on Fedora. Three things to try:

- See which startup files your shell reads: `strace -e trace=%file -o /tmp/bash.trace bash -lic exit`, then `grep -v ENOENT /tmp/bash.trace | grep -E 'profile|bashrc'` (7.2).
- Compare call numbers: `strace -n -e trace=write echo hi`. On a 64-bit PC `write` is 1, not 4.
- If `strace -p` refuses to attach to one of your own processes with `Operation not permitted`, read `/proc/sys/kernel/yama/ptrace_scope`. A `1` means a process may be traced only by its ancestors unless the tracer is root, so attach with `sudo`. [F-A28]

Do not attach to processes on machines you do not administer, and remember that a trace can contain passwords and tokens.

### What labs.md must provide for this lab

- **Packages:** `strace`, `manpages-dev` (Debian keeps sections 2 and 3 of the manual there), `curl`, `util-linux` (for `runuser` in the checks).
- **`/usr/local/bin/station-api`**, built from `/usr/local/src/station/` with `-D_FILE_OFFSET_BITS=64`, like Debian's own packages. It reads `/etc/station/station.conf`, then every `*.conf` in `/etc/station/api.d/` in name order (`scandir` with `alphasort`). On any failure to open or parse a file it prints exactly `station-api: cannot load configuration` to standard error and exits with status 1; it never says which file. `--check` loads the configuration, prints `station-api: configuration OK` and exits 0. The server is one single-threaded process: `accept4` on 127.0.0.1:8080, `read` the request, answer `/latest` from the last 1 KiB of today's readings file, `write`, `close`.
- **`man 8 station-api`**, which names `station.conf` and nothing else.
- **Snapshot `17.2-start`:** the Internals starting state (labs.md) with `40-alerts.conf` added (mode 600, root:root, an `alert_url` and an `alert_token` line, SHA-256 recorded in `checks.sh`); `station-api.service` failed after reaching its start limit, with the failures in the journal; the group `station` with no member but `station`; `pat` in no group that can read the file.
- **Captures:** every `[capture]` above, taken from this snapshot on the course image, and the reference end state for the build's check test.

### How a step becomes MDX

The file is `content/syscalls/strace/lesson.mdx`. Step 4, as it goes in the file:

````mdx
<Step>

## Trace the service as its own user

Now trace the service the way systemd runs it: as the user `station` (the unit says `User=station`). Four options do the work:

- `-u station` runs the program as `station`, with its groups. strace must be root to do that, hence `sudo`.
- `-f` follows any child processes the program starts.
- `-e trace=%file,write` keeps only calls that take a file name, and writes.
- `-o ~/api-fail.trace` sends the trace to a file instead of the terminal.

`--check` makes `station-api` load its configuration and exit without starting the server.

```console
learner@gull:~$ sudo strace -f -u station -e trace=%file,write -o ~/api-fail.trace /usr/local/bin/station-api --check
station-api: cannot load configuration
learner@gull:~$ tail -n 6 ~/api-fail.trace
```

<TaskCheck lab="strace-diagnose">

Save a trace of `station-api --check`, run as `station`, in `~/api-fail.trace`, and find the call that failed.

</TaskCheck>

<Hints>

<Hint>The program does not say which file it failed on. How could you see every file it tries to open?</Hint>
<Hint>Run `station-api --check` under strace as the user the service runs as, save the trace, and read it from the bottom. Which call failed last before the message?</Hint>
<Hint>Run `sudo strace -f -u station -e trace=%file,write -o ~/api-fail.trace /usr/local/bin/station-api --check`, then `grep EACCES ~/api-fail.trace`. The line names the file `station` cannot open.</Hint>

</Hints>

Read a failing trace from the bottom. The program wrote its message to descriptor 2, standard error, and exited with status 1. The call immediately before the message is the last one that failed: the kernel refused to open `/etc/station/api.d/40-alerts.conf` for `station`, with `EACCES`.

<TraceView path="/home/learner/api-fail.trace" />

</Step>
````

The live machine is declared once, in step 1, as `<Terminal snapshot="17.2-start" machines={["gull"]} />`, and stays docked beside every later step. The text after `<TaskCheck>` is shown once the check passes, so the explanation never gives the answer away before the learner has found it.

---

## 17.3 File descriptors in depth (`file-descriptors`, lab, 15 min)

- **Opens on** a loss without an error (tried): a log of 2 GB is emptied with `: > readings.log`, its program goes on writing, and `ls -l` shows the old size again after the next line. `od -c` shows why: zeros up to the old position, then the new line. Build it small in the first step: `exec 3> w; echo abc >&3; : > w; echo def >&3; od -c w`: `\0 \0 \0 \0 d e f \n`. Who remembers the position? Not the file.
- **Three tables.** The number in the process; the *open file* in the kernel, with position, mode and flags; the inode. 3.3 and 4.1 had the outer two. Everything in this lesson is about the middle one. `<FdTable>` shows numbers only; here the item's own **interactive**: a process with its numbers, the open files, the inodes, and buttons for `open`, `dup` (`exec 5<&3`), `fork`, `read 4 bytes`, `close`. The learner watches which lines move together.
- **See it:** `ls -l /proc/$$/fd`, `cat /proc/$$/fdinfo/3`: `pos`, `flags` (octal: 0100000 is `O_LARGEFILE`, 02000 `O_APPEND`), `ino`. For the station's own: `sudo ls -l /proc/PID/fd` of `station-api` and `sudo lsof -p PID`: files, a socket, a pipe to the journal, `anon_inode:[eventpoll]`. What `lsof` reads, the learner can read.
- **Two opens or one?** (tried) `exec 3<f 4<f`: both read `one`. `exec 5<&3`: 5 goes on where 3 stopped; `fdinfo` shows the same `pos` for 3 and 5, another for 4. Predict before each.
- **Across `fork`** (tried): `( read a; ( read b; echo "child: $b" ); read c; echo "parent: $c" ) < f`: the child has read `two`, and the parent goes on with `three`. This is why `{ head -n 1; sort; } < file` works, and why `while read … ; do ssh …; done < list` ends after one line (7.7, 12.3): ssh reads the rest of the list. `ssh -n`.
- **Append is a promise of the kernel** (tried): the opening case with `3>>`: `def` is at the start, no zeros. With `O_APPEND` the kernel goes to the end for each write, in one step. So logs are opened with `>>`, two writers do not overwrite one another, and 8.4's `copytruncate` is safe only then.
- **A leak.** `setup.sh` starts `tide-feed.service`, a loop in bash that opens its log for every line with `exec {log}>> …` and never closes it, with `LimitNOFILE=64` (tried with 40): after some seconds `Too many open files` for every line, and the program still runs. `ls /proc/PID/fd | wc -l` grows; `lsof -p PID` shows sixty times the same file. `EMFILE` is 24; the limit is the process's own (`/proc/PID/limits`, `ulimit -n`: 1024, tried), not the machine's (`/proc/sys/fs/file-nr`).
- **What people do:** raise the limit. Then it takes longer. Restart every night: the same. The mend is one line.
- **Closed is not gone:** a deleted file that somebody holds (10.1), now with its reason: the inode lives as long as a name or an open file points to it. `cat /proc/PID/fd/6` gives the content of a deleted file (tried): a rescue worth knowing. In a `<Reveal>`.
- **Task.** `tide-feed` runs for as long as one likes with a handful of descriptors, writes every line, and its limit is not raised. **Check:** the service runs and is enabled as before; `LimitNOFILE` 64 or less; the number of descriptors is the same at two moments 3 s apart and under 15; lines are added in between, in append mode (`fdinfo` or a truncation test on a copy: announced); no line of the old log is lost. Correct routes: close each time, open once before the loop, or `date >> file` in the loop. **Mistakes:** the limit raised; the service restarted by a timer; the log opened once with `>`, which empties the old one; `exec {log}>&-` in the wrong place, so that only the first is closed.
- **Recall:** two shells append to one log with `>`: what is lost, and why not with `>>`?

## 17.4 Executables, shared libraries and the loader (`executables-and-libraries`, lesson, 15 min)

- **`setup.sh`:** `~/loader` with `wind` (needs `libunits.so`, which is not found), its two sources of a few lines each, `libunits.so` in a folder `lib/`, `lost` (a program whose interpreter is `/lib/ld-linux.so.9`), `report.sh` with Windows line ends, `other` (the first bytes of a program for another processor). Built by `gcc` when the disk of the lesson is made, not while the learner waits: a small program takes 2 s here (tried).
- **Opens on** a lie (tried): `ls -l lost` shows a program with `x` for everyone; `./lost` says `cannot execute: required file not found`. An older bash says `No such file or directory`, about a file that is plainly there. Which file is missing?
- **What is in the file:** `file`, `od -A d -t x1z -N 32 /bin/true` (tried): `7f 45 4c 46`, "ELF", then 32 bits, little end first. `readelf -h` puts names to the same bytes. A text with `#!` and one with `\x7fELF`: the kernel looks at the first bytes and decides (6.1's `execve`, F-U… for `#!` if there is one).
- **`readelf -l`:** what is to be put where in memory, with which rights: a part `R E` (instructions), one `RW` (data), one `R`. And `INTERP`: `[Requesting program interpreter: /lib/ld-linux.so.2]`. So a program with libraries has an interpreter as a script has: `#!/bin/bash` and `INTERP` are the same idea. The kernel loads the interpreter and starts *it*. Now the opening is solved (`readelf -l lost | grep interp`), and `report.sh` with it: its interpreter is called `/bin/bash\r` (tried: the same message). `other` (tried): `Exec format error`, 126 and not 127.
- **What the loader does:** `strace ./wind` or, shorter, `LD_DEBUG=libs ./wind` (tried): reads what is `NEEDED`, looks in `LD_LIBRARY_PATH`, then in the program's `RUNPATH`, then in `/etc/ld.so.cache`, then in `/lib` and `/usr/lib`; maps each; then jumps to the program. `ldd` (tried): `libunits.so => not found`. **Interactive in the item's folder:** the search, stop by stop, with switches for the variable, the `RUNPATH`, `ldconfig`: where is it found, and which wins?
- **Three ways to mend `wind`** (all tried): `LD_LIBRARY_PATH=lib ./wind` for one run; the library in `/usr/local/lib` and `ldconfig` (before `ldconfig` it is still not found: the cache); `-Wl,-rpath,'$ORIGIN/lib'` when it is built. Which for what? The first in a profile for everybody is a well-known way to break other programs.
- **Why at all?** One copy of `libc` in memory for all (`/proc/*/maps`, 18.1), and one mend for all: Heartbleed was mended by one package and a restart of everything that used it. `sudo lsof | grep DEL.*lib` after an upgrade, `needrestart` (9.3). The price: static against dynamic (tried): 726 kB against 15 kB, 19 system calls against 35. Go programs are static for that reason.
- **`LD_PRELOAD`** (try again with `unsigned int getuid(void)`): a library of two lines in front of all others, and `whoami` says root. Is it? `cat /etc/shadow`: `Permission denied`. The program believes it, the kernel does not. And `su` ignores the variable without a word (tried): for setuid programs the loader drops it. Why? The learner can say.
- **`ldd` runs things:** its manual page advises against using it on a program one does not trust; `objdump -p FILE | grep NEEDED` only reads.
- **`<MemoryMap>`** (built, see `docs/authoring/linux-lab.md`) at the end on `wind` or on the learner's shell: program, libraries, heap, stack, the picture with which chapter 18 begins.
- **No task;** two `<MachineAnswer>`s: which package brings the loader (`dpkg -S`: libc6; mind `/lib` as a link to `usr/lib`, tried: `/lib/i386-linux-gnu/libc.so.6` is not found by dpkg, `/usr/lib/…` is), and how many libraries `nginx` needs.
- **Recall:** 127 and `not found` in four cases: a missing command, a missing interpreter, a missing library, a missing file as an argument. Who says it each time?
