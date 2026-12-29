# The Linux course's machine

How a Linux lesson uses the lab machine, how its checks are written and tested, and what an interactive may ask it.
Writers read sections 1 to 5, people who build interactives also read 6, and whoever changes the machine itself reads 7.
`content/command-line/first-commands/` is the model lab.

## 1. What it is

`gull` is a real Debian 13 machine (32-bit, 256 MB, systemd) that runs inside the page in an x86 emulator (v86). Every
learner starts from the same saved state, taken at 09:00:01 UTC on 29 December 2026, logged in as `learner`. The page
answers its weather sensor, so the readings keep coming, one every ten seconds.

- **There are four saved states of it.** Chapters 1 to 7 start from the one above (`core-start`). Chapters 8 to 10 start from
  `admin-start`, 09:00:01 UTC on 5 January 2027: the same server a week later. Chapters 11 to 16 start from `net-start`, 14:00:01
  UTC on the same day, with the work of chapters 8 to 10 done. The project 16.4 has `blank-start`, 09:00:01 UTC on 6 January
  2027: gull installed anew. `src/lib/machine/states.ts` says which chapter gets which. A learner who goes from one to the other gets the other machine, with their home directory.
- **It is one machine for all lessons of a level.** It stays on while the learner goes from lesson to lesson. A reload starts it
  again from the saved state and puts back two things: the learner's home directory and the time on the lab's clock.
  Nothing else that was changed outlives a reload, so a lesson must not lean on a change an earlier lesson made outside
  `/home/learner`. If yours needs one, make it in `setup.sh`.
- **Readings it missed are written when it wakes up**, and the weather is a fixed function of time
  (`src/lib/machine/weather.ts`), so every learner has the same files. All of November's and earlier readings are in
  monthly `.csv.gz` files, 30 November to 28 December are complete daily files, and the 29th grows.
- `learner` has the password `gull-lab` and may use `sudo`.
- **`sudo reboot` works.** It takes about half a minute, the disk keeps what was written, and the clock goes on. The page
  reads `/boot/vmlinuz-…` and `/boot/initrd.img-…` from gull's own disk, so an initramfs that the learner made with
  `update-initramfs` (about 40 s) is the one that starts.
- **There is no boot loader on the disk; the page plays GRUB.** In chapter 19 (`stopsAtMenu` in `states.ts`) a restart
  stops at its menu, drawn in the terminal with GRUB's keys: arrows, Enter, `e`, Ctrl+X or F10, Esc. The edited `linux`
  line is what the kernel gets (`root=UUID=…`: in about one start of fifty the second disk answers first and is `sda`),
  so `init=/bin/bash`, `systemd.unit=rescue.target`, `ro`, a wrong `root=` (the `(initramfs)`
  shell) and a missing file (`error: file … not found.`) all do what they do on a real machine. Entries come from
  `/boot/grub/grub.cfg` if there is one. In those lessons the terminal's menu can also restart gull or cut its power; after
  a power cut ext4 replays its journal, and what was not synced is gone. While nobody in gull answers (at the menu, in a
  rescue shell) checks say that gull is not up, and nothing is saved.

### What a week left on the later machine

All of it really happened to the machine while it was built, one night after the other, so journal, files and times agree.

| | |
|---|---|
| Boots | 15 December 10:12, 29 December 08:57, 2 January 18:03 (after the power went off at 17:41: the journal before it ends without a goodbye), 5 January 08:57 |
| Backups | `/var/backups/station`: 11 to 25 December good, about 19 MB each; from the 26th every one is 0 bytes. `journalctl -t station-backup` has all five tries of each night, 03:00 to 03:20 |
| Why | the disk is full: about 8 MB are free. A forgotten file of pat's, `/var/tmp/disktest` (217 MB, March 2025), and backups that nobody deletes |
| Damage at 03:00 | readings missing from 03:00 to 03:20 each night, and `logrotate.service` failed on 5 January |
| Guesses | from 27 December, three or four times a day, `10.20.0.66` tries names and passwords over SSH. On 3 January at 04:12:48 it guesses pat's password, looks around and leaves a key in `/home/pat/.ssh/authorized_keys`. On 4 January at 04:09:52 it comes back with the key. Nobody has noticed. Chapter 14 is about this: other lessons do not give it away |
| From level one | the accounts `amara` and `tomas`, the group `devs`, `/srv/team`, `units = metric` |
| Packages | `/srv/mirror`, a signed source on the machine itself; eleven installed packages are older than those in it (`09-packages.md`) |
| Off until used | `systemd-timesyncd`; `ntp.station.internal` answers |
| Second disk | `/dev/sdb`, 1 GB, empty. A reload empties it again |

