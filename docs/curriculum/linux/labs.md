# Foundations of Linux: the lab machines

> **Built (27 December 2026).** The machine for chapters 1 to 4 exists, and [linux-lab.md](../../authoring/linux-lab.md) describes it as it is. Where this plan differs, that guide is right. The main differences: one saved state (`core-start`) serves all four chapters, and there is no chain of snapshots; the machine stays on from item to item, and only the home directory and the clock outlive a reload; each item's `setup.sh`, `checks.sh`, `reference.sh` and mistakes live beside the lesson; the kernel is 6.1.0-59-686. Sections 1 to 5 stay as the design for the chapters still to come: two machines, the second disk, the lab network. Section 6 stays as the list of what each item needs.

> **Settled since this was written (26 December 2026).** `net2` and `serial` are confirmed: two machines run in one page in Chromium, Firefox and WebKit, and the page can feed `/dev/ttyS1` and read `/dev/ttyS2`. Their fallbacks below are kept for slow computers. Details in [lab-environment.md](lab-environment.md).

What the labs need from the machine in the page, how checks work, and what must be built and measured before the labs that depend on it. It builds on [lab-environment.md](lab-environment.md), which records what was measured on 26 December 2026; the scripts in [lab-spike/](lab-spike/) are test code, not the course's runtime.

Sections 1 to 4 are the design: the course image, the check runner, the station's data and programs, and the snapshots with their clock. Section 5 lists what is not yet measured, with the first test and the fallback for each. Section 6 gives every item's requirements. Section 6 is a first cut: each chapter file refines its rows, and a change to a chapter file updates this file in the same change.

**Status of each part.**

| Part | Status |
|---|---|
| Debian 13 with systemd in v86, restore in 0.3 to 0.5 s, and the tools listed in lab-environment.md | Measured |
| The course image (section 1), the station programs (section 3), the snapshot chain (section 4) | To build. Nothing in them is new technology; each has a build test |
| Extra serial ports, the lab network, the second disk read on demand, the clock after a reboot, moving the home directory | To build and measure first (section 5.1). Every lab depends on the agent's serial port |
| The plan's "Needs" codes (`serial`, `net2`, `gcc`, `lvm-snapshot`, `swap`, `tls-proxy`, `ansible-speed`, `kexec`, `perf-record`) | To measure, each with a fallback (section 5.2) |

---

## 1. The course image

### 1.1 What changes from the spike

| | Spike (lab-environment.md) | Course image | Why |
|---|---|---|---|
| System | Debian 13.8 i386 userland, kernel 6.1.0-59-686 from Debian 12, booted directly by the emulator | The same | Measured. Debian 13 has no 32-bit kernel [F-C07]; Debian 12's kernel gets security updates under LTS to 30 June 2028 [F-C06] |
| Build sources | trixie only, plus bookworm pinned for the kernel | trixie, trixie-updates and trixie-security, plus bookworm for the kernel | `libc6-dev` did not install, most likely because the update repository was missing. The build fails if `gcc` cannot link a test program |
| Package source inside the machine | `deb [trusted=yes] file:/srv/mirror ./` | `/srv/mirror` with `Release` and `InRelease` signed by a course key, in `/etc/apt/sources.list.d/course.sources` with `Signed-By: /usr/share/keyrings/course-archive.pgp` | 9.1 teaches signatures on it. A proper `Release` file also removes the three `apt-get update` errors the spike printed |
| `learner` | No password, `NOPASSWD` sudo | Password `gull-lab`, shown in the terminal's Machine panel. sudo asks for it and remembers it for 15 minutes, Debian's default | 5.3 teaches sudo as it behaves on a real server |
| `root` | Empty password | Locked (`passwd -l root`) | An empty root password is the first thing chapter 14 would find |
| Initramfs | Deleted from `/boot` to save space | Kept as `/boot/initrd.img-6.1.0-59-686`, the same file the page boots | 19.1 and 19.3 open it |
| File capabilities | Lost when the image was exported | The build lists them before the export (`getcap -r /`) and sets them again afterwards | `ping` failed until `setcap` ran |
| Serial ports | `ttyS0` only | `ttyS0` the learner's terminal, `ttyS1` the sensor, `ttyS2` the check agent, `ttyS3` the `desk` terminal in the `net2` fallback | v86 has COM2 to COM4 behind its `uart1` to `uart3` options and sends their bytes as `serial1-output-byte` and so on (read in v86's source; not yet run) |
| Second disk | 512 MB held in memory | 1 GB, empty, read on demand, from chapter 10 (section 1.4) | XFS needs 300 MB; memory should grow only with the blocks written |
| Network | Two machines on v86's in-browser relay | The lab network (section 1.5) | Lessons need a router, a name server and a clock source |
| Two machines | Both restored from one saved state | `desk` is booted and saved on its own, with its own host name, machine ID, SSH host keys and hardware address | The spike's two copies had the same keys and the same address |
| Clock | The time the state was saved | The lab clock (section 4.3) | The data and the journal are dated |
| Course files | None | `/usr/local/lib/course/` (the agent and the check scripts, section 2) and the station (section 3) | |

### 1.2 Software

**Installed in every snapshot.** The spike's base list without `nginx-light`, with `vim` in place of `vim-tiny`, plus: `strace`, `manpages-dev` (sections 2 and 3 of the manual), `tmux`, `tcpdump`, `bind9-dnsutils`, `traceroute`, `socat`, `jq`, `lvm2`, `mdadm`, `gdisk`, `xfsprogs`, `btrfs-progs`, `sysstat`, `iotop-c`, `stress-ng`, `linux-perf`, `busybox-static`, `gcc`, `make`, `libc6-dev`, `python3-minimal`, `apparmor`, `apparmor-utils`, `auditd` (disabled until 20.5), `libcap2-bin`, `openssl`, `unattended-upgrades` (not configured; 9.3 configures it) and `dnsmasq-base` (only the `net2` fallback uses it). The spike installed all of these except `libc6-dev`.

**Not installed:** `bpftrace` (no 32-bit package), `gdb`, `quota` and `cryptsetup` (no item uses them).

**Waiting in the local source**, for the learner to install: `nginx` (9.2), `restic` (15.3), `ansible-core` (on `desk`, 16.2), and the spike's practice packages `cowsay`, `figlet`, `sl` and `ncdu`.

**Pending updates for 9.3.** The image is built with a few packages one Debian point release behind, fetched from snapshot.debian.org, and the local source holds their current versions, so `apt list --upgradable` shows real updates. One of them is `openssh-server`, so the learner meets a security update that needs a service restart.

**Building from source (9.5).** The GNU `hello` source, version 2.12, sits in the local source as a source package. Time `./configure && make` in the emulator before writing 9.5: if it takes more than 90 seconds, 9.5 builds the station's own source (section 3.1) with `make` instead.

**Other families (9.5).** `dnf`, `apk` and `pacman` cannot run here. 9.5 shows their output as transcripts captured on real Fedora 45, Alpine 3.25 and Arch machines, labelled with the system and the date [F-C08].

### 1.3 Accounts

