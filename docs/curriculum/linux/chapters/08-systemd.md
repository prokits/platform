# Chapter 8: Services with systemd

Briefs for the seven items of `systemd`. Read with [linux-item.md](../../../authoring/linux-item.md), [linux-lab.md](../../../authoring/linux-lab.md),
[facts.md](../facts.md) and the finished lessons of chapters 6 and 7. Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Processes, signals, exit statuses, `SIGHUP` as "read your settings again" (6.1, 6.2), why a program started
from a login dies with it (6.3), `ps`, `/proc` (6.x), owners and modes and what root is (5.x), scripts and the environment of cron (7.x).

**The thread.** Two programs keep the station alive, and nobody looks after them: pat's crontab starts them once, when the machine
starts. This chapter gives them somebody who does. 8.1 finds out who starts everything else on gull; 8.3 writes two units; 8.4 reads
what they and the backup job have been saying; 8.5 takes away what they do not need; 8.6 moves the nightly work from cron to timers;
8.7 makes sure that "00:05" means the right moment. 8.2 is the history, to be read at any time.

**The machine.** From here on lessons run on the later state of gull: 5 January 2027, 09:00, a week after chapter 7
(`node … lab/session.mjs --lab=systemd/…` and `lab/test.mjs` choose it by themselves; `--admin` without a lesson). A week of history
is in its journal. The station still hangs from pat's crontab.

**Lessons build on each other** (linux-lab.md, section 3). 8.3, 8.4, 8.5 and 8.6 each have a `leaves.sh`, and the lessons after them
name it in `# after:`. The names are fixed, so that they fit: units `station-collect.service`, `station-api.service`,
`station-archive.service` and `.timer` in `/etc/systemd/system`; the account `station`; drop-ins `sandbox.conf` (8.5) and
`/etc/systemd/journald.conf.d/size.conf` (8.4). A `leaves.sh` accepts the learner's own work wherever it does the job.

Tried on the machine in December 2026 and true there: everything marked (tried). Print it again on the later machine for the lesson:
times and numbers differ.

## 8.1 Units, targets and systemctl (`units-and-targets`, lesson, 15 min)

No task and no `lab/` folder. Two or three `<MachineAnswer>`s would need a `checks.sh` with answers only: worth it.

- **Opens on** an odd answer. `systemctl status station-api`: `Unit station-api.service could not be found.` But it answers on port 8080. `systemctl status cron` has it (tried): the API, the collector and both of their shells stand in cron's own control group. For systemd the whole weather station is a part of cron.
- **What follows from that** (tried): `sudo pkill station-collect`, and then `systemctl is-active cron` says `active` and `systemctl --failed` lists nothing. Everything is well, says the machine, and nothing is measured. `sudo reboot` brings the collector back, or start it again as in 6.3; say which. This is the reason for the chapter.
- **`systemctl status` line by line**, on `ssh`: loaded from which file, enabled or not and the preset, active since when, main PID, tasks, memory, the control group, the last lines of its log. `<CommandParts>` for the `Loaded:` line. Without sudo, the log lines are missing, with a hint: 8.4 comes back to it.
- **A unit is a file.** `systemctl cat ssh`: three sections. Two directories: `/usr/lib/systemd/system` belongs to the packages, `/etc/systemd/system` to you and wins. Eleven types; the ones on gull that count: service, socket, target, timer, mount, slice. `systemctl list-units --type=…`. Some are made while the machine starts: `/run/systemd/generator` holds `-.mount`, written from `/etc/fstab` (tried).
- **Two questions that are easily mixed: what pulls it in, and what comes first.** The experiment (tried; units `a.service` and `b.service` in `/run/systemd/system`, which is gone after a restart; `a` is a oneshot with `sleep 3`):

  | b.service has | `systemctl start b` |
  |---|---|
  | `Wants=a.service` | both start at the same moment; b is finished three seconds before a |
  | `Wants=` and `After=a.service` | a, and when it has finished, b |
  | `After=a.service` alone | only b; a is never started |

  Predict each before it runs, with `journalctl -u a -u b -o short-precise`. Then `Requires=` (if a fails, b does not start, but only together with `After=`), `BindsTo=`, `Conflicts=`; `After=` also turns the order round when the machine shuts down. This is the sentence of Poettering's that 8.2 quotes, put into practice.
