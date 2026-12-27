# Chapter 21: Namespaces, cgroups and containers

Briefs for the five items of `containers`. Read with [linux-item.md](../../../authoring/linux-item.md),
[linux-lab.md](../../../authoring/linux-lab.md), [facts.md](../facts.md) and the finished lessons of chapters 6, 8, 11, 14 and 20. Titles,
summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Processes and signals (6.x), a unit's sandbox and its limits (8.5), addresses, routes and `tcpdump` (11.x), a
firewall with a `forward` chain that drops everything (14.3), `chroot`-like tricks nowhere yet, system calls (17.x), how a machine
starts (19.x), root in pieces (20.1).

**The thread.** There is no container in Linux. There are three things that each do one job: a namespace decides what a process **sees**,
a control group what it may **use**, and the rules of chapter 20 what it may **do**. 21.1, 21.2 and 21.3 take them one at a time, by hand. 21.4 puts
them together: the station's API runs in a box that the learner has built from a directory and a script of twenty lines. 21.5 is the
article: what Docker and Kubernetes add to that, and which of their options is which of the learner's own lines.

**Everything is real.** gull's kernel has all of it, and at the end of 21.4 the same directory runs in `crun`, the program that Podman
starts for each container. Everything marked (tried) was tried on 28 December 2026 on the machine of chapter 8, some of it with the
firewall of 14.3. Print it again on the machine of this chapter (`internals-start`).

**The machine must bring** (for whoever builds `internals-start`):

- the packages `crun` (1.21-1, 400 kB) and `libyajl2` (24 kB) from Debian (tried: they install on gull without anything else).
- **The page's router must not answer to addresses that it does not know.** At the moment `src/lib/machine/network.ts` sends an answer to
  whoever asked, so a box reaches `outside.test` without NAT, and 21.3 has no point. In `receive`, after the checksum: a packet for the
  gateway or beyond it whose source is not in 10.20.0.0/24 is heard (`tap`) and dropped. Tried as a patch around `receive`: ping and `curl` from
  the box are lost without `masquerade` and work with it.

**In checks.** A box is found by its namespaces, not by its name: go through `/proc/[0-9]*/ns/pid`, compare with process 1, and look at the last
number of `NSpid:` in `/proc/PID/status` (1 for the first process of the innermost box). `nsenter -t PID -a` runs a program of the box's own
root; with `-n` alone gull's programs look at the box's network. Never leave a process in there: a namespace lives as long as anything is in it.

**Danger.** A fork bomb belongs in a group with `pids.max` **and** `cpu.max`; without them gull stands still and the learner has to restart it. Say
so before the command, as [guidelines.md](../guidelines.md) asks.

**Lessons build on each other:**

| Item | `# after:` | Leaves (`leaves.sh`) |
|---|---|---|
| 21.1 | nothing | nothing |
| 21.2 | nothing | nothing |
| 21.3 | nothing | `box-net.service`: `br0` with 172.20.0.1/24, the namespace `box` with 172.20.0.2, forwarding and NAT, two rules in the firewall |
| 21.4 | 21.3 | nothing |

---

## 21.1 Namespaces (`namespaces`, lab, 15 min)