| Account | UID | Groups | Password | At core-start |
|---|---|---|---|---|
| `learner` | 1000 | `learner`, `sudo` | `gull-lab` | Logged in on `ttyS0` |
| `pat` | 1001 | `pat`, `dialout` | `sunshine1`, which is on the common password lists the attacker in chapter 14 uses | The previous administrator. Home `/home/pat`, mode 700, with a real `.bash_history` of how the server was set up. Last login 27 November 2026. Its crontab starts both station programs (section 3.1) |
| `station` | created in 8.3 | `station` | none (`/usr/sbin/nologin`) | Does not exist yet |
| `amara`, `tomas` | created in 5.4 | `devs` | set by the learner | Do not exist yet |

`learner` is not in `adm`, so `journalctl` without sudo shows only the learner's own messages and prints systemd's hint about the `adm` and `systemd-journal` groups. 8.4 uses that hint.

### 1.4 Devices and disks

v86 offers two hard disks, `hda` and `hdb`, and four serial ports (read in its source on 26 December 2026).

| Device | What it is | Present |
|---|---|---|
| `/dev/sda` | 2 GB, ext4 with no partition table, about 1.2 GB used, read on demand | Always |
| `/dev/sdb` | The second disk: 1 GB, empty, read on demand; only written blocks take memory in the page | From 10.2. Its layout is below |
| `/dev/ttyS0` | The learner's terminal: a serial getty with automatic login as `learner` | Always |
| `/dev/ttyS1` | The sensor, fed by the page (section 3.6). `root:dialout`, mode 660 | Always |
| `/dev/ttyS2` | The check agent's channel (section 2). `root:root`, mode 600 | Always |
| `/dev/ttyS3` | The `desk` terminal when `desk` runs as a container on `gull` (section 5.2, `net2`) | Fallback only |
| `eth0` | virtio network card on the lab network | Always |

**The second disk's layout**, built up through chapter 10. The emulator cannot attach a third disk, so the RAID members are partitions of the same disk; 10.7 says so.

| Partition | Size | Use |
|---|---|---|
| `sdb1` | 128 MB | ext4, mounted at `/srv/archive` from 10.3; holds the monthly archives and, from chapter 15, local backups |
| `sdb2` | 384 MB | XFS, then Btrfs (10.5); then an LVM physical volume (10.6). Debian 13's `mkfs.xfs` refuses less than 300 MB ("The data section must be at least 300MB in size", mkfs.xfs(8)), which is why this disk is not the 128 MB lab-environment.md suggests |
| `sdb3`, `sdb4` | 64 MB each | The RAID 1 members (10.7) |
| free | about 360 MB | Kept free; 18.2's swap file goes on the root disk |

**Memory.** Measure the page's memory after 10.7's resync, the most writing any lab does to this disk (about 64 MB of copied blocks). If the page passes 800 MB in Chromium, shrink the RAID members to 32 MB.

### 1.5 The lab network

| Address | Name | What it is |
|---|---|---|
| 10.20.0.2/24 | `gull.station.internal` | The server, `eth0`, gateway and name server 10.20.0.1, search domain `station.internal` |
| 10.20.0.3/24 | `desk.station.internal` | The administrator's workstation, from chapter 11 |
| 10.20.0.1 | `gw.station.internal`, `ntp.station.internal` | The router, name server and time server |
| 10.20.0.66 | no name | An unknown host. It sends SSH login attempts in the journal's history and probes in chapter 14 |
| 192.0.2.10 | `outside.test` | A host beyond the router (a documentation address), answering ping and HTTP on port 80 with a one-line page |

The names end in `.internal`, which ICANN reserved in 2024 for private networks, so they can never clash with a name on the Internet [F-A35].

**Who plays 10.20.0.1.** The page does, with a small module on v86's network bus (`net0-send` and `net0-receive`), which forwards frames between the machines in the page and answers for the router: ARP; ping; ICMP "time exceeded" so that `traceroute` shows one hop to `outside.test`; DNS on UDP port 53, authoritative for `station.internal` and the reverse zone `0.20.10.in-addr.arpa`, NXDOMAIN for everything else; NTP on UDP port 123, serving the lab clock (section 4.3), never the real time. It can also send packets from 10.20.0.66 when a check asks (section 2.3, `probe`). The same module runs in single-machine items, so `ip route`, `ping 10.20.0.1` and name lookups behave the same in every chapter.

**On `gull`.** ifupdown, as a Debian server installed from the installer has it: `/etc/network/interfaces` with a static `eth0`, and a static `/etc/resolv.conf` (`nameserver 10.20.0.1`, `search station.internal`). Lessons name netplan and NetworkManager where Ubuntu or a desktop differs.

**There is no internet.** Every lab works without it. A learner who tries `apt update` against Debian's servers gets a name error, which 9.1 explains.

### 1.6 Download and storage

Measured: a restore plus seven commands moved 39.5 MB (the 20.4 MB state and about 19 MB of disk blocks). The image's disk is served as fixed-size blocks, cached by the browser; each snapshot adds its state and the blocks it changed. Measure, for release 1: bytes moved for the first item, and for each later item with the cache warm. The target is under 25 MB for a later item.

---

## 2. The check runner

### 2.1 Parts

- **In the page:** `<TaskCheck>`, `<MachineAnswer>` and the interactives send requests to the machine and show the answers (media.md section 5.1).
- **In the machine:** `course-agent.service`, running as root, reads one JSON request per line on `/dev/ttyS2` and writes one JSON answer per line. It runs only functions from the item scripts and the named queries (section 2.7). It never runs a command string sent by the page.
- **Item scripts:** `/usr/local/lib/course/items/<chapter-slug>/<lesson-slug>/checks.sh`, one per item with a check or a machine answer, and the shared helpers in `/usr/local/lib/course/lib.sh`.
- **Build-only files**, kept in the repository and never put in the image: each item's `setup.sh` (what the item adds to the previous item's end state), `reference.sh` (the reference solution) and `mistakes/*.sh` (one script per common mistake in the chapter file).

### 2.2 How a check runs

1. `<TaskCheck lab="strace">` in item `syscalls/strace` sends `{"id": 7, "op": "check", "item": "syscalls/strace", "name": "strace"}`.
2. The agent runs the function `check_strace` from that item's `checks.sh` in a new bash, as root, with a clean environment (`PATH=/usr/sbin:/usr/bin:/sbin:/bin`, `LC_ALL=C`, working directory `/`), under a time limit of 15 seconds (30 in projects).
3. The function reports stages through the helpers. The agent answers `{"id": 7, "stages": [{"stage": "B1", "title": "Running", "ok": true}, {"stage": "B2", "title": "Answering", "ok": false, "message": "Nothing answers on 127.0.0.1:8080."}]}`. A check stops at its first failing stage; later stages are shown as not run.
4. Unknown items, names or operations are refused with an error the page shows as "This check is not available on this machine", which also catches a learner on the wrong snapshot.

### 2.3 Writing checks.sh

Part of 17.2's checks (the full table is in chapters/17-syscalls.md):

```bash
# items/syscalls/strace/checks.sh
FILE=/etc/station/api.d/40-alerts.conf
FILE_SHA256=[recorded by the build from 17.2-start]

check_strace() {
  stage B1 "Running"
  state=$(unit_state station-api)
  [ "$state" = active ] || fail "station-api is not running: \`systemctl is-active\` says \`$state\`."
  pid=$(main_pid station-api); sleep 5
  [ "$(unit_state station-api)" = active ] && [ "$(main_pid station-api)" = "$pid" ] ||
    fail "station-api restarted while being checked: it is failing and being restarted."

  stage B4 "\`station\` can read"
  as station test -r "$FILE" || fail "\`station\` still cannot read \`40-alerts.conf\`."
}
```

