# Chapter 15: Backups and recovery

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Briefs for the five items of `backups`. Read with [linux-item.md](../../../authoring/linux-item.md),
[linux-lab.md](../../../authoring/linux-lab.md), [facts.md](../facts.md) and the finished lessons 8.4, 8.6, 10.1, 12.5 and 14.2. Titles,
summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** They found that ten nights of backups were empty files (8.4), wrote a job that notices and keeps seven (10.1),
moved old readings to a volume of their own (10.6), copied readings to desk with rsync (12.5), and closed the server (chapter 14). They
know owners, ACLs, links, inodes, timers, `OnFailure=` if 8.3 has it, and keys limited to one command by name.

**The thread.** Everything gull has is still on gull: the backups lie on the disk they are meant to save. 15.1 tells of others who
thought they had backups. 15.2 makes archives and snapshots and learns what they lose; 15.3 sends them, encrypted, to another machine;
15.4 loses things and brings them back; 15.5 has it done every night and makes sure that silence is not mistaken for success.

**The machines.** gull and desk. desk has about 470 MB free and stands for "another place": say once that a cupboard in the same room is
not another place, and where a real second copy would be. On gull `/srv/archive` is a volume of its own.

**Times** (tried): `apt install restic` 16 s, `restic init` 11 s (it measures how much work the password check may cost), first backup
of 31 MB 25 s, every later one 4 s, `snapshots` 3 s, `check` 8 s, `check --read-data` 26 s, restore of one file 2 s. Say beforehand what
takes longer than five.

**Lessons build on each other:**