- **Opens on** `sudo lsns` on a gull where nobody has started a container (tried): 8 lines for process 1, one of each kind, and then `station-api` with an `mnt` of its own, `station-collect` with `mnt` and `net`, `systemd-logind` with `uts` and `mnt`. The learner made two of them in 8.5: `PrivateNetwork=yes` was "a network with nobody else on it". How does one kernel have two networks?
- **What it is.** Some of the kernel's answers depend on who asks: what is this computer called, which processes are there, what is mounted, which cards are there? The answer comes from a table, and each process points to one table of each kind. `ls -l /proc/$$/ns` (tried): links such as `uts:[4026531838]`. Same number, same table. A child gets its parent's. `unshare` takes a new one, `nsenter` goes into somebody's.
- **The smallest one first** (tried): `sudo unshare --uts sh -c 'hostname box; hostname'`, then `hostname` outside: gull. Have it predicted. Two system calls, `unshare` and `sethostname`: show them with `strace -e`.
- **`<NamespaceView />`** (to be built in `src/components/linux/`, for 21.1 and 21.4): gull's processes in the namespaces they are in, one kind at a time (switch: network, processes, mounts, name); the learner's own appears when they start one; choose a process and see which tables it shares with process 1 and which not. Reads `/proc/PID/ns/*`, `NSpid`, `comm`. A recorded example until the machine runs.
- **Process numbers** (tried): `sudo unshare --pid --fork --mount-proc bash`, then `ps -ef`: two lines, `bash` is 1. From another terminal the same process has an ordinary number; `grep NSpid /proc/PID/status` has both (tried: `NSpid: 865 1`). Leave out `--mount-proc` and `ps` shows everything (tried): it reads `/proc`, and that is still gull's. **A namespace of its own hides nothing that is still mounted.** Leave out `--fork` and the shell itself stays outside; only its children are in (`man unshare`).
- **The film** V14, after their own try (see "What V14 needs" below). Fallback: `<NamespaceView>`.
- **Number 1 is special, and this one bites everybody** (tried). In a box of its own `station-api` is process 1. `kill PID`: nothing. `systemctl stop`: 90 seconds of silence, then `State 'stop-sigterm' timed out. Killing.` (tried with 12 s). Why? A signal without a handler reaches a process 1 only as `KILL` or `STOP` from outside (F-L87): the kernel protects every process 1 as it protects systemd. `grep SigCgt /proc/PID/status` shows for which signals there is a handler: `…0001`, only `HUP`. The second duty: it inherits orphans and must collect them (tried: `sleep` as process 1 leaves a `Z`). A `<Quiz>` on it: why does `docker stop` so often take ten seconds?
- **All kinds in one table,** a line each: mount (2002), name and IPC (2006), processes and network (2008), user (2013), cgroup (2016), time (2020), F-L42, F-L86. They came one by one over eighteen years: nobody designed "the container".
- **Without root** (tried): `unshare --user --map-root-user bash`: `id` says 0, `CapEff` has all 41, `touch /etc/x`: `Permission denied`, from outside the process belongs to `learner`. `cat /proc/self/uid_map`: `0 1000 1`. Root **of this table**. With the other kinds it can set a host name, mount a `tmpfs` and make network cards (tried). Without `--uts` it cannot: `you must be root to change the host name` (tried), because gull's name belongs to gull's own user namespace. This is what "rootless" means. One sentence that it has opened holes too, and that some distributions restrict it (Debian does not: `kernel.unprivileged_userns_clone = 1`).
- **How long does it live?** As long as a process is in it or a file holds it. `ip netns add` is such a file in `/run/netns`: that comes in 21.3.
- **Task.** On gull runs a box that `setup.sh` has started for tomas (a small shell script in its own `pid`, `mnt`, `uts` and `net` namespace, which looks from the outside like one `sh` among others). The learner finds it, answers what it is called inside and which port something listens on in there (`ss` on gull does not show it), and stops it so that it goes at once. Then they start one of their own: name `box`, itself number 1, `ps` in it shows only its own, it ends within two seconds when asked. **Check:** the two answers; tomas's box gone and nothing of it left; a process with its own `uts`, `pid` and `mnt`, `box` as name (`nsenter -t PID -u hostname`), a `/proc` of its own, and `TERM` in `SigCgt`. Read only `/proc`, do not send the signal. **Mistakes:** gull itself renamed; no `--fork`; no `--mount-proc`; no handler for `TERM`; `kill -9` on the `unshare` outside, which leaves the inside running (try it: `--kill-child` is there for that).
- **`man`:** `namespaces`, `unshare`, `nsenter`, `pid_namespaces`.
- **Ends on:** in there it sees nothing of gull. It can still take all its memory and its processor: 21.2.