A check's name becomes the function's name with `check_` in front and hyphens turned into underscores: `strace-diagnose` runs `check_strace_diagnose`.

**Helpers in lib.sh.** `stage ID TITLE`; `fail MESSAGE` (ends the check); `as USER COMMAND...` (`runuser -u`); `unit_state UNIT`; `main_pid UNIT`; `http_code URL`; `mode PATH`; `owner PATH`; `sha256 PATH`; `wait_for SECONDS COMMAND...`; `journal_since TIME [UNIT]`; `on_desk COMMAND...` (runs a named step on `desk` through the page); `probe FROM PROTOCOL HOST PORT` (asks the lab network to send a packet and report `answered`, `refused` or `silent`).

**Rules.**

- A check reads and changes nothing. Two exceptions, both announced in the lab's text before the check runs: a **restart test** (`systemctl kill -s KILL` on a unit the learner made, to see that it comes back) and the fault injections of projects (section 2.5).
- Messages come from the chapter file's checks table, word for word. The build compares them.
- No process IDs, no timing to the second, no reliance on an order a tool does not guarantee. Values that move (line counts, free space) are compared with a tolerance.
- A check may use the learner's files only through the machine's state: it runs a learner's script with test input, reads a file they made, or asks a service they configured. It never reads `.bash_history` or the terminal.

### 2.4 Answers from the machine

`<MachineAnswer compute="lines_today">` names a function in the item's `checks.sh`, here `answer_lines_today`, which prints the right answer computed on the learner's machine at that moment. The function's code is shown to the learner after they answer, so they can see how it was worked out. Tolerances are set in the MDX.

```bash
answer_lines_today() {   # reading lines written since 00:00 UTC today, without the header
  f=/var/lib/station/readings/$(date -u +%F).csv
  echo $(( $(wc -l < "$f") - 1 ))
}
```

### 2.5 Projects that inject faults

A project's `checks.sh` may hold `inject_NAME` and `undo_NAME` functions. The lab text says what will be done before it is done. The agent records each injection in `/var/lib/course/injected` and undoes it after the check or on reset. Planned injections: 7.7 runs the learner's script against a tree of hostile file names, twice at once, and with a full test file system; 14.6 sends probes and password guesses from 10.20.0.66; 16.4 starts from a blank machine; 23.2 and 23.3 break services in timed steps. Each is listed in section 6.

### 2.6 What the build tests for every lab

1. **Start.** On the item's starting snapshot, every check fails, at the stage the chapter file names.
2. **Reference.** After `reference.sh`, every stage passes. The result is saved as the item's end snapshot.
3. **Mistakes.** Each script in `mistakes/` reproduces one common mistake from the chapter file, and its check fails at the stage the chapter file names, with that stage's message.
4. **Read-only.** Running every check twice gives the same answer, and a listing of paths, owners, modes, sizes and modification times under `/etc`, `/home`, `/root`, `/srv`, `/var/lib` and `/usr/local` is the same before and after, apart from announced restart tests and injections.
5. **Captures.** Every `[capture]` in the item's transcripts is filled from the snapshot by running the transcript's commands, and the lesson fails the build if its text no longer matches.

### 2.7 The machine bridge: named queries

Interactives read the machine through these queries and nothing else. Each is read-only, takes validated arguments, and returns JSON. A query runs as `learner` unless marked root, so it shows no more than the learner could see.

| Query | Used by | Runs | Returns |
|---|---|---|---|
| `stty` | `<KeyPath>` | root | `stty -a` of `/dev/ttyS0` |
| `inode PATH...` | `<InodeView>` | learner | `stat` for each path: inode, links, size, blocks, type, target of a symbolic link |
| `open-deleted` | `<InodeView>` | learner | The learner's processes holding deleted files open |
| `pipeline COMMAND` | `<PipelineView>` | learner | Runs the learner's pipeline, as their own shell would, with a counting relay on each pipe, a 10-second limit and output capped at 64 KiB. The one query that runs something the learner wrote; it has no rights their terminal lacks |
| `grep MODE PATTERN FILE` | `<RegexLab>` | learner | Line numbers and match offsets from `grep -E` or `grep -G` on the first 2,000 lines |
| `fds PID` | `<FdTable>` | root | `/proc/PID/fd` and `fdinfo`: descriptor, target, offset, flags |
| `access PATH USER` | `<PermissionBits>` | root | Mode, owner, group, ACL, and `test -r`, `-w`, `-x` as that user |
| `ps-tree` | `<ProcessTree>` | root | `ps -eo pid,ppid,user,stat,lstart,args`, with cgroup and namespace ids |
| `unit UNIT` | `<UnitGraph>` | learner | `systemctl show` and `list-dependencies` |
| `disks` | `<DiskMap>` | root | `lsblk --json -O`, `pvs`, `vgs`, `lvs` as JSON, `/proc/mdstat` |
| `routes`, `route-get DEST` | `<RouteTable>` | learner | `ip -json route`, `ip -json addr`, `ip -json route get DEST` |
| `web URL` | `<DeskBrowser>` | learner | `curl -L -D … -o … -w …`, both files in base64 |
| the path of a capture file | `<WireView file>` | root | The first 96 kB of the file, read in the page |
| `ruleset` | `<NetfilterPath>` | root | `nft -j list ruleset`, with counters |
| `chain` | `<TlsChain>` | root | `openssl s_client -showcerts` to gull:443, then `openssl x509` and `openssl verify` on `desk`; no private keys are read |
| `trace FILE` | `<TraceView>` | learner | An strace output file, parsed line by line |
| `maps PID` | `<MemoryMap>` | root | `/proc/PID/maps` and `smaps_rollup` |
| `boot` | `<BootTimeline>` | learner | `systemd-analyze`, `systemd-analyze critical-chain` |
| `cgroups` | `<CgroupTree>` | learner | The cgroup tree with `memory.max`, `memory.current`, `cpu.max`, `pids.max`, `pids.current` |
| `namespaces` | `<NamespaceView>` | root | `lsns -J` and each process's namespace links |
| `use` | `<UseChecklist>` | learner | `vmstat 1 2`, `iostat -dx 1 2`, `/proc/pressure/*`, `ip -s -j link` |

### 2.8 What the learner can see

The agent is not hidden. `course-agent.service` shows in `systemctl` and `ps`, its scripts are readable in `/usr/local/lib/course/`, and lesson 1.1 says so in one sentence: the course checks your work by asking this machine questions, and you can read every question. A learner with sudo could change a check; that only fools themselves, and the checks are not an exam. Transcripts that list processes or units show the agent; 6.1 and 8.1 name it once.

---

## 3. The station: data and programs

### 3.1 Files at core-start