- **`<UnitGraph gate />`** on `ssh.service` or `cron.service`: the same two views on the real units.
- **Targets** are units that do nothing but pull others in: a name for a state. `multi-user.target.wants/` is a directory of links; `systemctl enable` makes a link there and nothing else, and `disable` removes it and leaves the service running (tried; do it with `cron`, or read it from `ls -l`, not with `ssh`, whose output is full of the old scripts). `WantedBy=` in `[Install]` is read by `enable` alone. `get-default`: `graphical.target`, on a server without a screen (tried); it pulls in `multi-user.target` and there is no more to it.
- **Four words that people mix:** `start` and `enable`, `stop` and `disable`; `enable --now`. Then `mask`: a link to `/dev/null`, and nobody can start it (tried with `sysstat`): for a service that something else keeps pulling in.
- **For scripts:** the exit status of `systemctl status`: 0 running, 3 not running, 4 no such unit; `start` of an unknown one 5 (tried). `is-active --quiet`.
- **What the start cost:** `systemd-analyze` and `critical-chain` (tried: on this machine the kernel takes longer than most servers do altogether; `apparmor` holds up the network, the network holds up ssh). `blame` counts what ran at the same time twice: read the chain. A `<Reveal>`.
- **Ends on** `systemctl list-units --type=service | grep station`: nothing. Next, 8.3.


## 8.2 From init scripts to systemd (`init-to-systemd`, article, 14 min)

An article: no steps, no checks, no lab folder, and it needs no machine. Models: `content/unix-history/linux-1991/` and
`content/unix-history/sco-and-linux-in-business/` (structure, `<DocumentPage>`, `<DocumentFile>`, quotes, `<Sources>`), and
guidelines section 3.3. About 2,300 words of text. Quotations only from `docs/curriculum/linux/excerpts/init-to-systemd.txt`;
`pnpm check:quotes init-to-systemd` compares them. Facts F-A39 to F-A45, F-A06, F-D08, F-D11.

**The question it answers.** Why is PID 1 on this machine a program of the size of systemd, and why were people ready to leave Debian
over it? The reader should come away able to say what an init has to do, what the scripts were good at and where they failed, which of
those failures systemd's design answers, and what its critics object to. Both sides get their best argument, not their loudest.

1. **Open on a document: the whole of `/etc/rc` of the Seventh Edition, 1979** (it is in the excerpts). It is short enough to read: a notice for the lawyers, mount, tidy up, `update`, the date, `cron`. Mark two lines. This is a complete start-up, and every reader of chapters 1 to 7 can read it.
2. **What PID 1 did besides.** `init.c` of 1979: `runcom()` runs the script once and waits for it to end; `multiple()` waits for any child for ever and makes a new one for the terminal it belonged to. Show `multiple()` with marks. The First Edition did it in assembly, under the comment "wait for process to die". So from the first year there was supervision, but for logins. A daemon started from `rc` had none. Say which half survived in Linux until 2010: the learner has met it on gull in 6.1.
3. **States and directories.** System III, June 1980: `inittab` and a `case` in `rc`. System V makes a directory of scripts for each state, runlevels, `S` and `K` with numbers. gull still has them: `ls /etc/rc2.d` (F-A45). What was good about it, honestly: plain files, readable, any shell programmer could mend it.
4. **The same service twice** (F-A45): `/etc/init.d/cron`, 92 lines, beside `cron.service`, 15 lines, whole. Not to laugh at the script: go through what the 92 lines do that every such script had to do again (find out whether it runs, keep a PID in a file, start, stop, restart, report) and what goes wrong with each. The PID file is the good example: the number in it may belong to somebody else by now. This is the technical heart of the article; give it room. An interactive or a figure that puts the lines of the two files side by side by task would serve better than two long listings; decide which, and build it in the item's folder.
5. **Daemons that escape.** A daemon forks twice so that it belongs to nobody (6.3, 6.4: the learner knows `setsid` and orphans), and then nobody can say which processes belong to a service. The answer that the kernel had since: control groups. A small drawing would help here.
6. **Three attempts.** launchd at Apple in 2005 (the sockets first), Upstart in 2006 (events), and "Rethinking PID 1" on 30 April 2010. Quote its argument in its own words: start less, start more in parallel, "grep at least 77 times", cgroups. His objection to Upstart in his own words as well: it is about the direction in which dependencies point, and 8.1 needs exactly that. The portrait: `/media/linux/systemd/init-to-systemd/lennart-poettering-2012.webp`, 1200 by 800, "Lennart Poettering in 2012. Photograph by Harald Hoyer, CC BY-SA 3.0.", credit <https://commons.wikimedia.org/wiki/File:Lennart_Poettering_2012.jpg>.
7. **How it won, and what it cost.** Fedora 2011, Arch 2012, Debian's committee on 11 February 2014 (its one sentence as a document), the resignations, Ubuntu "after the debate", Debian 8 in April 2015, Devuan, the vote of 2019 (F-A43). The objections, each put fairly: it is much more than an init (udev, logins, logs); programs came to need it (GNOME and logind); logs in a binary format; it runs only on Linux. And what is a matter of fact and what is a matter of taste in each.
8. **Without it.** Alpine, Void, Slackware (F-A44). One sentence on containers: usually there is no init in them at all (the containers chapter comes back to PID 1).
9. **End at the prompt.** `systemctl` is what the old names call today: `telinit` is a link to it, `runlevel3.target` is a link to `multi-user.target` (F-A45). Three lines to try, and on to `<See item="systemd/units-and-targets" />` and `<See item="systemd/writing-a-service" />`.

