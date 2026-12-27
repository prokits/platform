# Chapter 20: Capabilities, PAM and mandatory access control

Briefs for the five items of `access-control`. Read with [linux-item.md](../../../authoring/linux-item.md),
[linux-lab.md](../../../authoring/linux-lab.md), [facts.md](../facts.md) and the finished lessons of chapters 5, 8 and 14. Titles,
summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Owners, groups, modes, setuid and `sudo` (5.x), units and their sandbox, `CapabilityBoundingSet=` named in
passing (8.5), a login read line by line in the journal (14.2), system calls and `EACCES` (17.x), how a machine starts and how to get
back into one that locked them out (19.2).

**The thread.** Chapter 5's rules have two holes. Root may do everything, and whoever runs a program lends it all of their own rights.
20.1 cuts root into pieces and gives a program one of them. 20.2 looks at the moment at which somebody becomes a user at all. 20.3 takes
rights away from a program that has a hole, whoever runs it. 20.4 is the same idea with labels, as Fedora and Android have it. 20.5 writes
down who did what, so that 14.2's question, "what did they do?", has an answer the next time.

Everything marked (tried) was tried on 27 December 2026 on the machine of chapter 8 with the leaves of 8.3 and 9.2 (`# after:
packages/apt`). Print it again on the machine of this chapter (`internals-start`).

**The machine must bring** (for whoever builds `internals-start`): the package `pamtester` (13 kB, from Debian: 20.2 cannot do without it);
`auditd` installed and **not** enabled (20.5 switches it on). `apparmor`, `apparmor-utils`, `libcap2-bin` are there already.

**Two programs that `setup.sh` puts there.** Both small, both in the story:

- `station-line` (20.1): the display in the hall is old and can do one thing. It opens a connection to TCP port 17 and shows the line it
  gets. Port 17 is a real one, `qotd`, quote of the day (`getent services 17`). Tried:

  ```sh
  #!/bin/sh
  # The newest reading as one line of text, for the display in the hall.
  exec socat -t 5 TCP-LISTEN:17,reuseaddr,fork SYSTEM:"curl -s http\://127.0.0.1\:8080/latest; echo"
  ```

  Without `-t 5` the answer is empty: `socat` waits half a second for `curl`, and that is not enough here.