| Path | Owner, mode | What it is |
|---|---|---|
| `/usr/local/bin/station-collect`, `/usr/local/bin/station-api` | `root:root` 755 | The two programs, built from `/usr/local/src/station/` |
| `/usr/local/src/station/` | `root:root` | Source: `collect.c`, `api.c`, `conf.c`, `conf.h`, `Makefile` (builds with `-O2 -D_FILE_OFFSET_BITS=64`, like Debian's packages), the two manual pages, `README` |
| `/usr/local/share/man/man8/station-collect.8`, `station-api.8` | `root:root` 644 | Manual pages. `station-api.8` names `/etc/station/station.conf` and nothing else |
| `/etc/station/station.conf` | `root:root` 644 | Settings (section 3.2) |
| `/etc/station/api.d/10-cache.conf` | `root:root` 644 | `cache_s = 5` |
| `/var/lib/station/readings/` | `pat:pat` 755, files 644 | The readings (section 3.3) |
| `/var/www/station/` | `root:root` 755 | The status page: `index.html`, `status.js`, `style.css`. It asks `/api/latest` every 10 seconds and shows "no data" until that answers (13.2) |
| `/usr/local/share/station/nginx-site.conf` | `root:root` 644 | The nginx site file that ships with the station, enabled in 9.2. It says `listen 127.0.0.1:80;`, the fault found in 11.3 |
| `/usr/local/sbin/station-backup` | `root:root` 755 | The backup script `pat` wrote (section 3.7) |
| `/etc/cron.d/station-backup` | `root:root` 644 | `0 3 * * * root /usr/local/sbin/station-backup` |
| `/var/backups/station/` | `root:root` 700 | Every nightly backup since 1 December 2026, none deleted |
| `pat`'s crontab | `pat` | `@reboot /usr/local/bin/station-collect`, `@reboot /usr/local/bin/station-api`, `5 0 * * * /usr/local/bin/station-collect --archive` |

### 3.2 station.conf

```
# /etc/station/station.conf
# Settings for station-collect and station-api. See station-collect(8).
station_name = gull
sensor_device = /dev/ttyS1
sensor_baud = 9600
interval_s = 10
data_dir = /var/lib/station/readings
keep_days = 30
gale_kn = 34
units = imperial
api_listen = 127.0.0.1:8080
```

`units = imperial` is the wrong-units fault: the readings are in knots and degrees Celsius, and station-api reports miles per hour and degrees Fahrenheit until the line says `metric`. The learner finds it in 3.5, cannot save the file as themselves, changes it with `sudoedit` in 5.3, and makes the running station-api read it again with `SIGHUP` in 6.2.

### 3.3 The readings

**Format.** One CSV file per day (UTC), with a header line, one reading every 10 seconds, 8,640 lines in a full day:

```
time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag
2026-12-25T03:12:10Z,18.2,24.9,225,9.8,1008.4,1.6,ok
```

`flag` is `ok`, `gale` (a gust of `gale_kn`, 34 knots, or more) or `retry` (the sensor answered on the second try). A gale on a retried reading is flagged `gale`.

**Files at core-start.** Daily files `2026-11-30.csv` to `2026-12-29.csv` (30 files; today's file ends at 08:59:50), and monthly archives `2025-12.csv.gz` to `2026-11.csv.gz` (12 files; November 2026 stops at the 29th, because the 30th is still a daily file). About 0.45 MB a day. At `admin-start` and `internals-start` the daily files are the 30 days up to that level's date (section 4.3), and older days have moved into the monthly archives.

**What is in the data**, generated by the build from one fixed seed so that every snapshot and every capture agrees:

| When | What | Used in |
|---|---|---|
| 8 December, afternoon and evening | A gale: a run of `gale` lines | 4.1, 4.4, 4.7 |
| 19 to 20 December, overnight | A second, shorter gale | 4.7 |
| 12 December, 13:00:00 to 15:59:50 | A three-hour gap: the sensor did not answer, and the collector logged `sensor timeout` each time | 4.7, 8.4 |
| Each night from 26 December | A gap of about 20 minutes from 03:00, while the backup job fills the disk | 4.7, 8.4, 10.1 |
| Throughout | About one reading in 300 flagged `retry` | 4.1, 4.5 |

The build writes the exact times of every gale, gap and retry to `history.json` beside the snapshots. Lessons quote numbers from it or from captures, never from this table.

### 3.4 station-collect

- Reads `station.conf`, opens `sensor_device` (9600 baud, 8 bits, no parity, raw mode) and prints `station-collect: started, device /dev/ttyS1, every 10 s`.
- Every `interval_s` seconds, on the multiple of 10 seconds, writes `R\n` to the sensor and waits up to 2 seconds for one line. With no answer it asks once more; if the second try answers, the reading is flagged `retry`; if not, it prints `station-collect: sensor timeout` and writes nothing.
- Appends the line to today's file (UTC date) with `O_APPEND`, creating the file with its header at midnight.
- If the write fails it prints, for example, `station-collect: cannot write /var/lib/station/readings/2026-12-29.csv: No space left on device` and carries on, so readings stop while the disk is full and start again when there is space.
- If it cannot open the sensor it prints `station-collect: open /dev/ttyS1: Permission denied` (or the error it got) and exits with status 1. This is the message guidelines.md section 7 uses in its hint example.
- **Its one bug:** a line from the sensor that does not have six numbers makes it print `station-collect: bad line from sensor: "LINE"` and exit with status 2. Nothing restarts it while `pat`'s crontab starts it; 8.3's unit with `Restart=always` does. The bug is never fixed: supervising a program you cannot change is the lesson.
- `station-collect --archive` appends every daily file older than `keep_days` to its month's `.csv.gz` and deletes it.
- Messages go to standard error, which systemd puts in the journal from 8.3 on. Before that, cron sends them nowhere, which 6.1 points out.

### 3.5 station-api

- Reads `station.conf`, then every `*.conf` in `/etc/station/api.d/` in name order (`scandir` with `alphasort`). If any file cannot be opened or parsed it prints exactly `station-api: cannot load configuration` and exits with status 1, never saying which file. `--check` loads the configuration, prints `station-api: configuration OK` and exits 0.
- One single-threaded process: `accept4` on `api_listen`, `read` the request, answer, `write`, `close`. One request per connection.
- `GET /latest`: the last reading from the last 1 KiB of today's file, as JSON, for example `{"time":"2026-12-29T08:59:50Z","wind_kn":18.2,"gust_kn":24.9,"dir_deg":225,"temp_c":9.8,"pressure_hpa":1008.4,"wave_m":1.6,"flag":"ok"}`. With `units = imperial` the wind fields are `wind_mph` and `gust_mph` and the temperature is `temp_f`.
- `GET /day/YYYY-MM-DD`: that day's count of lines, maximum wind and gust, number of `gale` and `retry` lines, and its gaps longer than 60 seconds. `GET /health`: `ok`. Anything else: 404.
- On `SIGHUP` it loads the configuration again and prints `station-api: configuration reloaded`; if that fails it prints `station-api: cannot load configuration, keeping the old one` and carries on.
- `40-alerts.conf` (17.2 adds it) holds `alert_url` and `alert_token`. The lab has no alert service, so when a gale line arrives station-api prints `station-api: gale alert not sent (no alert service in the lab)`.

### 3.6 The sensor feed

The page answers on the emulator's second serial port. Each `R\n` gets, within 0.2 seconds, one line `$WX,18.2,24.9,225,9.8,1008.4,1.6\r\n` (wind, gust, direction, temperature, pressure, wave height), taken from the same seeded series as the stored data at the lab clock's current time. About one request in 300 gets no answer the first time, at times fixed by the seed. When a project injects it, the feed sends one malformed line, which makes station-collect exit (section 3.4). The build's Node harness uses the same code, so history and live readings join without a seam.

### 3.7 The backup job

`/usr/local/sbin/station-backup`, run by cron at 03:00 as root, writes an uncompressed tar of `/var/lib/station` and `/etc/station` to `/var/tmp/station-backup.tar`, compresses it into `/var/backups/station/station-YYYY-MM-DD.tar.gz` and deletes the temporary file. It never deletes old backups. The build sizes the history so that the backups of 1 to 25 December fill the disk to within a few megabytes. Since the night of 26 December the temporary file fills the disk at about 03:00; tar fails, the script deletes the temporary file about 20 minutes later, and the collector's writes fail in between. The journal holds all of it. 8.4 finds it, 10.1 fixes it.

---

## 4. Snapshots and the lab clock

### 4.1 Names

- `core-start`: the fresh course image with its history (section 4.4). Chapters 1 to 4 start from it or from snapshots built on it.
- `N.M-start` and `N.M-end` for each item with a machine: the state the item opens with, and its reference end state.
- `admin-start` is `8.1-start`, the reference end of 7.8. `internals-start` is `17.1-start`, the reference end of 16.4: the server as the learner's playbook rebuilt it.
- Lessons and articles use the state of their chapter at that point; 2.4's "Try it" uses `core-start`.

### 4.2 How the chain is built

The build boots the image once, makes the history up to the first level's date (section 4.4), saves `core-start`, and then for every item in course order: continues from the previous item's end state, runs the item's `setup.sh` if it has one, moves the clock on to the next quarter hour, saves `N.M-start`, runs the start test, runs `reference.sh`, runs the reference test and saves `N.M-end`. Between levels it lets a week of history happen (section 4.4). The clock only ever moves forward through the chain, so the journal and file times stay in order. Items in chapters 11 to 16 save a state for each machine: `N.M-start.gull`, `N.M-start.desk`. A change to any item rebuilds the chain from that item on.

`setup.sh` adds only what its item needs and the reference of earlier items did not leave: 17.2's adds `40-alerts.conf` and breaks the service; 6.1's makes the collector crash.

### 4.3 The lab clock

Each level happens on its own day, a week after the one before:

| Level | First snapshot | Daily readings files in it |
|---|---|---|
| Core | 09:00 UTC, Tuesday 29 December 2026 (`core-start`) | 30 November 2026 to 29 December 2026 |
| Administration | 09:00 UTC, Tuesday 5 January 2027 (`admin-start`) | 7 December 2026 to 5 January 2027 |
| Internals | 09:00 UTC, Tuesday 12 January 2027 (`internals-start`) | 14 December 2026 to 12 January 2027 |

Later items in a level start later the same day, in course order, at the quarter hour after the previous item's reference work finished; the exact start of each snapshot is recorded in `history.json`. Time runs on while the learner works, and a reset goes back to the item's start time. So in any snapshot, the learner's earlier items in the level happened earlier that day, and the previous level a week or more before. Lessons write "today" for the level's date and "last night" for the night before, and never quote a time later than the snapshot's start.

- The build sets both the system clock and the emulated hardware clock (`hwclock --systohc`) before saving, so a reboot inside the lab keeps the lab date (to measure, section 5.1).
- The lab network's time server serves the lab clock, so 8.7's NTP setup never pulls the real date in.
- File times set on purpose (17.2's `40-alerts.conf`, modified at 02:10) are set with `touch -d`; everything else gets its time from the clock as the build runs.

### 4.4 History in the snapshots

Made by the build with the clock set to each moment in turn, so that `journalctl`, `last`, file times and the readings agree. The times here are targets; the exact ones are in `history.json`.

| When | What happened | Where it is used |
|---|---|---|
| 1 December 2025 onwards | The readings (section 3.3) | Chapters 3, 4 and later |
| 27 November 2026 | `pat`'s last login | 5.4, 14.2 |
| 1 to 25 December 2026, 03:00 | Nightly backups that succeeded, none deleted | 10.1 |
| 12 December 2026, 13:00 to 16:00 | The sensor gap, with `sensor timeout` messages | 4.7, 8.4 |
| 15 December 2026, 10:12 | A reboot after updates: `journalctl --list-boots` shows more than one boot | 8.4, 19.1 |
| Every night from 26 December 2026 until 10.1's fix on 5 January 2027 | At 03:00 the disk fills, tar fails, the collector cannot write, and the job cleans up about 20 minutes later | 8.4, 10.1 |
| From 27 December 2026 | SSH password guesses from 10.20.0.66 against `root`, `admin`, `pat` and other names, a few times a day. Whether any succeeds is chapter 14's decision, made in its chapter file before this row is built. From 14.3 the firewall drops them | 14.2, 14.3 |
| 29 December 2026, shortly before 6.1 starts | `6.1-start` only: the collector exits on a malformed sensor line | 6.1 |
| 30 December 2026 to 4 January 2027 | The week between Core and Administration: readings, nightly failures and guesses go on; the archive job moves old days into `2026-12.csv.gz` | Chapter 8 |
| 5 January 2027 | Administration's work, ending with 16.4's rebuild | |
| 6 to 11 January 2027 | The week after the rebuild: readings; nightly restic backups succeed (15.5) | Chapters 17, 23 |
| 12 January 2027 | `17.2-start` only: `40-alerts.conf` (modified at 02:10); station-api restarted shortly before the item starts, failing five times until systemd stops trying | 17.2 |

The SSH guesses are real connections made during the build by a third machine at 10.20.0.66, so the journal entries come from `sshd` itself.

### 4.5 Persistence, reset and the reference

- **Within an item** the machine is the learner's: the page saves its state in the browser when they leave and restores it when they come back, so work survives a reload.
- **Between items** the next item opens from its own start snapshot (course plan, question 7), and **the learner's home directory travels with them**: when they leave an item, the agent packs `/home/learner` (at most 20 MB; larger files stay behind, with a notice), and the next item unpacks it over the snapshot's home. Files an item's `setup.sh` puts in the home directory are put back afterwards. In chapters 11 to 16 the same happens on `desk`. Checks never depend on files from earlier items in the home directory, except where the chapter file says so (for example, 12.3 uses the key made in 12.2, and its start snapshot also contains a reference key in case the learner's is missing).
- **Reset the machine** restores the item's start snapshot and the home directory the learner arrived with. **Reset my home directory** restores the snapshot's own home directory, for a learner whose startup files are broken.
- **Show me the reference** restores the item's end snapshot, with the learner's home directory unpacked over it.

---

## 5. Still to measure, and the fallbacks

### 5.1 Infrastructure every lab depends on

Build and measure these first, in Chromium, Firefox and WebKit, on a mid-range laptop, before any lab content.

| What | First test, and what passes | If it fails |
|---|---|---|
| Extra serial ports (`uart1` to `uart3`) | Restore a snapshot with all four ports; round-trip 1,000 agent requests on `ttyS2` while the learner's terminal is in use; no byte lost, median under 50 ms | The agent uses the virtio console that v86 also offers (`virtio_console`), or a 9p share polled every 100 ms |
| The lab network module | ARP, ping, DNS and NTP answered for 10.20.0.1; `traceroute outside.test` shows one hop; a probe from 10.20.0.66 reported correctly as answered, refused or silent | Single-machine items use the namespace design of the `net2` fallback for the router as well |
| The second disk read on demand | After `mkfs.xfs` on 384 MB and 10.7's resync, the page's memory grows by less than 150 MB | Keep the disk in memory at 512 MB with smaller partitions, and do 10.5's XFS on a loop device over a sparse file on the root disk |
| The clock after a reboot | `sudo reboot` in a restored snapshot comes back with the lab date, not the real one | The page sets the emulator's real-time clock to the lab time before every boot |
| Moving the home directory | Pack, move and unpack a 5 MB home directory between snapshots in under 2 seconds | Limit the home directory to 2 MB, or carry only the files listed in each item |

### 5.2 The plan's "Needs"

| Code | Items | First test, and what passes | Fallback, and what changes in the lessons |
|---|---|---|---|
| `serial` | 3.4, 19.5 | The page feeds `ttyS1`; station-collect writes a line every 10 s for 10 minutes with no `sensor timeout` the feed did not cause | `station-sensor.service` inside the machine creates a pseudo-terminal, `root:dialout` 660, linked at `/run/station/sensor`, and `station.conf` names it. 3.4 reads that device instead; 19.5 writes its udev rule for the second disk (a stable name from its serial number) instead of the serial port |
| `net2` | 11.2 to 11.5, 12.1 to 12.5, 13.4, 14.3, 14.4, 14.6, 15.3, 16.2 to 16.4 | Two machines restored in one page; SSH between them, 8 MB over SSH, and `curl` both ways, with the page under 1.5 GB in Chromium | `desk` becomes a container on `gull`: its own network, mount, UTS and PID namespaces, a root file system that shares `/usr` read-only with `gull`, its own `/etc`, `/home` and `sshd`, and a terminal tab on `ttyS3`. `gull`'s `eth0` becomes one end of a veth pair into a hidden namespace that holds the bridge, 10.20.0.1 (with `dnsmasq-base` for names) and 10.20.0.66, so `ip addr` on `gull` still shows `eth0` with 10.20.0.2. `ethtool -i eth0` would say `veth`; no lesson runs it. 16.4 then rebuilds `gull` on the same machine: the page boots a blank image with the learner's home directory, and the playbook runs with `-c local` |
| `gcc` | 9.5, 17.4 | `gcc` builds and links a test program in the image build; the build fails otherwise | None needed: this is a build fix |
| `lvm-snapshot` | 10.6 | `lvcreate -s` on a mounted logical volume, a change, and a merge back with `lvconvert --merge` | The snapshot step becomes a transcript captured on a 64-bit Debian 13 virtual machine, labelled as such; 10.5's Btrfs snapshot covers the idea hands-on |
| `swap` | 18.2 | `mkswap` and `swapon` on a 64 MB file; `stress-ng --vm` pushes pages out and `vmstat` shows swapping | A swap partition on the second disk's free space; if swap does not work at all, the swap step becomes a captured transcript and the lab keeps the page cache part |
| `tls-proxy` | 13.4 | nginx serves HTTPS with a certificate from the learner's CA and passes `/api/` on; `curl --cacert` from `desk` gets JSON; TLS 1.3 negotiated | If the handshake is too slow (over 3 s), use an ECDSA P-256 key, which the spike's `openssl` test already used |
| `ansible-speed` | 16.2 to 16.4 | 16.4's reference playbook runs from `desk` against `gull` in under 4 minutes, a second run in under 2 | Pipelining on, facts cached in a JSON file, `gather_subset: min`; if still too slow, 16.2 and 16.3 run each task file on its own, and 16.4 is checked in stages so a long run can be left and resumed |
| `kexec` | 19.2, 19.3 | `systemctl kexec` boots `/boot/vmlinuz-6.1.0-59-686` with a changed command line and the learner's initramfs | The page shows a boot screen with the kernel command line, which the learner can edit, and cold-boots the emulator (25 to 28 s measured). For 19.3 the agent first sends the learner's `/boot/initrd.img-6.1.0-59-686` to the page, which boots with it. 19.2 uses this screen in either case, because its task starts with `sudo` broken |
| `perf-record` (works, 28 December 2026) | 22.4 | `perf record -g` on station-api under load, then `perf report` shows its functions | `perf stat` with software events, which works, plus `strace -c`; the sampling profile becomes a captured transcript and flame graph from a 64-bit machine, labelled as such |

---

## 6. Item by item

One row per item that uses the machine. "Start" is the snapshot the item opens with when it adds something to the previous item's end (otherwise the chain gives it). "Check" says what the check inspects; the exact stages and messages belong in the chapter file. Lessons with only short tries have no check. Articles use the terminal only in "Try it" boxes.

### Core

| Item | Start, and what it adds | Check | Needs |
|---|---|---|---|
| 1.1 | `core-start` | No check. The wind in the newest reading, asked with `<MachineAnswer>` | |
| 1.2 | | No check. `ssh localhost` (with `learner`'s password) gives a second session on `/dev/pts/0` | |
| 1.3 | | No check | |
| 1.4 | | As `learner`, a new interactive bash has a `HISTTIMEFORMAT` with a date and a time in it, read with `bash -ic`, and `.bashrc` still has its other settings | |
| 2.1 to 2.6 | `core-start` for "Try it" | None | |
| 3.1 | | No check; a machine answer: the month of the oldest readings, found through FILES in the manual page | |
| 3.2 | `~/incoming/` with readings exports, three `.tmp` files and pat's hidden handover note | The copies of the nine `.csv` files in `~/archive/` match their originals byte for byte and have their dates, the originals are untouched, and the `.tmp` files are in `~/incoming/bad/`; machine answers: a file size found with a wildcard, large files found with `find`, and the backup script that the note names | |
| 3.3 | `~/links/gust` | `~/readings` is a symbolic link to the directory of the readings; machine answers: the inode number of `gust`, and its link count after `rm` | |
| 3.4 | | No check; machine answers from `/proc` and `/sys`, and the wind speed that the sensor sent while the learner watched `station-collect` with `strace` | `serial` |
| 3.5 | | `~/station.conf.new` differs from `/etc/station/station.conf` only in the `units` line; no swap file is left in `~` | |
| 4.1 | | `~/gales.txt` holds every `gale` line of the daily files in time order, compared with `grep` on the machine; machine answers | |
| 4.2 | | `~/conf-files.txt` holds exactly the paths that `find /etc -name '*.conf'` prints for the learner, and `~/problems.txt` the error messages of the same command | |
| 4.3 | | `~/storm.txt` holds two lines: the time of the first gale reading of 19 December and of the last one of 20 December; machine answers | |
| 4.4 | | `~/strong-gusts.csv` holds exactly the lines of the daily files whose gust is 45.0 or more; machine answers | |
| 4.5 | | `~/windy-days.csv`: the five days with the strongest gusts, the strongest first, compared with `awk` on the machine; machine answers | |
| 4.6 | | `~/summary.csv` (date, average wind and strongest gust of each day, from awk) within 0.05 of the machine's values, in the order of the dates; machine answers | |
| 4.7 | | The learner's `~/report/make-report.sh`, run by three checks on two short daily files of their own, prints days, readings, cut-off lines and the strongest gust, then the gaps over 60 s, then the gales; a machine answer for the hour of the nightly gaps | |
| 5.1 | | No check; finds the readings owned by `pat` | |
| 5.2 | `~/release` with wrong permissions | Every file and directory of the package `~/release` has the permissions that the task names, tested as another user too | |
| 5.3 | | Small check: `units = metric`; the file is still `root:root` 644 | |
| 5.4 | `erik` exists, with two files in `/srv/erik` | `tomas` exists with a home directory, bash, group `devs`, a password set and a change forced at first login; `erik` has an expiry date in the past and still owns both files | |
| 5.5 | `/srv/team` exists, group `devs`, 775; `/usr/local/lib/catalogue` is a setuid copy of `find` that only root can run | Two checks: no setuid program outside the packages; `/srv/charts` is group `devs` with setgid and sticky bits: files that `amara` and `tomas` create there (made by the check, then removed) are group `devs`, and neither can delete the other's | |
| 5.6 | `/var/log/station` (pat, 700) with `old.log`; `/srv/notice` for practice | `tomas` can read and `amara` can change the old log and a new one that the check creates as `pat`; the files still belong to `pat`; nobody else has access | |
| 6.1 | the collector has ended and nobody has restarted it | No task; machine answers from `ps` | |
| 6.2 | pat's `map.py` uses the processor, and `watch.py` ignores `TERM` | Both have ended, `map.lock` and `map.part` are gone, `station-api` was not interrupted and gives the wind in knots | |
| 6.3 | the collector has ended | It runs again as `pat` in a session of its own, exactly once, and a new reading arrives; its messages are in `~/collect.log` | |
| 6.4 | `station-relay` of pat, a parent that never waits for its children, and a frozen filesystem on `/mnt/archive` on which `cp` hangs | No zombies, no process in the state `D`, `/mnt/archive` still mounted and writable, and a complete copy of `station.conf` that belongs to pat | |
| 6.5 | a frozen filesystem on `/mnt/load`, `use-memory`, `/var/tmp/large-file` | No check; machine answers from `free` and `ps` | |
| 7.1 | `~/quoting` | Copies of readings with a name of three words, made by a loop-free script with the right quotation marks | |
| 7.2 | | `EDITOR` is exported in `~/.profile`; the function `today` in `~/.bashrc` works in a new shell | |
| 7.3 | `~/interpreters` | `~/bin/station-today` prints one line for a day, for `yesterday` and for today; status 1 without measurements, 2 with a wrong date | |
| 7.4 | `~/coast`: files from six other stations, four of them with a fault | `~/bin/check-readings` finds an empty file, a missing header and an incomplete line, goes on to the end, counts the files and returns 1 | |
| 7.5 | `~/robust` with four scripts | `count-lines` passes ShellCheck, works with a space in a name, and stops without its directory | |
| 7.6 | `~/redirect`: a package list, and a loop that stops after the first round | `send-all` reaches every station of a list that the check supplies | |
| 7.7 | `~/old-readings`, `~/bin/reset-practice` | Two checks of `~/bin/archive-old`: a normal day (30 days, second run, `-n`, other files, wrong use) and a bad day (full disk, copies that exist, a wrong copy, two runs at once, `TERM`) | |
| 7.8 | `~/dispatch/attempts.csv`, `~/nightly` with a job that fails only under cron | Machine answers across the level; `save-summary` runs as cron runs it, without `sudo`, from every directory | |

### Administration

| Item | Start, and what it adds | Check | Needs |
|---|---|---|---|
| 8.1 | `admin-start`, two small units in `~/units` | Starting `web` also starts `db`, and `web` waits until `db` is ready | |
| 8.3 | | Units for both programs in `/etc/systemd/system`, enabled and active, `User=station`; the `station` system account exists; `pat`'s `@reboot` lines are gone; the readings belong to `station`; announced restart test: the collector is killed with `SIGKILL` and is active again within 10 s; new lines keep arriving | |
| 8.4 | | Machine answers on the 03:00 events from the journal; a drop-in in `/etc/systemd/journald.conf.d/` sets the size limit the task asks for, and journald has applied it | |
| 8.5 | | The collector gets its sandbox during the lesson. The task is the sandbox of the API and a memory limit for both: `systemd-analyze security` gives each unit less than 5, the API still answers only on 127.0.0.1, and the collector still writes | |
| 8.6 | | A timer for the archive job, enabled, next run at 00:05 UTC, `Persistent=true`; its service succeeds when the check starts it (announced; the job is idempotent); the crontab line is gone | |
| 8.7 | | `timedatectl` reports NTP on, synchronised, server 10.20.0.1; the hardware clock in UTC | |
| 9.1 | | No check; reads the signed local source | |
| 9.2 | `cowsay`, installed by root, for a question about the log of `apt` | `nginx` installed from the local source, active and enabled; the station site enabled and the default site disabled; `curl http://127.0.0.1/` returns the status page | |
| 9.3 | packages one point release behind (section 1.2) | No upgradable packages; no running process uses a deleted library or binary (sshd restarted); unattended-upgrades enabled for the course source | |
| 9.4 | | None | |
| 9.5 | | The learner's own `station-api`, built from a copy of the source with one line changed, installed in `~/.local/bin`; the station still uses the one in `/usr/local/bin` | `gcc` |
| 10.1 | disk at 98%: the unpruned backups and a deleted log file held open by a process | Seven good backups, one of them from today; no process holds a large deleted file; announced: the check runs the new backup job twice on a copy of gull, on a normal night and with a full disk, and no good backup is lost; at least 300 MB are free | |
| 10.2 | second disk attached, empty | No check; machine answers from `lsblk` | |
| 10.3 | | `sdb1` is ext4, mounted at `/srv/archive` by UUID in `/etc/fstab` with `nofail`, `findmnt --verify` is clean; the monthly archives are there with their checksums and reachable where station-collect expects them | |
| 10.4 | a 32 MB damaged ext4 image in `/var/tmp`, with one readings file in it | `e2fsck -n` on the image reports it clean; the recovered file matches its checksum | |
| 10.5 | | A Btrfs file system on `sdb2` with the subvolume and read-only snapshot the task names; XFS is explored and replaced | |
| 10.6 | | Volume group `data` on `sdb2`, logical volume `archive` mounted at `/srv/archive` with the archives intact, `/etc/fstab` updated, the volume and its file system grown to the size the task sets | `lvm-snapshot` |
| 10.7 | | `/dev/md0`, RAID 1 of `sdb3` and `sdb4`, clean with both members after the task's fail, remove and add; the array is in `/etc/mdadm/mdadm.conf` | |
| 11.1 | | No check; `ip`, `ping 10.20.0.1`, `traceroute outside.test` | |
| 11.2 | `desk` appears | Names resolve both ways on both machines through DNS, and `/etc/hosts` does not list them | `net2` |
| 11.3 | | nginx listens on 10.20.0.2:80 (or all addresses); `curl http://gull/` from `desk` returns the page; station-api still listens on 127.0.0.1 only | `net2` |
| 11.4 | | `~/http.pcap` holds the handshake from 10.20.0.3 to port 80 and the response, and no other packets; one machine answer, the port that desk used | `net2` |
| 11.5 | three faults the chapter file defines (route, name, listener) | `curl` from `gull` to `outside.test` and from `desk` to `gull` both work, and the fixes are in the configuration files, so they survive `systemctl restart networking` | `net2` |
| 12.1 | | No check; first login from `desk` with a password, host key fingerprint compared | `net2` |
| 12.2 | | An ed25519 key on `desk` protected by a passphrase; its public half in `gull`'s `authorized_keys`; `ssh -o BatchMode=yes gull true` from `desk` succeeds through the learner's agent; a `Host gull` entry in `~/.ssh/config` | `net2` |
| 12.3 | a reference key in case the learner's is missing | A local forward on `desk` reaches station-api (`/health` answers `ok`); the forward is in `~/.ssh/config` | `net2` |
| 12.4 | | `sshd -T` on `gull` shows `trustedusercakeys`; a login from `desk` with a certificate for principal `learner` succeeds | `net2` |
| 12.5 | | `desk:~/station-archive/` matches `gull:/srv/archive` (an `rsync -n -i` dry run lists no differences, times included) | `net2` |
| 13.1 | | No check | |
| 13.2 | | `curl http://gull/api/latest` from `desk` returns JSON with `"flag":`; `nginx -t` passes | |
| 13.3 | | No check | |
| 13.4 | | From `desk`, `curl https://gull.station.internal/api/latest` succeeds with no `-k`, TLS 1.3; the certificate's names include `gull.station.internal`; the key is root-only; HTTP answers 301 to HTTPS | `net2`, `tls-proxy` |
| 14.1 | | None | |
| 14.2 | | Machine answers from the journal: how many guesses, which users, first and last, and (if the chapter file has one) the successful login | |
| 14.3 | | The ruleset is loaded from `/etc/nftables.conf` and `nftables.service` is enabled; probes from 10.20.0.66 to port 22 get no answer; SSH from `desk` works; HTTP and HTTPS answer; loopback and established traffic pass | `net2` |
| 14.4 | | `sshd -T` shows `passwordauthentication no` and `permitrootlogin no`; a password login from `desk` fails and a key login works; `pat` is locked | `net2` |
| 14.5 | | `sudo -l -U amara` lists only the commands the task allows; `visudo -c` passes; service accounts have `nologin` | |
| 14.6 | | Announced: probes and password guesses from 10.20.0.66, listening services, world-writable files, accounts, and everything 14.3 to 14.5 checked | `net2` |
| 15.1 | | None | |
| 15.2 | | A tar archive on the second disk that lists the expected files with owners and modes; an rsync copy of the readings on `desk` with times kept | |
| 15.3 | `restic` in the local source | `restic snapshots` against the repository on `desk` lists a snapshot with `/etc` and `/var/lib/station`; `restic check` passes; the password file is root-only | `net2` |
| 15.4 | announced losses: `station.conf` deleted, a readings file damaged, `/srv/team` removed | Each restored with its original checksum, owner and mode; the services run | |
| 15.5 | | A backup timer, enabled; its service succeeds when started; announced: one run with the repository unreachable produces the failure report the task asks for; old snapshots pruned to the policy | |
| 16.1 | `ansible-core` on `desk` | No check; `ansible gull -m ping` | |
| 16.2 | | `ansible-playbook --check` with the learner's playbook reports no changes needed on `gull` | `net2`, `ansible-speed` |
| 16.3 | | The role's layout; its template renders `station.conf` identical to `gull`'s; a check-mode run reports no changes | `net2`, `ansible-speed` |
| 16.4 | a blank `gull` (the course image without the station, users or settings) and `desk` with the learner's playbook and the restic repository | Everything the Administration level built, from `desk` and on `gull`: services, page and API over HTTPS, users and groups, firewall, SSH settings, backup timer, readings restored with their checksums | `net2`, `ansible-speed` |

### Internals

| Item | Start, and what it adds | Check | Needs |
|---|---|---|---|
| 17.1 | `internals-start` | No check | |
| 17.2 | `40-alerts.conf`, the failed service (section 4.4) | As in chapters/17-syscalls.md: `strace-diagnose` and `strace` | |
| 17.3 | | Machine answers from `/proc/PID/fd` and `fdinfo` of the running services | |
| 17.4 | | No check; compiles and inspects a small program | `gcc` |
| 18.1 | | No check | |
| 18.2 | | A 64 MB swap file, mode 600, active and in `/etc/fstab`; the `vm.swappiness` the task sets, persistent in `/etc/sysctl.d/` | `swap` |
| 18.3 | a yearly report job that runs the machine out of memory | The job runs in a unit with the memory limit the task sets; announced: the check runs it, and station-api survives | |
| 19.1 | | No check | |
| 19.2 | `sudo` broken by a bad file in `/etc/sudoers.d/` | `visudo -c` passes, `learner` has sudo again, and the system reached `multi-user.target` normally | `kexec` (the boot screen is used either way) |
| 19.3 | | The running boot used the learner's initramfs: the marker its hook writes is in `/run`, and `lsinitramfs` lists the hook | `kexec` |
| 19.4 | | The module the task names loads at boot from `/etc/modules-load.d/`; the sysctl value is persistent and in force | |
| 19.5 | | `/dev/station-sensor` points at `ttyS1` through a rule in `/etc/udev/rules.d/`; `station.conf` uses it and the collector still writes | `serial` |
| 19.6 | | None (an article) | |
| 20.1 | | The display's line comes from port 17; what listens or answers is not root's and has at most `CAP_NET_BIND_SERVICE` in its effective and bounding sets | |
| 20.2 | | No check | |
| 20.3 | | `station-files` runs under an AppArmor profile in enforce mode, hands out a reading, and hands out nothing outside the readings on any spelling of the path | |
| 20.4 | | None (an article) | |
| 20.5 | auditd installed, not enabled | The rule on `/etc/station` with the task's key is loaded and persistent in `/etc/audit/rules.d/`; `ausearch -k` finds the learner's own test event | |
| 21.1 | | A process in its own UTS and PID namespaces with the host name `box`, found with `lsns` and `nsenter` | |
| 21.2 | | The slice the task names, with its memory, CPU and process limits; announced: a fork bomb inside it stops at `pids.max` | |
| 21.3 | | A namespace that reaches `outside.test` through a veth pair, a bridge and NAT on `gull`; forwarding on; the masquerade rule present | |
| 21.4 | | Five staged checks: the root file system; station-api running as PID 1 of new PID, mount, UTS and network namespaces after `pivot_root`; its cgroup limits; its veth network; `curl` from `gull` to the container's API | |
| 21.5 | | None (an article) | |
| 22.1 | | No check; `<UseChecklist>` on the machine | |
| 22.2 | a CPU-heavy job the chapter file defines | The job runs with the CPU weight or quota the task sets; machine answers from `/proc/pressure/cpu` | |
| 22.3 | a writer that saturates the disk | The writer's unit has the I/O limit the task sets; machine answers from `iostat` | |
| 22.4 | | Machine answers from `perf stat` (and `perf report` if `perf-record` works) | `perf-record` |
| 23.1 | | No check | |
| 23.2 | `internals-start`; `patient 1` to `patient 3` each break one thing (chapter file) | Each machine's service restored and its cause removed | |
| 23.3 | `internals-start`; the learner starts the incident with `sudo ~/drill start`, and can start it again. Alarms come from a real monitor (`watchman`) while they work | Each fault fixed; `~/incident.md` exists with the headings the task lists (headings only, never the prose) | |
| 23.4 | | None (an article) | |

---

## 7. Order of work

1. Section 5.1: the extra serial ports and the agent, the lab network module, the second disk, the clock after a reboot, moving the home directory.
2. The course image (section 1) and the station programs and data (section 3), each with its build test.
3. The snapshot chain and the build tests of section 2.6, first for chapters 1 to 4 (release 1).
4. For each later release, the "Needs" tests of section 5.2 for its chapters, before its chapter files are written in detail.