| Item | `# after:` | Leaves (`leaves.sh`) |
|---|---|---|
| 15.2 | networking/dns | `/srv/team/alarm.txt` (amara's, 640, ACL `user:learner:r--`, `group::---`) and `/srv/team/on-call.txt`; no archive, no snapshots |
| 15.3 | networking/dns, ssh/ssh-basics, backups/tar-and-rsync | restic installed; account `backup-gull` on desk, sftp only; repository `/srv/backup/gull` there with two snapshots; `/root/restic.env`, `/root/restic.pass` |
| 15.4 | networking/dns, ssh/ssh-basics, backups/tar-and-rsync, backups/restic | nothing |
| 15.5 | networking/dns, ssh/ssh-basics, backups/tar-and-rsync, backups/restic | `station-backup.service` and `.timer`, `report-failure@.service` |

15.3's `leaves.sh` has to be quick, because two lessons and chapter 16 wait for it: `config` and `keys/` of a repository made once and
kept in the item's `lab/` folder save the eleven seconds of `init`; `--compression off` for the first backup if it helps. Aim for under
25 s in all.

Everything marked (tried) was tried on 27 December 2026. Print it again for the lesson.

---

## 15.1 Backups that failed (`backup-failures`, article, 13 min)

An article: no lab folder, no machine. Models as for 14.1. About 2,200 words. Quotations only from
`docs/curriculum/linux/excerpts/backup-failures.txt` (`pnpm check:quotes backup-failures`). Facts F-A21, F-A22, F-A97 to F-A101.

**The question it answers.** All of these had backups. What did they not have?

1. **Open on GitLab, 31 January 2017**, near midnight: a tired engineer, two windows, one `rm` (F-A21). Five ways of backing up, and none of them had worked: go through them one by one as a table: what it was meant to do, what it had done. The mails that nobody received, because the receiving server refused them. The copy that saved them was made by hand, by chance, six hours before.
2. **The way back** (F-A98): eighteen hours, because the disks of the staging machine were slow. A backup has a speed. Two numbers every administrator should be able to say of their system: how much work can be lost, and how long the way back takes (name them RPO and RTO once). "There was no ownership": whose task was it?
3. **What was good about it:** they wrote it all down in public, with the name of no culprit. Compare with how one talks about such things at home.
4. **Toy Story 2** (F-A22), told as "according to the people who were there": the same thing, twenty years before, and a copy at home of somebody who had a small child. Careful with the details.
5. **Same place, same fate:** Strasbourg (F-A99), Daejeon (F-A101; no figure for the loss). Same building, same battery room.
6. **Same key, same fate:** Code Spaces (F-A100). An attacker deletes the backups first. "Apparently controllable from the same panel." It ended a company. Ransomware works like this: say so in one sentence, without numbers.
7. **An interactive in the item's folder:** a small set of data with its copies (same disk, second disk, desk, elsewhere), and six events: a deleted file noticed the same day; one noticed after three weeks; the disk dies; the house burns; somebody has root on gull; the job has failed for ten nights. The reader builds an arrangement and sees which events it survives. RAID (10.7) is one of the choices, and survives one of the six.
8. **The rule** (F-A97): three copies, two kinds of medium, one elsewhere; where it comes from. What it leaves out: tried, watched, and out of the reach of whoever has your keys.
9. **gull, by this measure:** seven archives on the disk that they save; a mirror on desk that repeats every mistake within a day. Three questions to take along: can you restore, how do you know that last night worked, who could delete it all?

## 15.2 Backups with tar and rsync (`tar-and-rsync`, lab, 15 min)

- **Opens on** a restore that went wrong without a message: as the learner, `tar -xf` of a backup of `/etc` (tried): `hostname` and `passwd` belong to learner now. The files are all there; the machine would not work with them.
- **What a file is besides its bytes:** owner, group, mode, times, links, ACLs, extended attributes. A table to fill: which of them survives `cp`, `cp -a`, `tar`, `tar --acls --xattrs`, `rsync -a`, `rsync -aAX`. Tried: a plain tar loses the ACL that 5.x set on a file (`user:pat:r--`) and says nothing.
- **tar,** older than most of what is on this machine (F-A24), made for tape: no index at the front, so listing reads all of it. Look into one (tried): `tar -cf t.tar /etc/hostname`; `od -c t.tar | head`: 512 bytes of name, mode, owner in octal, the file, zeros. `Removing leading '/'`: why that is a kindness. `-C`, `-p`, `--numeric-owner` (tried: user 1001 may be somebody else on the machine you restore to).
- **Check it:** `gzip -t`, `tar -tzf`, `tar -df` compares with the disk (tried: `etc/motd: Mod time differs`). A truncated archive (tried): `Unexpected EOF`, and everything before the cut is still there. Exit status 1: "file changed as we read it" (tried), 2: an error (10.1).
- **Which compression** (tried, `/etc`): gzip 1.0 s, 450 kB; xz 4.1 s, 388 kB; `zstd` is not installed. Time or space.
- **Only what is new:** `--listed-incremental` (tried: 31 MB, then 10 kB). The price: to restore Thursday you need Monday, Tuesday, Wednesday and Thursday. In a `<Reveal>`.
- **Snapshots with hard links** (tried): `rsync -aAX --delete --link-dest=../2027-01-04 /var/lib/station/ 2027-01-05/`: the first 31 MB, the second 8 kB, and each directory looks complete. How? 3.3's link count: `stat -c '%i %h'` shows the same inode three times. Predict what `du -sh a b` says for both together. Delete the oldest: nothing else is lost. An interactive in the item's folder, or `<InodeView>` on two snapshot directories.
- **Its weak point:** a file that is written *in place* changes in all snapshots at once, because it is one file. rsync writes a new one and renames it: safe; an editor on a snapshot: not. Make them read-only to others.
- **What to back up.** `/etc`, `/var/lib/station`, `/srv/team`, `/home`, `/usr/local`, the crontabs, and **a list of the packages** (`apt-mark showmanual`), not the packages. What not: `/proc`, `/sys`, caches, what a package brings back. A sorting exercise with ten paths.
- **Task.** On `/srv/archive/backup/`: one archive of `/etc` and `/srv/team` with ACLs, readable by root alone (why? `shadow` is in it), and `snapshots/` with two dated snapshots of `/var/lib/station` that share what is the same. **Check:** `tar -tvf --numeric-owner` for owner and mode of a few, restores `/srv/team` into a temporary directory and compares ACLs, archive 600, both snapshots complete against the source, the same inode for a file that did not change, different ones for today's. **Mistakes:** made as learner, half of it missing with `Permission denied`; no `--acls`; archive 644; second snapshot a full copy; snapshot of the *parent* (12.5's slash); snapshots made with `cp -al` and then changed in place.
- **Ends on:** all this lies on gull still.