Do not write: that sysvinit started things strictly one after another everywhere (Debian started scripts in parallel before systemd);
that systemd is one enormous program (it is many; PID 1 is one of them); that everybody was happy in the end. No numbers of votes on the
technical committee: the facts file does not have them.

## 8.3 Writing a service unit (`writing-a-service`, lab, 15 min)

- **`setup.sh`**: nothing, or only `# after:` nothing. The machine as saved is the start: pat's crontab with two `@reboot` lines and the archive line; readings owned by pat; `/dev/ttyS1` is `root:dialout`, 660. The two programs' manual pages say how they take their settings, `HUP` and exit statuses: `station-collect(8)`, `station-api(8)`.
- **Opens on** the shortest unit that works: five lines (Description, ExecStart, WantedBy), `daemon-reload`, `start` (tried: running, as root, the message "started, device /dev/ttyS1" in the log at once). First pat's collector must go, or every reading stands in the file twice (6.3): stop the old one, and take its line out of the crontab with `sudo crontab -u pat -e`.
- **Not as root.** Its own account: `useradd --system --shell /usr/sbin/nologin …`, why no login shell, no home, and an id under 1000. Then three failures, one after the other, each read from `systemctl status` and not from memory (all tried):
  1. `User=station` and `restart`: `Warning: The unit file … changed on disk. Run 'systemctl daemon-reload'`. systemd works from what it has read.
  2. after the reload: `open /dev/ttyS1: Permission denied`, `status=1/FAILURE`. `SupplementaryGroups=dialout` (5.1 has the group).
  3. then `active (running)`, green, and in the log `cannot write …/2027-01-05.csv: Permission denied`: running is not the same as working. `chown -R station:station` on the readings.
  This is the heart of the lesson. Let the learner predict what `status` will say at 3.
- **Restart.** `kill -9` without it: `failed (Result: signal)`, and it stays so. `Restart=on-failure`, `RestartSec=2`: back after two seconds, "restart counter is at 1" (tried). A plain `kill` does not bring it back (tried): it ended in order, and `on-failure` believes it. `always` against `on-failure`; for a service that nobody but systemd should stop, `always`. When it can never work (settings file missing) with `RestartSec=0`: `Start request repeated too quickly` after five tries in ten seconds (tried), `systemctl reset-failed`. Let the learner see one of these at most; the rest as a table.
- **`ExecStart` is not a command line for a shell** (tried): with `> /tmp/x` in it, the program gets `>` as an argument; `$HOME` is empty; the path must be whole. `systemd-analyze verify FILE` finds `Unknown key 'Restrat'`, which systemd otherwise ignores with a line in the log.
- **`Type=`**: what "started" means. `simple`/`exec`, `notify` (sshd says when it is ready), `oneshot`, `forking` for the old daemons of 8.2 with their PID file. Four rows, each with a unit from gull that uses it.
- **`ExecReload=/bin/kill -HUP $MAINPID`** for the API: 6.2's signal gets a name, `systemctl reload station-api`. `After=network.target`: what it promises (the network is configured to come up, not that it works), and that the API on 127.0.0.1 does not need it. Do not copy it into every unit.
- **`systemctl edit`** and drop-ins: changes to a unit of a package go in `/etc/systemd/system/NAME.service.d/override.conf`, and an update does not undo them. `systemctl cat` shows both. `systemctl revert`.
- **Task.** Both programs are services of their own, start with the machine, run as `station`, come back after a crash; pat's `@reboot` lines are gone and readings arrive. **Check** by state: properties through `systemctl show` (works with any file or drop-in), the uid of the main process, a new reading within 25 s, one process of each, no `@reboot` line; announce, then kill the collector with KILL and see it back within 10 s. Mistakes: enabled but not started; started but not enabled; `User=pat`; no `Restart`; the readings still pat's (running, no new readings); the old collector still alive beside it.
- **Left over, and say so:** the third line of pat's crontab, the archive at 00:05, can no longer write now that the readings belong to `station`. 8.6 gives it a timer. End on `sudo reboot` and both of them `active` afterwards: that is the proof. A restart takes about a minute here.
- **`leaves.sh`**: account, ownership, both units, `@reboot` lines out, enabled and running.