The journal takes 32 MB. A size limit under that deletes the oldest part at once, and with it December.

### What the morning left on the machine of the afternoon

`net-start` is `admin-start` after the `leaves.sh` of ten lessons, each at an hour when it could have been done, and one more
restart at 13:57. So a lesson of chapters 11 to 16 finds, without a `setup.sh`:

| | |
|---|---|
| Services | `station-collect`, `station-api` (127.0.0.1:8080) and `station-archive.timer` under systemd, sandboxed; the journal with a size limit that still has December; `systemd-timesyncd` on |
| Web | nginx with the site `station` on 127.0.0.1:80, installed by the learner. From another computer nothing answers on port 80 yet |
| Packages | everything up to date, both apt timers on |
| Disk | `/` is 81 % full, 380 MB free. `/var/tmp/disktest` is gone, `/usr/local/sbin/station-backup` keeps seven good backups (six of December, one of this morning) |
| Second disk | the volume group `data` on `sdb1` and `sdb2`, the volume `archive` (420 MB) at `/srv/archive` with the monthly archives, by `/etc/fstab` |
| Not done | the guessed password and pat's stranger key: still there, for chapter 14. No firewall (`nft list ruleset` prints nothing). SSH as Debian installs it |
| Boots | those of the later machine, 5 January 08:57 to 13:55, and 13:57 |

### gull installed anew

`blank-start` is for the project 16.4 alone. The name, the address, `learner` with their password and `sudo`, the package source with
nginx and restic, `python3` and `python3-apt` for Ansible, and an empty second disk. New host keys, a new `machine-id`, a journal that
begins at 08:57, everything up to date. There is no station, no nginx, no account, no data, and the learner's home directory is empty
too: the page keeps the one of the old gull for the other lessons, and this one for itself. The sensor answers on the serial port,
so a collector that is put back works at once. What was not collected in between stays missing.

A reload empties it again, but for the home directory. That is no loss there: the playbook is on desk, and running it again is what the
project is about.

### The network

`gull` is `10.20.0.2`. Its gateway, `gw` (`10.20.0.1`), answers ping and serves DNS and the lab clock over NTP.
The search domain is `station.internal`. `ntp` points to the gateway and `www` is an alias for `gull`. DNS also
knows `desk` (`10.20.0.3`), but it does not answer until a second machine is attached.

`traceroute outside.test` shows the gateway and then `192.0.2.10`. That host answers ping and serves a single line
at `http://outside.test/`. There is no route to the internet or to another tab. Other neighbours do not answer.

For a later firewall check, `await engine.network.probe({ from: "10.20.0.66", to: "10.20.0.2", protocol: "tcp", port: 22 })`
asks whether the unnamed neighbour can reach SSH. It reports `answered`, `refused` or `silent` (no reply in two
seconds). It can also send UDP or ICMP. This is a page call, not yet a shell helper.

## 2. In the lesson

`<Lesson machine>` puts the terminal beside every step. An article has no dock: `<Terminal />` puts a button in the text
that opens one.