- `station-files` (20.3): hands out the files of readings on 127.0.0.1:8081. It is a Python script of twenty lines and has a hole that is
  common: it puts the path from the request behind its own directory and does not look for `..`. [The script](#station-files) is at the end.

---

## 20.1 Capabilities: root in pieces (`capabilities`, lab, 14 min)

- **Opens on** `station-line.service`, which runs as `station` and does not start (tried): `socat[1014] E bind(5, {AF=2 0.0.0.0:17}, 16): Permission denied`. Ports below 1024 are for root (13.x has nginx start as root for this reason). Pat's suggestion: take `User=station` out. What would the program then be allowed to do? Everything, for one port.
- **Root is a set of 41 bits.** `sudo grep Cap /proc/self/status` (tried: `CapEff: 000001ffffffffff`), the same without `sudo` (all zeros), `/sbin/capsh --decode=…` prints the names. Not on the PATH of a learner: `/usr/sbin/`, `sudo`. Since Linux 2.2 (F-L68). What the kernel asks is no longer "are you 0?" but "have you got this one?".
- **Without them, root is an ordinary user** (tried), and that is the surprise of the lesson: `sudo setpriv --bounding-set -all --inh-caps -all bash`, then `id -un`: root. `cat /home/learner/private` (mode 600): `Permission denied`. `kill`, `date -s`, `ip link set`, `mount`: refused. `head -n 1 /etc/shadow` works, and `touch /etc/x` too. Why these two? Because user 0 **owns** the files. So root was two things all the time, the owner of the system's files and the holder of the 41.
- **A small interactive in the item's folder:** the 41 as a field of tiles, lit for a process that the learner picks. Reads `CapEff` and `CapBnd` from `/proc/PID/status`. Choices: process 1, `sshd`, `systemd-journald` (`00000025402800cf`), `systemd-logind` (`000000024420020f`), `station-api` (none), `systemd-timesyncd` (one). A tile says in one line what it allows, taken from `man 7 capabilities`. It must name `CAP_SYS_ADMIN` for what it is.
- **The model is on the machine already** (tried): `systemctl cat systemd-timesyncd`: `User=systemd-timesync`, `AmbientCapabilities=CAP_SYS_TIME`, `CapabilityBoundingSet=CAP_SYS_TIME`. A program that sets the clock and can do nothing else. All five sets are `0000000002000000`. (It is not running on the trial machine: 8.7 switches it on.)
- **The sets, as few as possible.** Effective: what counts now. Bounding: what can ever be had, also by a setuid program that it starts. Ambient (Linux 4.3): what stays when another program is started; this is how systemd hands it on. Permitted and inheritable in a `<Reveal>`.
- **The other way: on the file.** `getcap /usr/bin/ping`: `cap_net_raw=ep` (tried). Before that `ping` was setuid root (5.5). `sudo setcap cap_net_bind_service=ep FILE`. It goes with the file and with everyone who may run it. What loses it (tried): `cp`, `tar`, an editor's new file (`echo >>` is enough), an update of the package. What keeps it: `mv`, `cp -a`. What makes it useless (tried): a script (the kernel looks at the interpreter), a filesystem mounted `nosuid` as `/tmp` is, `NoNewPrivileges=`. And on `socat`, `python3` or `head` it is a hole: with `cap_dac_read_search` on a copy of `head` anybody reads `/etc/shadow`, with `cap_setuid` on a copy of `python3` anybody is root (tried, `uid=0(root)`, all 41). So `sudo getcap -r /` belongs next to `find -perm -4000` of 14.5 (about 20 s here; `/usr/bin /usr/sbin /usr/local /home` alone 0.2 s).
- **Four ways to a low port, as a table** (all tried): start as root and give it up (nginx, `sshd`); a capability in the unit; **socket activation**: systemd opens the port and hands over the connection, the program needs nothing at all; `net.ipv4.ip_unprivileged_port_start`, for everybody at once. The third is the best where a program can do it, and it is what `ssh.socket` does on Ubuntu.
- **Not all pieces are small.** `CAP_SYS_ADMIN`: 451 of 1,167 places (F-L68). `CAP_DAC_OVERRIDE`, `CAP_SETUID`, `CAP_SYS_MODULE`, `CAP_SYS_PTRACE`: whoever has one of them can have the rest. A `<Quiz>`: a backup program should read every file and write none: which? `CAP_DAC_READ_SEARCH` (tried: it reads `/home/pat/.bash_history`, it cannot write in `/home/learner`).
- **Task.** The display gets its line. `station-line` runs as `station`, holds the port and has no other right of root's, now and after a restart. **Check:** something answers on port 17 with a line that has `wind_kn` in it; the process that listens or the one that answers is not root's; its `CapEff` has no bit besides `cap_net_bind_service`, nor has `CapBnd`; no capability on `socat` or another shared program; `ip_unprivileged_port_start` is 1024; enabled. Accept socket activation (`ss` then shows systemd as the listener; look at the unit's `User=`). **Mistakes:** `User=` removed; `AmbientCapabilities` without `CapabilityBoundingSet`; `CapabilityBoundingSet` alone (it takes away and gives nothing); `setcap` on the script; `setcap` on `/usr/bin/socat1` (`socat` is a link, and `setcap` on it says `Invalid file`); the `sysctl`; `CAP_SYS_ADMIN`; started and not enabled.
- **To test by hand:** `nc -d 127.0.0.1 17` (print it again; without `-d` it waits at a terminal for input after the answer).
- **`man`:** `capabilities`, `capsh`, `systemd.exec`.
- **Ends on** the question who is let in at all: 20.2.

## 20.2 PAM: how logins are checked (`pam`, lesson, 14 min)

No task on the machine; two or three `<MachineAnswer>`s and an interactive.

- **Opens on** a fault with a misleading face (tried, transcript with a warning not to repeat it): `sudo id` prints `Sorry, try again.` twice and `sudo: 3 incorrect password attempts`, and never asked for a password. Nothing is wrong with the password. In the journal: `PAM unable to dlopen(pam_unixx.so): … No such file or directory`. One letter too many in one file, and nobody can become root. At the end the learner can read that file.
- **Why it exists.** `login`, `su`, `sudo`, `sshd`, `cron`, `passwd`: each has to know whether somebody is who they say. Before PAM each one read `/etc/shadow` for itself. Then came another kind of password, or a key card, and every one of them had to be changed. PAM moves the question out of the programs (F-L69). `ldd /usr/bin/su | grep pam` (tried; `sudo` and `sshd` load it later and show nothing, `nginx` and `station-api` do not use it).
- **Four questions,** which PAM keeps apart: `auth` (is it you?), `account` (may you, now, here?), `password` (changing it), `session` (what is made ready and cleared away). Sort real lines into them: `pam_unix`, `pam_nologin`, `pam_limits`, `pam_loginuid`, `pam_motd`, `pam_systemd`.
- **Read a stack.** `/etc/pam.d/sudo`, with `@include common-auth` (tried):

  ```text
  auth	[success=1 default=ignore]	pam_unix.so nullok
  auth	requisite			pam_deny.so
  auth	required			pam_permit.so
  ```

  `success=1` skips one line. So a right password jumps over `pam_deny`, and a wrong one runs into it. Then the words: `required` (fails, but goes on, so that nobody learns which module it was), `requisite` (fails at once), `sufficient`, `optional`.
- **The interactive (in the item's folder):** the stack of a service as the machine has it, includes opened up, from `/etc/pam.d`. The learner chooses who (`learner`, `pat`, somebody who is not there), a right or a wrong password, `/etc/nologin` there or not, locked or not, and sees line by line what each module says, where it goes on, and the end. It works out the result itself from the control words; it does not log in. Two orders to try: `pam_unix` before `pam_faillock preauth` and after. Gate: a stack that lets somebody in with a wrong password (`pam_permit` one line too early, or `sufficient pam_rootok` in a wrong place), found by looking.
- **Ask PAM without logging in:** `sudo pamtester sudo learner authenticate`, `sudo pamtester login pat authenticate acct_mgmt` (tried: `successfully authenticated`, `account management done`; with a wrong password `Authentication failure` after two seconds, which are `pam_unix`'s delay). The name in front is the file in `/etc/pam.d`; a service without a file gets `other`.
- **`/etc/nologin`** (tried): one line of text, and `ssh pat@localhost` prints it after the right password and closes. `sshd` has it in `account`, `login` in `auth`, `su` not at all (tried with `pamtester`: `su` lets pat in). Who is in stays in. systemd makes `/run/nologin` during a shutdown. Take it away again afterwards.
- **Lock an account after failures: `pam_faillock`** (tried). Two lines around `pam_unix` in `auth`, one in `account`; with `deny = 3`, `unlock_time = 60` in `/etc/security/faillock.conf` the fourth try says, also with the right password: `The account is locked due to 3 failed logins. (1 minute left to unlock)`. `sudo faillock --user pat`, `--reset`. Debian does not edit these files by hand: `pam-auth-update` writes `common-*` from `/usr/share/pam-configs` (tried with two files; `--disable` brings back what was there, `diff` finds nothing). Then the question that matters: gull is on the internet and somebody guesses `pat` four times a day. Who is locked out? pat. That is why 14.4's fail2ban locks the address and not the account, and why a server that takes keys only does not need this.
- **Limits.** `/etc/security/limits.d/`: `@devs hard nproc 25` (tried: `bash: fork: retry: Resource temporarily unavailable`). For sessions that went through PAM only. `station-api` never logged in: its limits are in its unit (`LimitNPROC=`, tried: 1644 before and after).
- **How not to lock yourself out:** keep a root shell open in another window, change, test with `pamtester` or a second login, and only then close. If it is too late: 19.2. The opening fault again: which line, and what would `pamtester` have said? (tried: `Authentication failure`, and the reason only in the journal).
- **`pam_loginuid`** writes down who logged in, in `/proc/self/loginuid` (tried: 1000), and it stays 1000 through `sudo`. 20.5 lives on this. That is the bridge.
- **`man`:** `pam.d`, `pam_unix`, `pam_faillock`, `limits.conf`.

## 20.3 AppArmor: confining a program (`apparmor`, lab, 15 min)

- **Opens on** `station-files`, which works: `curl http://127.0.0.1:8081/2026-12-08.csv`. And then (tried): `curl --path-as-is http://127.0.0.1:8081/../../../../etc/passwd`. All accounts. `/etc/shadow` not: chapter 5 holds. `/proc/self/environ` yes. The program's maker is on holiday, and the display on the other side needs the files. (Without `--path-as-is` curl tidies the path itself, and one would think that all is well: tried.)
- **What chapter 5 cannot say.** `station` may read `/etc/passwd`, and so may every program that runs as `station`. The rule is about the user. What is missing is a rule about the program: this one reads readings, and nothing else. That is mandatory access control: the owner cannot allow it either. 8.5's sandbox did part of it with mounts; this asks at every open.
- **Who has one?** `sudo aa-status` (tried): 106 profiles loaded, 7 in enforce mode, 23 in complain mode, 76 "unconfined" (names for programs that are not on gull at all; Debian ships them so that they may use user namespaces). In force here: `man`, `tcpdump`. `ps -eZ | grep -v unconfined`. `sudo aa-unconfined` (tried, 7 s): what listens on the network and has none: `sshd`, `nginx`, `station-api`, `station-files`.
- **One that is there:** `/etc/apparmor.d/usr.bin.tcpdump`, twenty lines to read: capabilities, `network packet`, files that end in `.pcap`, nothing in `~/.ssh`. So root's `tcpdump` fails at something (tried): `sudo tcpdump -i lo -c 1 -w /etc/x`: `Permission denied`. As root! In the journal: `apparmor="DENIED" operation="mknod" profile="tcpdump" name="/etc/x…"`. This is the message to remember: `Permission denied`, and the mode bits are fine.
- **The profile,** in four rounds:
  1. A frame with `flags=(complain)`: `include <abstractions/base>`, `include <abstractions/python>`, the script itself with `r`, `/usr/bin/python3.13 ix`. `sudo apparmor_parser -r FILE` (0.9 s). `ps -Z`: still `unconfined`, because a profile is put on at `exec`. Restart the service: `station-files (complain)` (tried).
  2. Use it: fetch a file, and do the attack once more. `sudo journalctl -k | grep apparmor=` (tried): `ALLOWED … operation="create" family="inet"`, `ALLOWED … operation="open" name="/var/lib/station/readings/2026-12-08.csv"`, and `ALLOWED … name="/etc/passwd"`.
  3. Which of these belong in the profile? **The log does not know what is right.** `sudo aa-logprof` asks about each one with **(A)llow** as the first key (tried, 12 to 20 s before the first question): whoever only presses A has written the hole into the profile. Predict it. The learner writes the two rules: `network inet stream,` and `/var/lib/station/readings/*.csv r,`.
  4. Take `flags=(complain)` out, load again; a running process changes over without a restart (tried). The file comes, the attack gets `[Errno 13] Permission denied`, the journal says `DENIED`.
- **What does it hold back?** `sudo aa-exec -p station-files -- /usr/bin/python3.13 -c '…'` runs something under the profile (tried, as root): `/etc/shadow`, `/home`, starting a program, writing a reading, a UDP socket: all refused.
- **Path names, and what follows** (tried): a symbolic link in the directory to `/etc/hostname` is refused, for the kernel asks about the path at the end. A **hard link** there is let through: it is a name in the right place. A copy of the program under another name is not confined at all. The label of 20.4 knows neither of these gaps. F-L41 in a sentence.
- **Mistakes that look like others** (tried): `/etc/apparmor.d/station-files at line 11: syntax error, unexpected TOK_MODE`: the comma. Without the rule for the network the service falls into `Restart=` again and again, `denied_mask="create"`. `r` without the directory `readings/` is enough to open a file, not to list it.
- **Task.** `station-files` hands out readings and nothing else, now and after a restart. **Check:** the service is active; the process's label (`/proc/PID/attr/current`) is a profile in `enforce`; a reading comes; `/etc/passwd`, `/etc/hostname`, `/proc/self/environ` and `/etc/station/station.conf` do not, on several spellings of the path; the profile is in `/etc/apparmor.d` and not in `disable/`; the script is unchanged (the task says so: the maker's next version comes by itself). **Mistakes:** still `complain`; loaded and not restarted; `/var/lib/station/** r` with `/etc/** r` out of `aa-logprof`; `file,`; the network rule missing; the profile only loaded from another directory and so gone after a restart.
- **`# after:`** nothing from 20.1. Leaves nothing.
- **On Fedora and RHEL** callout: no AppArmor there, 20.4.
- **`man`:** `apparmor.d`, `aa-status`, `aa-logprof`.

## 20.4 SELinux: labels, types and denials (`selinux`, article, 12 min)

Written in the main thread. Real output from Fedora 45's own policy (F-L72): `matchpathcon`, `sesearch`, `seinfo`, `audit2why`; the denial of Dan Walsh's post (F-L71).

Outline: a web page that is there, with mode 644, and `403 Forbidden`; the label it brought along from the home directory with `mv` / the two halves of a label that matter, `httpd_t` and `httpd_sys_content_t` / the policy is a list of what is allowed, and everything else is not: the four rules that `sesearch` prints / where labels come from: the path, once, and then they stay with the inode: `mv` against `cp`, `restorecon`, `semanage fcontext` / a port has one too: 8081 / a boolean / reading a denial from left to right / permissive, enforcing, and `setenforce 0` as a diagnosis and not as a cure / against AppArmor: a table / `runc`, 2019 / Android / history: the NSA, 22 December 2000, Torvalds and LSM (F-L40) / which to learn: the one your distribution has.

## 20.5 Auditing with auditd (`auditd`, lab, 13 min)

- **Opens on** 14.2's gap: somebody was in for a second, and nobody could say what they did. Or closer: this morning `gale_kn` in `/etc/station/station.conf` was 40 instead of 34 for an hour. Four people have `sudo` or know someone who has. Who was it? The journal has `sudo` lines, and `sudo -i` or `sudo su` ends there.
- **Who, in the sense of the kernel:** `/proc/self/loginuid`, set once by `pam_loginuid` (20.2) and then not changed by `su` or `sudo` (tried). `auid` in the records.
- **Switch it on:** `sudo systemctl enable --now auditd`. `sudo auditctl -s`, `-l`: `No rules`. Without rules it records logins and `sudo`, not much more.
- **A rule** (tried): `sudo auditctl -w /etc/station -p wa -k station-config`. `w` write, `a` attributes. It prints `Old style watch rules are slower`; the long form is `-a always,exit -F arch=b32 -F dir=/etc/station -F perm=wa -F key=station-config` (`b64` on a 64-bit machine, and both for old programs). Now change the threshold with `sudo`, by hand.
- **Read it** (tried): `sudo ausearch -k station-config -i`: one event, five or six records with the same number, `SYSCALL`, `CWD`, `PATH`, `PROCTITLE`. `<CommandParts>` or a small interactive on one real event: `auid=learner uid=root`, `comm=sed`, `syscall=rename success=yes`. Raw, `proctitle` is hexadecimal. Then the friendly form, which few people know: `sudo ausearch -k station-config --format text`: `learner, acting as root, successfully renamed /etc/station/sedfmur4o to /etc/station/station.conf using /usr/bin/sed`. `sed -i` never writes into the file: it makes a new one (3.3). A watch on the file alone still catches that; a watch on the directory also has the new name.
- **What it does not see: the best part** (tried). The learner tries as themselves, without `sudo`: `echo x >> /etc/station/station.conf`: `Permission denied`. `ausearch`: nothing. Then `bash -c 'echo y >> …'`: recorded, `learner unsuccessfully opened-file`. Why? Their login shell was running before auditing was switched on, and the kernel only marks processes that begin afterwards. So: `enable`, and start the machine once or at least log in anew; on servers that must have it from the first process on, `audit=1` on the kernel's command line (19.2).
- **For good:** `/etc/audit/rules.d/*.rules`, `sudo augenrules --load`, `/etc/audit/audit.rules` is made from them (says so at its top). An error in one line leaves out the rest (tried: `There was an error in line 8`, and rules above it are in). A rule on a path that does not exist is taken without a word (tried: `/etc/statoin`): test every rule with an event of your own.
- **What to watch, what not.** Good: files that change twice a year; `-F exit=-EACCES -F auid>=1000` for refusals (tried with `/etc/shadow`: `learner, acting as station, unsuccessfully opened-file`); `execve` with `euid=0` and an `auid` for what people do as root (tried: `sudo sh -c '…'` gives a record for `sh` and for each program in it, none for `cd`: a builtin). Bad: everything. **Tried:** a rule for every `openat` and `statx`: `find /` takes 70 s instead of 2, and 36 MB of log are written in four minutes. Five files of 8 MB is all there is (`max_log_file`, `num_logs` in `auditd.conf`), then the oldest goes: the one event you wanted is pushed out by the noise. Predict which of the two is worse.
- **Whom can you trust?** Root can stop the service and empty the file. `auditctl -e 2` locks the rules until the next start (tried: `Operation not permitted` even for root; the service can still be stopped, and starts again). Against somebody who is root for longer only one thing helps: the log goes to another machine at once. A sentence, no exercise. **Do not let the learner type `-e 2` before the task is done**; put it in a `<Reveal>` with that warning.
- **Side effect** (tried): while `auditd` runs, the denials of AppArmor (20.3) go to `/var/log/audit/audit.log` and not to the journal. `sudo grep DENIED /var/log/audit/audit.log`; `ausearch -m AVC` does not find them on Debian. Tell it here, because the next search for a denial would end in an empty journal.
- **Task.** From now on it is written down who changes something in `/etc/station`, under the key `station-config`, also after a restart; and there is one event of the learner's own to prove it. **Check:** `auditd` active and enabled; the rule loaded and in `/etc/audit/rules.d/`, with the right key and with `w` and `a`; `ausearch -k` has a successful change by `auid` 1000 to a file in there after the rule was loaded; `station.conf` still passes `station-api --check` and has `gale_kn = 34`. **Mistakes:** rule only with `auditctl`; only the file, not the directory (accept it? a new file beside it would go unseen: no, and say so); `-p r`; another key; the rule in `rules.d` but not loaded; service started and not enabled; a typing error in the path.
- **`man`:** `auditctl`, `audit.rules`, `ausearch`.
- **Ends on** chapter 21: this chapter took rights away from programs. The next one takes away their view.

---

## station-files

```python
#!/usr/bin/python3
"""Hands out the files of readings: GET /2026-12-08.csv"""
import socket

ROOT = "/var/lib/station/readings"
server = socket.create_server(("127.0.0.1", 8081), reuse_port=True)
while True:
    client, _ = server.accept()
    with client:
        path = client.recv(4096).decode().split(" ")[1]
        try:
            with open(ROOT + path, "rb") as file:
                body, status = file.read(), "200 OK"
        except OSError as error:
            body, status = f"{error}\n".encode(), "404 Not Found"
        client.sendall(f"HTTP/1.0 {status}\r\nContent-Length: {len(body)}\r\n\r\n".encode() + body)
```

It needs one to three seconds before it listens. The unit: `User=station`, `Restart=on-failure`. The profile that worked:

```text
abi <abi/4.0>,
include <tunables/global>

profile station-files /usr/local/bin/station-files {
  include <abstractions/base>
  include <abstractions/python>

  /usr/local/bin/station-files r,
  /usr/bin/python3.13 ix,

  network inet stream,

  /var/lib/station/readings/*.csv r,
}
```

One harmless denial stays: Python wants to list `/usr/local/bin/`, the directory of the script. Give it `r` or let it be, and say which.