## 8.5 Sandboxing a service (`service-sandboxing`, lab, 15 min)

- **`setup.sh`**: `# after: systemd/writing-a-service systemd/the-journal`.
- **Opens on** a question: what could somebody do who takes over the API, a program that listens on a port and answers strangers? As `station` (use `sudo -u station bash` or `systemd-run --uid=station --pty bash`): read every settings file under `/etc`, see every process, write to `/tmp`, delete all readings. It needs none of that but reading.
- **`systemd-analyze security`**: the table (tried: `station-api.service 9.2 UNSAFE`), then for one unit. What the number is: a list of weighted questions about the unit file. It knows nothing of the program; 9.6 for `cron` is not a finding. Say so before they chase a zero.
- **One option at a time, and look at what changed** (all tried with `systemd-run --wait --pipe -p User=station -p OPTION bash -c '…'`, a good way to try an option without a unit):
  - `ProtectSystem=strict`: `touch /var/lib/station/readings/t`: `Read-only file system`. Not "permission denied": 5.x's modes have nothing to do with it. `ReadWritePaths=` for the collector. `ProtectHome=yes`: `/home` is there, empty, mode 000. `PrivateTmp=yes`.
  - `PrivateDevices=yes`: 18 entries in `/dev` instead of 148. The collector needs its port: `DevicePolicy=closed` with `DeviceAllow=/dev/ttyS1 rw` in place of it.
  - `NoNewPrivileges=yes`: 5.3's setuid programs give nothing any more. `CapabilityBoundingSet=` (empty), `RestrictAddressFamilies=AF_INET`, `SystemCallFilter=@system-service`.
  - `PrivateNetwork=yes` for the collector, which never uses the network.
- **How it works,** and where to see it: these are the kernel's mount namespaces, capabilities and seccomp. `sudo nsenter -t PID -m ls -la /home /dev` looks at the machine with the service's eyes (tried); `/proc/PID/status` has `CapBnd: 0000000000000000`, `NoNewPrivs: 1`, `Seccomp: 2` (tried). Containers are made of the same parts: say it in one sentence with a forward `<See>`.
- **When it is too tight,** the program dies in odd ways: status `31/SYS`, `226/NAMESPACE`, or a plain error in its own words. Method: options in groups, restart, use the service, read the log. `SystemCallLog=` or `SystemCallErrorNumber=EPERM` while looking. Try one real case and show its log: for instance the API with `RestrictAddressFamilies=AF_UNIX`.
- **Limits.** `MemoryMax=`, `CPUQuota=`, `TasksMax=`: they are files in the control group (tried: `memory.max` 16777216, `cpu.max` `10000 100000`, `pids.max` 8). `<CgroupTree gate root="station-api.service" />`. What happens at the limit (tried): `systemd-run -p MemoryMax=20M` with a Python that takes 60 MB: `Memory cgroup out of memory: Killed process … (python3)` in the kernel's log, and the rest of the machine does not notice.
- **Task.** The API at 2.5 or lower and the collector at 4.0 or lower (find out what is sensible, with room for more than one route), the API answers, the collector still stores readings, both have a memory limit. **Check:** `systemd-analyze security --threshold=…` or the JSON output (`--json=short`), `/latest` through curl, a reading under 25 s old, `memory.max` not `max`. Mistakes: `PrivateDevices=yes` on the collector; `ProtectSystem=strict` on the collector without a path (running, no readings); `PrivateNetwork=yes` on the API (active, and nobody can reach it); options written and no restart; `[Unit]` instead of `[Service]`.
- **`leaves.sh`**: `sandbox.conf` for both.