## 15.3 Encrypted, deduplicated backups with restic (`restic`, lab, 15 min)

- **Opens on** 14.2: whoever has gull has its backups. And desk should not be able to read `shadow`. Two wishes: the other place need not be trusted to read, and gull need not be trusted to keep.
- **What restic does** (F-A102): cuts files into pieces where their content says so, names each after its SHA-256, stores each once, encrypted before it leaves. **Interactive in the item's folder:** a file as a strip of pieces; put a byte in at the front (fixed cuts: everything is new; cuts by content: one piece), copy the file under another name, delete a snapshot: which pieces are stored, which go? 12.5 has the related one for rsync: another question, so do not repeat it.
- **The place on desk** (tried): an account `backup-gull`, home and repository 700, one key of gull's root in `authorized_keys` with `restrict,command="internal-sftp"`. Try `ssh desk id` with it: `This service allows sftp connections only.` The two commands on desk need `sudo` there. Why does gull push and not desk pull? Both are defensible: who has the key to whom?
- **`restic init`** with `RESTIC_REPOSITORY`, `RESTIC_PASSWORD_FILE` in `/root/restic.env` (tried; use `set -a`). `openssl rand -base64 24`. Read what it says: `Losing your password means that your data is irrecoverably lost.` So the password must be somewhere that is not gull. Where? Paper is a good answer.
- **Backup, twice** (tried): `Added to the repository: 32.090 MiB (19.823 MiB stored)`, then `178 KiB`. `snapshots`, `ls latest`, `diff`, `stats` in two modes (tried: three snapshots, 95 MB to restore, 20 MB stored).
- **What does desk see?** `find`, `file`: names made of hashes, nothing readable, not even the names of the files. `keys/` has the salt and the scrypt numbers, not the password.
- **A lock left behind** (tried): `restic ls latest | head` ends restic with SIGPIPE and leaves a lock: `repository is already locked by PID 853`. `restic unlock`, after looking whether that process is still alive. Real life has this once a month.
- **Forget** by a policy: `restic forget --keep-daily 7 --keep-weekly 4 --keep-monthly 6 --prune`, first with `--dry-run` (tried). Let the learner predict which of a list of dates remain; a calendar as an interactive only if there is time. `forget` removes the entry, `prune` the pieces.
- **Is it whole?** Have somebody flip one byte in the largest file under `data/` on desk (tried): `restic check` says `no errors were found`, `restic check --read-data` finds it after 26 s and names the pack. What the first one checks and what it does not. `--read-data-subset=1/7` every night. **Undo the damage** in the lesson (keep the byte).
- **What it does not protect from** (F-A102, F-A100): gull's root can delete everything on desk. sftp cannot forbid it. What can: storage that only adds (restic's rest-server with `--append-only`, object lock), a second copy that desk makes for itself, with a timer of its own. The task has the simplest one: a nightly copy on desk that `backup-gull` cannot touch? Leave it for the text; do not build it.
- **Task.** As in the leaves: two snapshots with `/etc`, `/var/lib/station`, `/srv/team`; password and settings readable by root alone; the account on desk can do sftp and nothing else. **Check:** from gull as root `restic snapshots --json`, `restic check`, modes; on desk `ssh` with the key and a command is refused, no `shadow`-like text in the repository. **Mistakes:** the password on the command line, so that it stands in `ps` and in the history; the repository on gull itself; root's key of desk in use, or the learner's; `/etc` forgotten; the password file 644; the key without `restrict`.

## 15.4 Restoring files, directories and settings (`restore`, lab, 15 min)