**What V14 needs** (values tried on gull; print again): outside `865 root /usr/local/bin/station-api`, inside `1 0 /usr/local/bin/station-api` and `10 0 /bin/ps`; `NSpid: 865 1`; host name `box`; `lo` alone in a new network; the box's limits 16 MB, 20 processes, 20 % of the processor; it uses 0.4 MB.

## 21.2 Control groups (`cgroups`, lab, 15 min)

- **Opens on** a line from 8.5: `MemoryMax=32M`. What did systemd do with it? `cat /sys/fs/cgroup/system.slice/station-api.service/memory.max`: `33554432`. It wrote a number into a file. Today without systemd.
- **By hand, as root** (tried): `mkdir /sys/fs/cgroup/lab`, and 40 files are in it. `echo PID > lab/cgroup.procs`: the process is in. `cat /proc/PID/cgroup` says so. `rmdir`, when it is empty; not `rm -r`. No program, no library: a filesystem is the interface. (In a `sudo sh`; `sudo echo … > file` does not do it, as in 5.4.)
- **`<CgroupTree />`** is there. Use it with the learner's groups.
- **Weight or limit?** Two endless loops in groups `a` and `b` (tried on gull's one processor, over 6 s): equal weights: half each. `echo 300 > a/cpu.weight`: 4.56 s and 1.52 s. Have it predicted, then the second question: `b` stops. How much does `a` get now? All of it. A weight counts only when there is not enough. `echo "20000 100000" > a/cpu.max`: 1.27 s against 4.80, and **also when nobody else wants it**. `cpu.stat`: `nr_throttled`. Which is right for a nightly report, and which for a customer who pays for a fifth of a processor? A `<Quiz>`.
- **Memory** is known (8.5, 18.3): one line, with `memory.max`, `memory.high`, `memory.peak`.
- **Processes: the fork bomb.** `:(){ :|:& };:` is famous; write it with a name and explain it: each calls two of itself. **What it does without a limit:** after a second there is no process number left, no shell starts, and gull has to be restarted. In a group with `pids.max` 20 and a fifth of the processor (tried): `Cannot fork`, `pids.current` 20, `cgroup: fork rejected by pids controller in …` in the kernel's log, `station-api` answers in half a second. `echo 1 > cgroup.kill` ends all of them at once (tried); `kill` one by one would lose the race. `cgroup.freeze` stops a group without its noticing (tried: 0 µs in two seconds).
- **Rules of the tree** (tried), in a `<Reveal>`: children only get what `cgroup.subtree_control` hands down; a group that hands something down may not have processes itself (`Device or resource busy`), except the top. A user may have a branch: `Delegate=yes`, `/sys/fs/cgroup/user.slice/user-1000.slice/user@1000.service` belongs to `learner`, so `systemd-run --user --scope -p TasksMax=5 …` works without `sudo`.
- **One tree, one gardener.** On a machine with systemd groups are made by units: a **slice** is a group of groups. `systemctl set-property`, `systemd-run --slice=`. Who writes with `echo` beside it loses it at the next `daemon-reload` or confuses it.
- **Pressure:** `cat cpu.pressure` of a group (18.2 had memory's; 22.1 builds on it): one line.
- **History:** Google, 2006, "process containers", F-L42; the second version, one tree for everything, 2016 (F-L92, after it is in facts.md).
- **Task.** tomas wants to try things out on gull: programs that nobody has seen before. Make `experiments.slice`: together no more than 64 MB, 30 % of the processor and 30 processes, whatever is started in it. **Check,** announced: it starts a fork bomb in the slice, asks `station-api` meanwhile (it must answer within 3 s), reads `pids.current`, and ends it with `cgroup.kill`; then a program that wants 100 MB, which must die in there; the values also after `daemon-reload`. Tried: 30, then 29 processes, the API in 0.45 s. **Mistakes:** limits written with `echo` only; limits in a service, not in the slice; a weight in place of a quota; `MemoryHigh` only (the program lives on, very slowly); `TasksMax` missing.
- **`man`:** `cgroups`, `systemd.slice`, `systemd.resource-control`.
- **Ends on:** a box that sees nobody and may take little. It has no way out either: 21.3.

## 21.3 veth pairs, bridges and NAT (`virtual-networks`, lab, 15 min)

- **Opens on** `sudo ip netns add box; sudo ip netns exec box ip address`: `lo`, and it is down. `ping 10.20.0.2`: `Network is unreachable` (tried). It has a kernel's whole network, with routes and a firewall of its own, and no cable. Build one.
- **Part by part, and after each part the same question: how far does it get now?** Best as a list that the learner ticks off by trying: gull? the router? `outside.test`? The way back? A small interactive in the folder may carry it (`<Way />`: box, `br0`, gull, router, outside; each stretch green when it works; read from the machine with four pings), and it is the heart of the lesson.
  1. **A veth pair is a cable with two ends** (tried): `ip link add box0 type veth peer name eth0 netns box`. What goes in at one end comes out at the other. Addresses, both up: gull and the box see each other.
  2. **A bridge is a switch,** and with more than one box you want one: `br0` with 172.20.0.1/24, `box0` put into it (`master br0`). `bridge fdb show`: it learns who is where, by hardware addresses, 11.1.
  3. **A default route** in the box (tried before and after: `unreachable`, then silence).
  4. **Forwarding:** `net.ipv4.ip_forward` is 0. A computer is not a router until somebody says so (11.x).
  5. **The firewall** of 14.3: `forward` drops everything. **An `accept` in a table of your own does not help** (tried: `curl` times out): every chain on the hook is asked, and one `drop` is enough. The rules have to go into the table that drops: `ct state established,related accept`, `iifname "br0" oifname "eth0" accept`. `<NetfilterPath />` shows it. That is why people lose an evening with Docker and a firewall: name it.
  6. **Still nothing.** `sudo tcpdump -ni eth0 icmp` (tried): the packet leaves, `172.20.0.2 > 192.0.2.10`, and nothing comes back. Predict why. The router does not know where 172.20.0.2 is. Private addresses (11.1), every home has them.
  7. **NAT:** `masquerade` in `postrouting`. Now with `-ni any` (tried): the same packet six times, on `box0`, `br0`, `eth0`, and between `br0` and `eth0` the sender changes from 172.20.0.2 to 10.20.0.2, and back again on the return. The best picture of the lesson: show it large. `/proc/net/nf_conntrack` is the kernel's list for the way back.
- **From outside in:** `iifname "eth0" tcp dport 8088 dnat to 172.20.0.2:80` in `prerouting`, and `ct status dnat accept` in the firewall (tried from desk: silence without it, then `box`). From gull itself it does not work (tried, `rc 7`): packets of its own do not come past `prerouting`. This is `-p 8088:80` of Docker. Note what it does to a firewall that has only an `input` chain: nothing stops it.
- **Your router at home** does steps 4, 5 and 7. So does every cloud.
- **Callout "On your own computer":** Wi-Fi cards cannot go into a bridge as a rule; a virtual machine's network is the same with a `tap` in place of the `veth`.
- **Task.** All of it so that it comes back: a script and a oneshot unit `box-net.service` (`RemainAfterExit=yes`), and `/etc/nftables.conf` with the new rules. The box gets to `outside.test`, by name (DNS goes to 10.20.0.1, also through NAT), and desk to nothing in the box. **Check,** announced: `systemctl restart nftables box-net`, then `ip netns exec box curl http://outside.test/` with 200, the sender on the wire is 10.20.0.2, `ip_forward` 1, port 22 of gull still silent from the stranger, `forward` still drops by default. **Mistakes:** the policy of `forward` set to `accept`; NAT for everything, also between boxes (`oifname` missing); `ip_forward` by hand only; the rules loaded and not in the file; the address on `box0` in place of `br0`; the second start of the script fails because `br0` exists.
- **`leaves.sh`**: `box-net.service` and the rules, as the table above says. Under 3 s.
- **`man`:** `veth`, `ip-netns`, `nft`.
- **Ends on:** three pieces lie on the table. 21.4.

## 21.4 Project: a container by hand (`container-by-hand`, project, 45 min)

The station's API is to run in a box: its own files, its own processes, its own network, limits, and no root. Five stages, each with its own check, so that a break costs nothing. The learner writes one script, `/usr/local/sbin/box`, that grows from stage to stage, and in the end one unit. **The whole script is at the end of this page**; the learner gets the tools and the aims, and the errors do the rest.

1. **A directory that is a computer.** `/srv/box`: what does `station-api` need? `ldd` says (tried): `libc.so.6` and `/lib/ld-linux.so.2`. With `busybox` for a shell and the small programs, its settings, and a line each in `passwd` and `group`, it comes to **4.6 MB**, 30 names (tried). `sudo chroot /srv/box /bin/sh` (tried): `ls /`: nine directories. `station-api --check`: `configuration OK`. This is what is inside an image. What does Debian's own way look like? `debootstrap`, one sentence.
   - **What `chroot` is not:** mount `/proc` in there and `ls /proc/1/root/` shows gull's files (tried). `ps` shows gull's processes, `hostname` is gull. `chroot` is from 1979 (F-U32) and was not made for prisoners.
2. **`pivot_root`,** in namespaces of its own. The old root goes to `/old`, is unmounted, and then there is no way back, because nothing leads there. The order matters and the messages are not kind (all tried): `Device or resource busy` (the new root has to be a mount point: `mount --bind . .`, and then `cd` into it again), `Invalid argument` (gull's own mount is `shared`; a mount namespace from `unshare` is private), `umount: can't unmount old: Device or resource busy` (the script itself still has files open there: `umount -l`), `rmdir: not found` (after the change only the box's own programs are there, and `PATH` has to fit). `/proc` new, `/dev/null` and `/dev/urandom` bound from outside; the shell in the box says `can't open '/dev/null'` without it (tried). The readings come in read-only: `mount --bind`, then `mount -o remount,bind,ro`.
   - **Check:** a process whose `NSpid` ends in 1 has `/srv/box` as root and nothing of gull's in `/proc/PID/mountinfo` but the readings, read-only.
3. **The network** is `box-net` from 21.3: `NetworkNamespacePath=/run/netns/box` in the unit, or `ip netns exec`. `api_listen = 127.0.0.1:8080` is the box's own `lo`: gull gets `Connection refused`. Predict it. `0.0.0.0:8080` in the box's own `station.conf`. From gull `curl http://172.20.0.2:8080/latest` (tried).
4. **Limits and a unit.** `box.service` in `boxes.slice`: `MemoryMax=16M`, `TasksMax=20`, `CPUQuota=20%`. systemd's `PATH` has no `/bin`, so the script that worked by hand says `mount: not found` after `pivot_root` (tried). The box needs 0.4 MB, at most 1.5 (tried).
5. **No root, and a process 1 that knows its job.**
   - **What root in the box can do** (tried, do it): `mknod /dev/disk b 8 0`, `mount -t ext4 /dev/disk /m`, `head -1 /m/etc/shadow`. gull's whole disk. It can set gull's clock, too. **The namespaces have hidden everything and forbidden nothing.** That is the sentence of the chapter.
   - So: `exec su -s /bin/sh station -c 'exec /usr/local/bin/station-api'` (tried: `CapEff: 0`), `NoNewPrivileges=yes`, `DevicePolicy=closed` (tried: `mknod: Operation not permitted`).
   - `systemctl stop box` takes 90 s, 21.1 said why. A process 1 of six lines of shell (below): `systemctl stop` in 0.14 s (tried).
   - **Check:** the API in the box runs as `station` with no capability; `systemctl restart box` in under 5 s, announced; `curl` from gull and, if the learner published the port, from desk; also after `daemon-reload` and a second start.

- **Last step: throw your script away.** `crun` is what Podman and others start for each container. `sudo crun spec` writes a `config.json` of 180 lines (tried): namespaces, mounts, capabilities, limits: the learner can read every block, because they have done each by hand. With `path` set to `/srv/box` and `args` to a shell, `sudo crun run box` (tried): 0.26 s, `ps`: number 1. What it does better than ours: `/proc/kcore` and others covered, `/proc/sys` read-only, three capabilities in place of 41, a cgroup namespace. Compare with `<NamespaceView />`. No check; this is the reward.
- **Checks** by stage, as above. **Mistakes** (each at its stage): `chroot` in place of `pivot_root`; `/old` still mounted; the readings writable; `/proc` of gull; the API as root; `127.0.0.1`; limits on the wrong unit; `TimeoutStopSec=1` in place of a process 1 that listens (accept it? It stops at once, but the API is killed: no, and say so).
- **`setup.sh`** clears nothing that the learner made. 45 minutes are long: say at the top that each stage can be the last for today, and that `/srv/box` does not outlive a reload of the page. `~/box` does (home is kept): so the learner keeps the script there and copies it. Think this through, it decides whether anybody finishes.
- **`man`:** `pivot_root` (section 2 has the whole story), `mount`, `capabilities`.

## 21.5 What Docker and Kubernetes add (`docker-and-kubernetes`, article, 14 min)

An article, written in the main thread. Notes for it: `docker run` with eight options beside the learner's own lines; layers and overlay (tried on gull: a second box from the same directory needs 24 kB, a deleted file is a `c--------- 0, 0`); images, registries, OCI; what is under `docker` (containerd, `runc`); why containers and not virtual machines, and where they are weaker (F-L71); what Kubernetes does that no single machine can; when you need neither. F-L42, F-L43, F-L86 to F-L92.

---

## The box

Tried on 28 December 2026, in this form, on the machine of 8.5.

```sh
R=/srv/box
mkdir -p $R; cd $R
mkdir -p bin lib proc sys dev tmp etc var/lib/station usr/local/bin
cp /usr/bin/busybox bin/
for c in sh ls ps cat hostname id mount umount ip ping wget kill rmdir su sleep; do ln -s busybox bin/$c; done
cp /usr/local/bin/station-api usr/local/bin/
cp /lib/ld-linux.so.2 /lib/i386-linux-gnu/libc.so.6 lib/
cp -r /etc/station etc/
sed -i 's/^api_listen.*/api_listen = 0.0.0.0:8080/' etc/station/station.conf
grep '^station:' /etc/passwd > etc/passwd; grep '^station:' /etc/group > etc/group
touch dev/null dev/urandom
```

`/usr/local/sbin/box`, started by `unshare --mount --uts --ipc --pid --fork /usr/local/sbin/box /bin/init …`:

```sh
#!/bin/sh
# The inside of the box: a root directory of its own, then the program, as process 1.
set -e
PATH=/usr/sbin:/usr/bin:/sbin:/bin
cd /srv/box
mount --bind . .
mount --bind /var/lib/station var/lib/station
mount -o remount,bind,ro var/lib/station
cd /srv/box
mount --bind /dev/null dev/null
mount --bind /dev/urandom dev/urandom
mkdir -p old
pivot_root . old
cd /
mount -t proc proc /proc
umount -l /old
rmdir /old
hostname box
exec "$@"
```

`/srv/box/bin/init`:

```sh
#!/bin/sh
# Process 1: starts the program, hands on "stop", and collects what has ended.
"$@" &
trap 'kill $!' TERM INT
wait $!
wait $!
```

`box-net`:

```sh
ip link add br0 type bridge
ip addr add 172.20.0.1/24 dev br0
ip link set br0 up
ip netns add box
ip link add box0 type veth peer name eth0 netns box
ip link set box0 master br0 up
ip -n box addr add 172.20.0.2/24 dev eth0
ip -n box link set eth0 up
ip -n box link set lo up
ip -n box route add default via 172.20.0.1
sysctl -q net.ipv4.ip_forward=1
```

```
table ip boxes {
  chain postrouting {
    type nat hook postrouting priority srcnat
    ip saddr 172.20.0.0/24 oifname != "br0" masquerade
  }
}
```