## 8.6 Timers and cron (`timers-and-cron`, lab, 15 min)

- **`setup.sh`**: `# after: systemd/writing-a-service systemd/the-journal`. Pat's crontab still has the archive line. Make sure that it does (the learner may have taken it out in 8.3 already: then the lesson's task is a little shorter, and the check must not require that they removed it here).
- **Opens on** the archive that did not happen: since the readings changed hands, `station-collect --archive` as pat fails. Ask cron: `journalctl -t CRON` says `(pat) CMD (…)` and `(CRON) info (No MTA installed, discarding output)` (tried with a job of the learner's). cron sends errors by mail, and this machine has no mail: they are thrown away. That is why nobody noticed. (On the saved machine the job last ran at 00:05 today, when it still worked: run it by hand as pat to see the error, and be honest about it.)
- **cron, briefly and rightly.** Five fields; `/etc/crontab` with its sixth, `/etc/cron.d`, `/etc/cron.daily` through `run-parts`; `crontab -l`. Its history in one sentence (F-A07; Paul Vixie). Four traps, all tried: `PATH` is `/usr/bin:/bin`; there is no terminal and the shell is `sh`; `%` is a line end (`date +%F` runs as `date +`); day of month and day of week together mean "or". `run-parts` skips names with a dot. `MAILTO`, or `… 2>&1 | logger -t NAME`.
- **`/etc/cron.daily/logrotate`** begins with "skip in favour of systemd timer" (tried): both worlds live side by side, and the scripts know it.
- **A timer is two units.** `station-archive.service`: `Type=oneshot`, `User=station`, no `[Install]`. `station-archive.timer`: `OnCalendar=*-*-* 00:05:00`, `Persistent=true`, `WantedBy=timers.target`. Start the service by hand first: `systemctl start station-archive`, and its output is in the journal. Enable the timer, not the service. `systemctl list-timers` (tried: NEXT, LEFT, LAST, PASSED).
- **Calendar expressions** with `systemd-analyze calendar --iterations=3`: it answers instead of making you guess. `Mon..Fri 08:30`, `*:0/15`, and `Sun *-*-1..7 04:00`, the first Sunday of the month, which cron cannot say (tried). A small interactive in the item's folder is worth it if it asks the machine; a table is enough otherwise.
- **`Persistent=true`**: was the machine off at 00:05? A stamp file in `/var/lib/systemd/timers` knows (tried). cron does not catch up; anacron does, for days only. `OnBootSec=` and `OnUnitActiveSec=` for "so long after"; `RandomizedDelaySec=` and why a thousand machines should not all ask at midnight. `AccuracySec=` is a minute unless told otherwise: the job ran at 00:05:04 (tried).
- **Two runs at once:** a service that still runs is not started again; cron starts the second. 7.5's `flock` is cron's answer.
- **Hearing about a failure:** `OnFailure=tell@%n.service` in the unit (must be in a file; tried), with a template unit `tell@.service` that writes a file or, on a real server, sends a message. `<See item="systemd/writing-a-service" />` for the unit, and one sentence on templates and `%i`.
- **Which one?** A table by need. cron: one line, everywhere, in every manual. Timers: a log, a user, limits, dependencies, a missed run made up for.
- **Task.** The archive runs from a timer at 00:05 as `station`, a missed run is made up for, pat's crontab has no archive line. **Check:** timer enabled and active, next run at 00:05 UTC (`systemctl show -p NextElapseUSecRealtime`), `Persistent`, the service is a oneshot as `station` and succeeds when the check starts it (announce it; it is safe to run twice), crontab line gone. Mistakes: service enabled and no timer; timer enabled and not started; `OnCalendar=00:05` is right too (must pass); `OnCalendar=*:05` (every hour); the crontab line still there; `User=pat`.
- **`leaves.sh`**: both units, the timer enabled and started, the crontab line gone.
