# Chapter 8: Services with systemd

Briefs for the seven items of `systemd`. Read with [linux-item.md](../../../authoring/linux-item.md), [linux-lab.md](../../../authoring/linux-lab.md),
[facts.md](../facts.md) and the finished lessons of chapters 6 and 7. Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Processes, signals, exit statuses, `SIGHUP` as "read your settings again" (6.1, 6.2), why a program started
from a login dies with it (6.3), `ps`, `/proc` (6.x), owners and modes and what root is (5.x), scripts and the environment of cron (7.x).

**The thread.** Two programs keep the station alive, and nobody looks after them: pat's crontab starts them once, when the machine
starts. This chapter gives them somebody who does. 8.1 finds out who starts everything else on gull; 8.3 writes two units; 8.4 reads
what they and the backup job have been saying; 8.5 takes away what they do not need; 8.6 moves the nightly work from cron to timers;
8.7 makes sure that "00:05" means the right moment. 8.2 is the history, to be read at any time.

Tried on the machine in December 2026 and true there: everything marked (tried).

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
