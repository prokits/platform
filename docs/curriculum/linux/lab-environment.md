# The lab machine: what was measured

Measured on 26 December 2026 on one Apple-silicon Mac with 16 GB of memory. The recipe and the test scripts are in [lab-spike/](lab-spike/); they are test code, not the course's runtime.

**Result: Debian 13 with systemd runs in the page, and every administration topic tried works except hardware performance counters, `bpftrace` and anything that needs a 64-bit machine.**

## The machine

| | |
|---|---|
| Emulator | v86 0.5.524, a 32-bit x86 PC in WebAssembly |
| System | Debian 13.8 userland, i386. Kernel 6.1.0-59-686 (6.1.0-50 when this was measured) from Debian 12, because Debian 13 has no 32-bit kernel |
| Memory | 256 MB, of which about 30 MB is used after boot |
| Disk | 2 GB ext4, about 1.2 GB used with every tool below installed, read on demand |
| Login | user `learner`, passwordless `sudo`, serial terminal |

`uname -r` therefore says 6.1 while `/etc/os-release` says Debian 13. Lessons that print both must explain it or avoid it.

## Speed

| | |
|---|---|
| Cold boot to a prompt (Node) | 25 to 28 s, no failed units |
| `sudo reboot` to a prompt (Node) | 32 s |
| Saved machine, compressed | 20.4 MB (620 MB raw, including an empty 512 MB second disk) |
| Restore from local files to ready | Chromium 0.29 s, Firefox 0.51 s, WebKit 0.32 s |
| Sent for a restore plus seven commands | 39.5 MB: the 20.4 MB state and about 19 MB of disk blocks, uncompressed |
| First command after that | 12 to 19 ms |
| `ls -l /etc`; `systemctl status ssh` | about 0.3 s; 0.3 to 0.4 s, first time |
| `man ls`; `systemctl restart nginx` | 1.5 to 1.9 s; 1.1 to 1.3 s |
| `apt-get install cowsay` from a source on the disk (Node) | 6 to 9 s |
| `ansible localhost -m ping` (Node) | under 21 s |

A real learner also waits for the download. Restore times above come from the same computer.

## What works

- **System calls:** `strace`, with `-f` and `-c`.
- **systemd:** units, timers, `systemd-run` with `MemoryMax`, the journal, `systemd-analyze`.
- **Memory limits:** a process over its cgroup limit is killed by the kernel, and the journal shows the OOM record.
- **Disks:** a second disk, partitions, LVM (create, then grow a mounted ext4), RAID 1 with a disk failing, XFS, Btrfs with snapshots, `/etc/fstab` surviving a reboot.
- **Isolation:** PID, mount, UTS, network and user namespaces, cgroup v2 with cpu, memory, io and pids. A container by hand (`unshare`, `chroot`, BusyBox) shows its shell as PID 1 under its own hostname.
- **Network on one machine:** network namespaces, veth pairs, nftables dropping packets with counters, `tcpdump`.
- **Two machines in one page:** addresses, HTTP, SSH with passwords and keys, `ssh-copy-id`, `rsync`. SSH takes about 1 s to connect; 8 MB over SSH took 2.5 s.
- **Two machines in one browser page:** both restored and answering in 3.1 s in Chromium, 3.0 s in Firefox and 2.6 s in WebKit. `ping` and HTTP between them worked, and an SSH connection reached the login check. Key login itself was tested in Node.
- **Extra serial ports:** with `uart1` and `uart2` on, the page fed five sensor lines to `/dev/ttyS1` and read a line back from `/dev/ttyS2` (Node).
- **Security:** file capabilities, an AppArmor profile that denies a read, `auditd` recording a change to `/etc/passwd`, certificates made with `openssl`.
- **Performance:** `vmstat`, `iostat`, `perf stat` with software events (`task-clock`, `page-faults`).
- **Other:** `man`, `sysctl`, loading modules, Ansible against localhost.

## What does not work

- `perf` hardware counters: `cycles` and `instructions` say `<not supported>`.
- `bpftrace`: Debian has no 32-bit package.
- Ubuntu, and any 64-bit-only software.

## Not tested

- Phones, slower computers, and a real network connection. Memory is the worry, and the second disk decides it. Chromium's JavaScript heap with two machines was 2.96 GB with a 512 MB disk held in memory on each, and 0.84 GB with 128 MB on each. A larger disk should be read on demand from a file, as the first disk is; that has not been tried for the second disk.
- SELinux, `quota`, swap, disk encryption, LVM snapshots, `perf record`, `gdb`, a TLS reverse proxy, building a kernel module. Compiling a whole kernel in the page is not realistic.
- Any connection to the internet. Labs should not need one.

## Things the build has to do

- **Set the clock after a restore.** A restored machine still has the time it was saved at. `date -s` fixed it, and `systemctl is-system-running` still said `running`.
- **Restore file capabilities.** Exporting the image loses them, so `ping` fails until `setcap cap_net_raw+ep /usr/bin/ping` is run.
- **Give two machines different names, addresses and keys.** Both restored machines started as copies, with the same SSH host keys and the same hardware address as reported by `ip`.
- **Fix the C library headers.** `libc6-dev` did not install in the test image, so `gcc` cannot link a program. The likely cause is that the build left out Debian's update repository.
- **Tidy the local package source.** `apt-get update` printed three error lines, not looked into yet. An install from the source succeeded anyway.