| Component | Use |
|---|---|
| `<TaskCheck lab="NAME">` | A task in one or two sentences, checked by `check_NAME`. Holds the step until it passes. |
| `<MachineAnswer compute="NAME">` | A question whose answer `answer_NAME` works out on the learner's machine. `kind`: `number` (default), `text` or `path`. `tolerance` for numbers that move, `unit`, `exact` when capitals matter (an option, a file name), `hint`, `explain` (backticks work in both). An answer that prints several lines accepts any of them. After three misses the answer is shown. |
| `<Hints>` with three `<Hint>`s | Where to look, what to look for, the step itself. Goes under the task. |
| `<AnnotatedOutput command output parts />` | Output with its parts coloured, an arrow from a name to each of them, and what each one means below. `output` is copied from the machine, with every part between guillemets after a key: `«size:4096» «name:api.d»`. Take the spaces in front of a right-aligned number in as well (`«size: 292»`); parts with one key on lines that follow each other become one column. `parts` says what each key stands for, in the order of the notes: `{{ size: { label: "Size", note: "The size of the file in bytes." } }}`. A `label` has one to three words, a `note` is a full sentence (backticks work) and may be left out. `prompt` is `learner@gull:~$` unless you say otherwise; leave `command` out for a line of a file. At most eight or nine parts. There are three layouts, and the component picks one. If nothing stands under the parts (a table, one line), the names are written below with arrows. If each part ends a line of its own (`/proc/meminfo`, a settings file, `diff`), the names are written beside the lines, which looks best when the lines have fewer than about 35 characters. Otherwise, and where a line is too long for the screen, the parts are numbered in front of the lines. Prefer one of the first two: shorten long output with `[...]`, or mark fewer parts. Tabs are copied as tabs. A key without a part, or the other way round, is an error in the browser. |
| `<CommandParts parts caption />` | One command line taken apart, or a prompt. Each part is `{ text, label, note }`; leave `label` out for text that needs no name. |
| `<KeyPath start="cat" />` | Model a keypress with `cat` (default) or `bash`. Live settings come from `stty`. With `gate`, enter a non-empty line and follow it through the model. |
| `<InodeView directory="/home/learner/links" />` | Follow up to eight names. Optional `names` is an array of basenames. With `gate`, give one file two visible names. |
| `<PipelineView command="…" examples={["…"]} directory="…" />` | Run one foreground pipeline of up to six commands as learner and replay the trace. Defaults to the gale example in `/var/lib/station/readings`. With `gate`, run at least two stages without diagnostics and reach the end of the replay. |
| `<FdTable />` | Set `command` (default `ls /etc/station /etc/staton`), `pieces` (offered) and `start` (placed). Both arrays take `> out.txt`, `2> err.txt`, `>> out.txt`, `2>&1`, `1>&2`, `< in.txt` and `&#124; wc -l`. The pipe stays last and connects first. With `gate`, run with at least one piece. Instead use `pid="shell"`, a PID or a process name pattern for the live table. Its gate looks for an open descriptor above 2 other than Bash’s 255. |
| `<RegexLab pattern="34" goal="$3 >= 34" />` | `syntax` is `extended` (default) or `basic`. Pass a short `lines` array or a `file` (first eight lines, relative to the readings directory or absolute). Defaults to six readings from 8 December. Optional `goal` is an awk condition on the sample, with comma-separated fields, and `goalText` says the same in words ("a gust of 34 knots or more"). Always give both. The total always counts matching lines across daily CSV files. With `gate`, change the pattern or syntax to meet the sample goal, or match a line if there is no goal. |
| `<PermissionBits path="/home/learner/.bashrc" />` | Follow `path` (absolute or relative to `/home/learner`) with `people={["learner", "pat", "root"]}` by default. Edits preview a `chmod`, never run it. Instead pass `file={{ name: "notes", owner: "amara", group: "devs", mode: "640", directory: false }}` and `people={[{ name: "tomas", groups: ["devs"] }]}`. Use octal strings or numeric `0o640`. `special` adds setuid, setgid and sticky. `question={{ who: "tomas", what: "write" }}` sets the first test (`read`, `write`, `execute` also mean list, change, enter). Only the mode is modelled, not ACLs or path traversal. With `gate`, change the user or action to find both a yes and a no. |
| `<ProcessTree />` | Follow the live tree, with large branches folded. `root="shell"` shows the login shell on ttyS0, its ancestors and descendants. A PID, user name or regular expression string on the command shows matching processes and their descendants. Select a row for `/proc` details. With `gate`, start a new process under the login shell that appears in the visible tree after its first live reading. |
| `<UnitGraph unit="station-api.service" />` | Start with `unit` (default `station-api.service`) in the middle. Compare what pulls a unit in with what starts before or after it. With `gate`, put a different unit in the middle and look at both views. |
| `<BootTimeline gate />` | The start gull is running on: kernel, initramfs and systemd to scale, then the units that `unit` (default `multi-user.target`) had to wait for, one after the other, with the ten that took longest in a second view. Selecting a unit says when it began, when it was ready and who waited for it, and offers its own chain. The chain is the one `systemd-analyze critical-chain` prints. The first reading of a start takes gull 1 to 8 s; until then a recorded start is shown. With `gate`, find a unit that took more than a second and that the chain did not wait for. |
| `<CgroupTree root="/" />` | Follow `/sys/fs/cgroup`. `root` defaults to `/`; a path such as `/system.slice` or a unit name such as `station-api.service` shows that group, its ancestors and descendants. With `gate`, open a group and have a memory, task or CPU limit appear in the visible tree that was not there at the first live reading. |
| `<UseChecklist gate />` | The USE method as a table: processor, memory, disk and network by utilisation, saturation and errors. **Measure** reads one second of gull (`/proc`, pressure included); a cell at its limit is orange and says why, and the measurement before stands beside it where it differed by ten or more. Selecting a cell says where the number comes from, which command gives the same and what to look for in it. It never says who is to blame. In the first five minutes after a start the disk's utilisation is "not known yet" (F-L107). A queue inside a program (`Recv-Q` of a listening socket) is not in it: that is the point of the third case in 22.1. With `gate`, measure and open an orange cell, or any cell if none is orange. |
| `<FlameGraph file="~/perf.data" recording="api" gate />` | A flame graph of a file that `perf record -g` wrote on gull: each box was called by the one below, and is as wide as its share of the samples. Colours say whose code it is: the program, a library, the kernel. Selecting a box spreads it over the whole width and says how often it was there and how often itself on the processor. gull needs 1 to 4 s for a new file; until there is one, a recording is shown: `"api"` (station-api while days are asked for) or `"gusts"` (22.4). Without `libc6-dbg` most of the C library is "no name". `file` is absolute or relative to `/home/learner`. With `file=""` the recording is always shown. With `gate`, select the box that was itself on the processor most often. |
| `<MemoryMap process="bash" gate />` | The addresses of one process, from `/proc/PID/smaps`: all 4 GB to scale on a strip with the kernel's quarter, then stack, libraries, memory on request (mmap, large `malloc`), other files, heap and the program, each with what was promised, what is in memory and what is shared. Selecting an area says what it is for and lists its mappings with address, rights and size. `VmSize`, `VmRSS` and `Pss` stand above. The learner's own programs at the terminal can be chosen, and `systemd`, `station-api` and `station-collect`. `process` is a name or a number: the newest of that name is shown first, and the shell until there is one (`process="touch"` for 18.1). A program that asks for 60 MB appears within two seconds, and one sees its pages come. With `gate`, select the area with the most addresses. |
| `<TraceView path="~/api-fail.trace" recording="api" gate />` | A file of `strace -o` on gull, line by line: the call, what it is about, its answer and, if the trace has times (`-r`, `-t`, `-tt`, `-T`), how long it took. Selecting a line says in words what was asked and what came back, with the file or address behind each descriptor. Failures are red, everyday ones (`ENOTTY`, `ld.so.preload`, languages) are not. The last call that failed before a process gave up is marked; without one, the call that waited longest (0.3 s or more). Buttons show one kind of call only. `-f` and `-y` are understood, tables of `-c` are not. Over 700 lines, the first 250 and the last 450 are shown. Until there is a file, a recording is shown: `"api"` (17.2, `station-api --check`), `"request"` (17.2, one request, with `-p`) or `"dns"` (23.2, a name server that does not answer). With `gate`, select the marked line. |
| `<NamespaceView kind="net" gate />` | gull's processes in the namespaces they are in, one kind at a time: network, processes, mounts, name, and users, IPC, control groups or clock if a process has one of its own. Each box says what stands in the table (the cards, who is number 1, how many mounts, the name) and has the number that `ls -l /proc/PID/ns` shows. A named network without a process appears too, with its file. Selecting a process says which tables are its own and what its number is inside. Processes that share everything with process 1 wait behind a button. A box started in the terminal appears within two or three seconds. Until the machine runs, a recording with one box is shown. With `gate`, select a process that is in a box other than gull's own. |
| `<DiskMap />` | Follow disks, partitions, volumes, arrays and filesystems: each block stands on what is to its left. `disk="sdb"` shows one disk. Without the machine it shows an empty second disk, and with `stack` two partitions with volumes and a mirror. Selecting a block shows what it stands on and the command that says so. `gate` is one of `"partition"` (a partition on another disk than `sda`, a loop device counts), `"mounted"` (a filesystem on one), `"grown"` (a volume on two partitions), `"degraded"` (an array short of a member, or rebuilding). |
| `<WireView />` | Every frame on the lab's network as it passes, as a ladder between `desk`, `gull`, the router and `outside.test`: ARP, ICMP, DNS, UDP, NTP and TCP, with HTTP, SSH and TLS messages named. Selecting one opens it, frame inside packet inside segment, with the bytes in the same colours. Long transfers are folded into one row. It starts empty when the step opens, shows a recording until the machine is on, and does not see loopback traffic (`tcpdump -i lo` does). `hide` lists kinds switched off to begin with (default `["ntp"]`). `gate` is one of `"arp"`, `"ping"`, `"expired"`, `"unreachable"`, `"dns"`, `"no such name"`, `"handshake"`, `"refused"`, `"silent"`, `"http"`, `"ssh"`, `"tls"`; the port can follow the three in the middle: `"handshake:80"`. With `file="~/web.pcap"` and `on="desk"` it opens a capture that the learner made with `tcpdump -i eth0 -w` instead (the first 96 kB), and `gate` then looks at the file. |
| `<RouteTable gate />` | The routing table of a computer, longest prefix first. The learner types a destination and sees bit by bit which routes fit and which one decides. `on` is the computer shown first (`"gull"`, `"desk"`); with both in the lesson the learner can switch. `examples` are destinations to choose from. `gate` wants one address reached directly and one by the router. |
| `<NetfilterPath ports={[22, 80, 8080]} gate="both" />` | gull's nftables rules as a path: `eth0`, `prerouting`, the decision, `input` with its chains, the program that listens. The learner picks a sender (`desk`, `10.20.0.66`, gull itself) and a port or ping, a real packet is sent, and the kernel's own trace says which rule decided and what the sender hears. Reads the rules every 1.5 s. The trace needs a table `inet course_trace` for about a second; it is not shown. `gate`: `"dropped"` (some packet was dropped) or `"both"` (one port let desk in and dropped the stranger). |
| `<TlsChain source="debian" gate="breaks" />` | A chain of certificates from the server's own down to the root on `desk`, and the four questions a client asks: the name, the dates, the signatures, the trust. The learner changes the name asked for, the date, whether the server sends the certificate in between and whether `desk` has the root; `openssl` on `desk` checks each time, and its command and answer stand below. `source="debian"` is the recorded chain of www.debian.org, `source="gull"` asks port 443 of gull every 3 s. `gate`: `"breaks"` (two different questions were made to fail) or `"trusted"` (all four pass). |
| `<DeskBrowser url gate />` | A browser on `desk`. curl on the machine fetches the page, its styles, its scripts and what the scripts ask for, so the learner sees what `desk` sees: the page, an error page, or the refusal of a certificate. Below it stands the list of requests, each with the headers of its answer. It runs as learner and trusts what is in `/etc/ssl/certs`. `gate` is `"page"` (the station's page opened), `"reading"` (the page got a reading from `/api/latest`) or `"https"` (the page opened over HTTPS that `desk` trusts). |
| `<ExpansionView gate />` | Follow Bash expansions without running the line. `line` defaults to `wc -l $f`, `examples` is an array of lines and `vars` defaults to `{ f: "gust log.csv", n: "3", v: "*" }`. Other variables are unset except `HOME`. `files` takes names of empty files or an object mapping names to text for `$(cat FILE)`. Omit it to follow `~/quoting` (up to 64 names, small text files only), with example files while unavailable. `gate` requires an edit that keeps a space from a variable inside an argument after the command name. Selecting an example alone does not count. |

Beside a terminal, on a screen of 1100 px or more, the lesson scrolls in `<body>` and not with the window, so that its
scrollbar stands beside the text. Scripts for a browser scroll `document.body`. With `?preview=all` the page scrolls as a
whole, for pictures of all of it.

A task goes in a step of its own, with no other question. The terminal is about 80 columns wide at 1280 px and 48 on a
phone, so keep the lines of files you put on the machine to 72 columns or fewer.

## 3. The lab's scripts

They sit beside the lesson and are put on the machine when it opens:

```
content/<chapter>/<lesson>/lab/
  setup.sh        what must be true before the learner starts (only if the machine as saved is not enough)
  checks.sh       check_NAME and answer_NAME functions
  reference.sh    does the task, the way a good administrator would
  leaves.sh       what the finished lesson leaves behind on the server, for the lessons after it (chapters 8 onwards)
  mistakes/*.sh   common mistakes, each with the stage it must fail at
```

All of them run as root under `bash`, after `lab/agent/lib.sh`, which gives `stage`, `fail`, `note`, `as USER COMMAND…`,
`give PATH [MODE] < content`, `mode`, `owner`, `inode`, `sha`, `unit_state`, `http_code`, `wait_for`, and the names `$L`,
`$HOME_L` and `$READINGS`. Read it before you write.

- **A home directory is kept up to 20 MB**, on each computer. If it grows beyond that, the page keeps what it last had, and says
  so above the terminal. So put nothing large there, and warn the learner if they might.
- **`setup.sh` runs every time the lesson is opened**, on a machine that may already hold the learner's half-finished work.
  Use `give` for files in the home directory: it leaves a file alone if it is there. Everything else must be safe to run
  twice. Keep it under two seconds.
- **Lessons that build on each other (chapters 8 onwards).** A reload brings back the saved machine and `/home/learner`, so
  the units made in 8.3 are gone when the learner opens 8.5 the next day. A lesson whose work others rely on has a
  `leaves.sh`: it looks whether that work is there and in order, leaves it alone if it is, and otherwise does it, quietly and
  in a few seconds. A lesson that relies on it names it in a line of its own `setup.sh`:
  `# after: systemd/writing-a-service systemd/the-journal`. Those scripts then run first, in that order
  (`src/lib/course/lab-setup.ts`). Name every lesson it needs; a `# after:` is not followed further back. In chapters 11 to 16 every
  lesson after 11.2 begins that line with `networking/dns`: 11.2 gives desk a wrong address for gull, and its `leaves.sh`
  takes it away again if the task was skipped. The test runs
  `leaves.sh` twice and requires every check of its own lesson to pass afterwards. If some of the work takes too long for that
  and no later lesson needs it, leave it out and say so in a line `# only a part: without the upgrade`: the test then does not
  ask the check.
- **A lesson that breaks something (15.4)** writes a file on gull once it has done the damage, and names it in a line of `setup.sh`:
  `# once: /var/lib/course/restore/begun`. While that file is there, the scripts of `# after:` do not run again. They would repair
  what the learner is meant to repair. Its own `leaves.sh` puts everything right, and later lessons name it **first** in `# after:`.
- **A check is a function made of stages.** It asks questions and changes nothing. It stops at the first `fail`. A message
  says what is wrong on the machine, never what to type. Accept every correct route: one line or three, any editor,
  letters or octal.
- **`$(…)` around a pipeline inside `[ … ]`** hides failures. Work a value out first, then test it.
- **An answer** prints the right answer. Several lines mean "any of these"; the first is the one that is shown. The learner
  can read the function afterwards, so write it the way you would do it at the prompt.
- **A restart in the middle.** A line `# restart` in `reference.sh`, `leaves.sh` or a mistake restarts gull in good order at that
  point (about 40 s) and goes on when it is back. For work that only shows after a start.
- **Two computers (chapters 11 onwards).** A line `# on: desk` in any of the scripts begins a part that runs on desk, and gives
  the lesson both machines and a tab for each in its terminal; `# on: gull` goes back. What comes before the first such line runs
  on gull. The parts of a script run in order, each on its machine. `tell NAME "$VALUE"` hands a value to the parts after it, as
  the variable `NAME`: a public key, a checksum, a count. In `checks.sh` a check may have a function of the same name in both
  parts; gull's stages come first if its part does, and desk's are only looked at when those pass. A lesson that needs desk and
  nothing else puts one line, `# on: desk`, in its `setup.sh`.
- **Logging in from desk (after 12.2).** `leaves.sh` of 12.2 gives whoever skipped it a key without a passphrase. Whoever did it
  has a key with one, and after a reload no agent holds it: `ssh gull` then asks. So a lesson that logs in says once, near its
  first login: if it asks for your passphrase, `eval $(ssh-agent)` and `ssh-add`. In checks use `log_in gull 'COMMAND'` and
  `with_agent COMMAND…` from `lib.sh`. They take the learner's agent if there is one, never ask, and never go through a shared
  connection that is still open. If a check needs a login and `key_opens` says no, let it fail with that as the reason. In
  `reference.sh` begin with `key_for_reference` on desk, `tell PUBLIC …`, and `let_in "$PUBLIC"` on gull. Try both cases:
  `lab/session.mjs --after=ssh/ssh-keys` is a learner who has a passphrase.
- **A stranger's packet.** `probe tcp 22 silent "MESSAGE"` in a check has the page send a packet from 10.20.0.66 to this machine
  when the part is over. The stage above it fails with the message if the answer is not the one wanted: `answered`, `refused` or
  `silent`. Put it last.
- **`reference.sh`** is run for a learner who asks for it. Do the learner's work with `as learner …`, so the files are theirs.
  Its comments are for people.
- **A mistake** starts with `# fails at: THE STAGE'S TITLE`, and `# check: NAME` when the lab has more than one check.

## 4. Real output, always

Every transcript is copied from the machine. This prints a session as a `console` block:

```sh
node --import ./scripts/ts-hooks.mjs lab/session.mjs --lab=text-processing/pipes 'ls -l' 'wc -l *.csv | tail -n 1'
```

`--admin` uses the later machine without a lesson, `--net` that of the afternoon; with `--lab` or `--after` the chapter decides. `--lab` runs the lesson's
`setup.sh` first, `--after` also its `reference.sh`, `--cols=80` sets the width, and `--time` says
how long each command took. A command that starts with `root:` runs unseen, for looking around while you write. One that
starts with `keys:` is typed as it is (`\n`, `\t`, `\e` and `^C` are understood) and shows the screen a second later, for
programs that do not come back to a prompt. With `--desk`, or in a lesson that has desk, a command that starts with `desk:` is
typed there (`desk:root:ss -tln` runs unseen). Commands can also come from a file, one to a line, on standard input.

Long lines in a `console` block wrap by themselves, and output set in columns scrolls. Do not wrap the block in anything.
A block with the prompts of two computers has no copy button, because one paste goes to one terminal: where the learner should copy,
use a block for each computer.

`rg` is not on the machine, `gcc`, `make`, `strace`, `tmux` and `vim` are. There is no internet. Commands that would take a
modern computer a tenth of a second take this one about two; if one takes longer than five, choose another.

## 5. Test it

```sh
node --import ./scripts/ts-hooks.mjs lab/test.mjs text-processing/pipes
```

It starts a machine, runs `setup.sh`, and requires: each check fails on that starting state, passes after `reference.sh`,
and fails at the named stage after each mistake; each answer prints something. All of it must pass. Then open the lesson in
a browser and do it by hand once.

## 6. For interactives

Everything goes through `@/lib/machine/machine` (a client module):

- `useMachine()` gives `{ phase, busy, item, … }`. `phase` is `"ready"` when it can be asked. An interactive must have
  something worth looking at while it is `"loading"` and when it has `"failed"`: a real example taken from the machine, in
  the code.
- `machine.ask(script, { input, seconds })` runs a `bash` script as root, away from the learner's terminal, and gives
  `{ text, bytes, code }`. It takes 20 to 80 ms. Run what the learner wrote as the learner: `runuser -u learner -- …`, with
  the text passed on standard input or in a file, never pasted into the script. Use `quote()` rules: a path that came from
  the page is data.
- In a lesson with both computers, `{ on: "desk" }` in the options asks desk, `hosts` in `useMachine()` says which are on, and
  `front` whose terminal is in front. `machine.show("desk")` changes that.
- To follow what the learner does in the terminal, ask again on a timer (once a second is plenty, only while the
  interactive is on the screen and the tab is visible), not on every key.
- `window.dispatchEvent(new Event("setpoint:terminal"))` brings the terminal up on a phone and puts the cursor in it. A `CustomEvent` with `{ detail: "desk" }` chooses the computer.

`docs/authoring/design-system.md` still holds: light first, both themes, 390 and 1280 px, keyboard, less motion.

## 7. Changing the machine

`lab/` holds everything: `image/` (the Dockerfile and the files laid over it), `station/` (the weather programs), `agent/`
(what answers the page), `build-data.mjs` (the stored readings), `admin/` (the later machine), `desk/` (the workstation of chapters 11 onwards), and `harness.mjs` (the machine in
Node). `lab/make.sh` builds the image (it needs Docker), makes the later one from it, starts both, saves their states, and
writes `public/lab/`. That folder is about 1 GB in 8,700 pieces, of which a learner downloads about 30 MB for each machine,
and it is not in git. Set `NEXT_PUBLIC_LAB_URL` to serve it from somewhere else. `lab/make.sh state` skips the images.

The later machine: `admin/image.sh` puts older packages, the package source and the December backups on a copy of the first
disk. `admin/history.mjs` then lives through three weeks on it, from 15 December to 5 January, with the clock running about a
thousand times too fast (25 minutes). `--from=2027-01-03T04:05 --until=2027-01-03T04:15 --shell='…'` tries a piece of it, runs
commands as root and writes nothing. `admin/tidy.sh` takes the traces of the build away.

The machine of the afternoon: `net/afternoon.mjs` starts `admin-start`, runs the `leaves.sh` of the lessons at their hours (three
minutes), shuts the machine down and writes `lab/out/net/root.img` and `second.img`. `--shell='…'` is a trial that writes nothing. When a
`leaves.sh` of chapters 8 to 10 changes, run it, `build-snapshot.mjs net-start` and `publish.mjs` again.

The workstation: `desk/image.sh` takes the station and pat off a copy of the first disk, gives it a name, an address and keys of
its own, and installs `nmap`, `w3m`, `mtr`, `sshpass` and `ansible-core`. It adds 60 MB to what is published. `/dev/two-machines` is a
page with both computers for trying changes to `src/lib/machine/`.

gull installed anew: `blank/image.sh` takes the station, pat and the readings off a copy of the first disk, makes new host keys and
copies the package source from the later machine (75 s). `blank/old-gull.mjs` then makes the backups that lesson 16.4 restores from:
it lets `net-start` and desk live through the last nights, and `blank/repository.sh` puts the repository on the image.
`lab/session.mjs --blank` uses the machine, with `--desk` for both. **A new build has new snapshot IDs and a new host key.** The text of
16.4 names the snapshots `20ed714d`, `0c451416`, `b3975e94` and `5b0da64b` and the fingerprint `SHA256:9fEml57E…`, so after a build,
replace them there.

The last level: `internals/image.sh` puts on the empty gull what chapters 19 to 22 need (GRUB's configuration, an initramfs without the
disk's driver in `/var/lib/course/initrd.nodisk`, `pamtester`, `crun`, `hdd`, `seek`, and `libc6-dbg` in the package source).
`internals/week.mjs` then starts it with desk, does the project of 16.4 with the lesson's own `reference.sh`, runs `update-grub`, and lives
through six days until 12 January, 08:50, with a backup each night (half an hour in all). It changes `internals/root.img` itself: keep a copy
(`cp -c`) before a trial, or use `--shell='…'`, which writes nothing.

An image is 2 GB. `share.mjs IMAGE BASE` makes it a clone of the one it was made from, with only what differs written anew: that
saved 6 GB. `make.sh` does it. After building an image by hand, do it yourself.

A new image changes inode numbers, sizes and process IDs. After one, run `lab/test.mjs` with no arguments, and check the
transcripts that show them.