- **`setup.sh`**, once, announced in the text ("an ordinary bad day"): `/etc/station/station.conf` is gone and `station-api` is down; `/srv/team` was removed; one readings file was overwritten with the same number of zeros; and yesterday somebody changed `/etc/nginx/sites-available/station` so that the page is broken *in the latest snapshot as well*. Checksums, owners, modes and ACLs of all of it are kept for the check. Two snapshots exist: before and after that change.
- **Opens on** the first question of a restore, which is not "how" but "what is missing, since when, and what must not be overwritten?". Look before touching: `systemctl --failed`, `restic diff`, the page.
- **One file:** `restic find station.conf`, `restic ls`, `restic restore latest --target /tmp/r --include /etc/station/station.conf` (tried: 2 s). Never straight to `/`: first beside it, `diff`, then `cp -a`. Why `-a`? 15.2. `restic dump` for a look at one file, (tried).
- **A directory with everything on it:** `/srv/team`: setgid, sticky, group `devs`, an ACL. `ls -ld` and `getfacl` against the backup.
- **Damage that no name shows:** a file of zeros with the right size and date. How would you have found it? `restic diff`, `sha256sum` against the backup, `gzip -t`; `rsync -c` (12.5). And the last snapshot might have it already: which is the last good one? Go back day by day.
- **Settings:** the site file: `restic diff A B` shows `M /etc/nginx/sites-available/station`; the one from the older snapshot is right. Restoring the newest is the trap.
- **The rules,** drawn from what has just happened: restore beside, compare, then move; note what you overwrite; the newest is not always the right one; test the service, not the file.
- **How long would all of it take?** Restore everything into a directory on `/srv/archive` and time it: the number for 15.1's question.
- **Task.** All four are back with content, owner, mode and ACL as they were, services run, the page shows the wind. **Check** compares with what `setup.sh` kept. **Mistakes:** all of `/etc` restored over the running one (what has been changed since is lost: `setup.sh` has made one good change after the last snapshot, a line in `/etc/station/station.conf.d`-like place or a new user, and it must survive); owner learner or root; ACL lost; the broken site from the latest snapshot; the zeros still there.

## 15.5 Scheduled backups that report failure (`scheduled-backups`, lab, 15 min)

- **Opens on** the mails that nobody received (15.1), and on gull's own ten nights. "No news is good news" is the bug.
- **The service** (tried, 5.6 s): `Type=oneshot`, `EnvironmentFile=/root/restic.env`, `CacheDirectory=restic`, two `ExecStart=`: backup, then forget with prune; the second runs only if the first succeeded. Which of 8.5's limits fit a program that must read everything? `ProtectSystem=strict`, `PrivateTmp`, not a user of its own (`CAP_DAC_READ_SEARCH` in a `<Reveal>`).
- **The timer** (8.6): at night, `RandomizedDelaySec=`, `Persistent=true`, not at 00:05 when the archive job runs.
- **When it fails:** `OnFailure=report-failure@%n.service` (tried): a template unit that writes date, unit and the last lines of its log where somebody looks. Where is that? In this lab a file `/srv/team/failures.txt` and a line in `/etc/motd.d/`, so that everybody who logs in sees it; in real life a message to a chat or a pager, with `curl`. Try it (tried): stop ssh on desk, start the service.
- **When it hangs** (tried): desk off the network: 2 minutes 11 seconds until SSH gives up. `ConnectTimeout 15` in `/root/.ssh/config`, `TimeoutStartSec=` as the last resort: without it a oneshot unit may wait for ever, and nothing has failed.
- **When it does not even start:** a timer switched off, a machine switched off, a report that itself fails. No message comes, and `OnFailure=` is silent too. So turn it round: look for the *success*. A second check from another machine: "is the newest snapshot younger than 26 hours?", on desk, by a timer of desk's own: `find /srv/backup/gull/snapshots -mmin -1560 | grep -q .` as root there. This is a dead man's switch. The heart of the lesson.
- **Data that is being written.** The collector appends every ten seconds: a copy may end in half a line. For lines of text: harmless, cut the last. For a database: worthless. Ways: ask the program (a dump), stop it for a second, or a snapshot of the volume (10.6; `modprobe dm-snapshot` works, tried). Say which fits what; the task uses none.
- **Task.** Every night a backup by timer, which fails loudly and within a minute when desk is away; old snapshots go by the policy; on desk a check of its own that reports a backup that is missing. **Check**, announced: starts the service (success, a new snapshot), then with desk's `sshd` stopped (failure reported within a minute, by content of the report file), then on desk sets the snapshots' times back three days for one run of the learner's check. Put everything right again. **Mistakes:** `ExecStart=-` or `|| true`, so nothing ever fails; `;` between the commands in a shell line; report unit without the name of what failed; prune before backup; timer not enabled, or the service enabled in its place; the check on desk that looks at the repository's directory time, which every read changes.
- **`leaves.sh`**: as in the table.
