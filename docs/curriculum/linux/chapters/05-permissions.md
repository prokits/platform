# Chapter 5: Users, groups and permissions

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Briefs for the six items of `permissions`. Read with [linux-lab.md](../../../authoring/linux-lab.md), [guidelines.md](../guidelines.md),
[facts.md](../facts.md) and the finished lessons of chapters 3 and 4. Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Chapters 1, 3 and 4: the tree, inodes ("the mode and the owner are in the inode"), descriptors,
redirection, pipes, grep, awk, an editor. They have typed `sudo` a few times on request. They have met three refusals:
`/dev/ttyS1` (3.4), the station's settings (3.5) and pat's home.

**The thread.** One question runs through the chapter: *the kernel said no; which rule said it?* Every lesson adds one part
of the answer: the bits (5.1), who may change them (5.2), root (5.3), where the names come from (5.4), the three extra bits
(5.5), and lists (5.6). The learner should end able to take any "Permission denied" apart in under a minute.

**The people on `gull`.** `learner` (uid 1000, in `sudo`), `pat` (uid 1001, in `dialout`), who runs the collector and the API and
owns the readings, and `root`, whose password is locked. `amara` and `tomas`, in the group `devs`, are made in 5.4. A reload brings
back only `/home/learner`, so 5.5 and 5.6 make what they need in their own `setup.sh`, and leave it alone if it is there.

Tried on the machine on 27 December 2026 and true there: every behaviour marked (tried) below.

## 5.1 Ownership and permission bits (`permission-bits`, lesson, 15 min)

- **Opens on** three refusals with three different reasons: `cat /dev/ttyS1`, `ls /home/pat`, `touch /etc/station/new`. By the end the learner can say for each which bit was missing, and for whom.
- **Both sides of the comparison.** A process carries numbers: `grep -E '^(Uid|Gid|Groups)' /proc/$$/status` (four columns: real, effective, saved, filesystem; the second is the one that counts; 5.5 needs it). A file carries an owner, a group and a mode, in its inode: `stat -c '%A %a %U:%G %n'`. The kernel compares the numbers. Names are for people.
- **The rule, exactly.** Owner? Then the first three bits decide, and nothing else. Otherwise in the group? Then the next three. Otherwise the last three. **The first match decides; there is no second chance.** Prediction: you own a file with mode `077`. Everybody else may read it. May you? No (tried: `cat: f: Permission denied`).
- **`<PermissionBits>`** (props in linux-lab.md): the bits as switches, letters and numbers, and a test that says for a chosen user which three bits were used and why.
- **Directories.** `r` lists the names, `w` adds, removes and renames them, `x` lets a path go through. Show the two halves on a directory of the learner's own (tried): mode 444 gives the name and `-????????? ? ? ? ?`, because `ls -l` may read the names and may not reach the inodes; mode 111 refuses `ls` and lets `cat d/a` through. **Every directory in a path needs `x`**: `namei -l /home/pat/.bash_history` shows where the way ends.
- **Deleting** is a change to the directory. A read-only file in your own directory can be removed (`rm` asks first: that is `rm`'s politeness, not the kernel's rule).
- **When is it checked?** At `open`, once (tried): `exec 3< f; chmod 000 f; cat f; cat <&3`. The descriptor still works. So taking a right away does not stop a program that already has the file open.
- **Two refusals.** `Permission denied` (EACCES): the bits say no. `Operation not permitted` (EPERM): no bits would help, you are not the owner or not root (tried: `chmod 600 /etc/station/station.conf`). Worth a `MachineAnswer` or a quiz.
- **Callout, in two sentences:** on Fedora and RHEL a second system, SELinux, can refuse what the bits allow: `<See item="access-control/selinux" />`.
- History: time-sharing put many people on one computer (F-A01). One note at most.

## 5.2 chmod, chown and umask (`chmod-chown-umask`, lab, 14 min)

- **`setup.sh`** makes `~/release/`: a small tree as it comes out of a badly made archive. Scripts without `x`, text files with it, one directory at 644 (nobody can enter it), one file at 666, and `keys/` with a real private key (made once, content fixed) at 644.
- **Opens on** `cd ~/release/docs` refused, although the learner owns it.
- **chmod.** Octal as three sums; letters as changes (`u+x`, `go-w`, `o=`). When is each right? A number sets everything, letters keep what they do not name. `chmod -R 755` marks every text file as a program; `chmod -R u=rwX,go=rX` does not: capital `X` means directories, and files that somebody can already run. The other way: `find … -type d -exec chmod 755 {} +`.
- **777** in one line: everybody can now replace the file, and some programs refuse to work with files that open. Real example (tried): `ssh-keygen -y -f KEY` on a key at 644 prints `UNPROTECTED PRIVATE KEY FILE!` and ignores it.
- **chown and chgrp.** Giving a file away needs root (tried: `chown pat f` gives EPERM). Why: otherwise you could hide your files in somebody else's quota, or make a setuid program theirs. You may give a file to a group you are in.
- **umask.** Where do 644 and 664 come from? A program asks for a mode (`strace -e trace=openat touch g` shows `0666`), and the kernel takes away the bits in the process's umask. It is a mask, not a subtraction. It is inherited by child processes. On gull it is `0002` for learner and `0022` for root (tried): Debian gives every user a group of their own, so group write is harmless until a directory is shared on purpose (5.5).
- **Reveal: chmod has lost its own `x`.** The old interview question, done on a copy (tried): `cp /usr/bin/chmod mychmod; chmod -x mychmod; /lib/ld-linux.so.2 ./mychmod +x mychmod`. The loader is a program that takes a program as its argument.
- **Task.** Put `~/release` right: directories others can enter, text files 644, the two scripts runnable, `keys/` for the owner alone. **Check** by mode and by access: as `nobody`, reads the texts, cannot enter `keys/`. Accept stricter modes where the task allows them. Mistakes: `chmod -R 755`, `chmod -R 644` (nothing can be entered), keys left at 644, 777.

## 5.3 Root, su and sudo (`root-and-sudo`, lesson, 14 min)

- **Opens on** the change the learner prepared in 3.5: `units = metric` in the real `/etc/station/station.conf`. Refused.
- **Root** is a number, 0. The kernel skips the bits for it. Not everything, though: a file with no `x` for anyone cannot be run by root, a read-only file system stays read-only, and `chattr +i` stops root until it is taken off (check each on the machine). Root's power is cut into about 40 capabilities: `grep Cap /proc/$$/status`, `sudo grep Cap /proc/self/status`, `capsh --decode=…` (`/usr/sbin/capsh`). Name them, and leave the rest to `access-control/capabilities`.
- **What sudo does,** in order: it starts as root (its own mode says so: 5.5), reads `/etc/sudoers`, asks for **your** password, remembers it for this terminal for a while (`sudo -k` forgets), cleans the environment (`env_reset`, `secure_path`), and runs one command. `sudo -l` prints what you may do. `sudo -u pat id`.
- **The redirection trap.** Prediction: `sudo echo x >> /etc/station/station.conf`. The learner knows from 4.2 who opens the file. `| sudo tee -a`.
- **su, sudo -i, sudo -s.** `su - pat` wants pat's password; `su -` fails for everyone here because root's password is locked (`!` in `/etc/shadow`). Why Debian and Ubuntu do it like this: nobody shares a password, and every use is in the log: `journalctl -t sudo` (check that it works on gull and what it shows).
- **Rules.** One line taken apart with `<CommandParts>`: `%sudo ALL=(ALL:ALL) ALL`. Then write one: pat may restart cron and nothing else, in a file under `/etc/sudoers.d/` made with `visudo -f` (EDITOR may be nano; test it). `sudo -l -U pat` proves it. Two traps: a file name with a dot in it is skipped without a word, and a syntax error (`visudo -c` finds it).
- **A rule that gives everything away.** `sudo less FILE`, then `!id` inside less: root. An editor, a pager, `find`, `awk`, `tar`: a rule that allows one of these allows a root shell. `sudoedit` is the answer for files: the editor runs as you, on a copy.
- **Small task and check:** `units = metric` in the real file, everything else the same, still `root:root` 644. (The API does not notice yet: 6.2 makes it read the file again.) A common mistake: `sudo mv ~/station.conf.new /etc/station/station.conf` keeps the learner as owner.
- History: who wrote sudo (F-A03); its lecture (F-A04), which the learner sees on the first use if the machine has it turned on. Check.

## 5.4 Managing users and groups (`users-and-groups`, lab, 15 min)

- **Opens on** `ls -ln /var/lib/station/readings | head -3`: the owner is 1001. Where does `pat` come from?
- **The files.** `/etc/passwd` (seven fields, `<CommandParts>`), `/etc/group`, `/etc/shadow` (root only; the hash as `$y$` + parameters + salt + hash; the ageing fields). `getent passwd pat` asks the name service, which here reads the files and in a company may ask a directory server (`/etc/nsswitch.conf`).
- **Hash and salt.** What Morris and Thompson found in 3,289 passwords (F-U20), and why each hash has its own salt: the same password twice gives two different hashes (show it with `openssl passwd -6`, twice; yescrypt is what gull uses).
- **Making an account.** `useradd -m -s /bin/bash -c '…' -G devs amara` and what each part does (without `-m` no home, without `-s` `/bin/sh`: `useradd -D`); `adduser` asks questions and does the same. `/etc/skel`. `passwd amara`, then `chage -d 0 amara` so that the first login must choose a new one. Test: `su - amara`, or `ssh amara@localhost`.
- **Groups.** `usermod -aG`. Without `-a` the list is replaced: demonstrate on amara, never on learner. **Groups are read at login** (tried): after `sudo usermod -aG dialout learner`, `id learner` has `dialout` and `id` has not, because `id` asks its own process. A new login or `newgrp dialout` gets it. Undo it at the end.
- **The number is the owner.** Remove an account that owns a file outside its home, and `ls -l` shows a number. Make a new account with that number: it owns the file now. So look for orphans (`find / -xdev -nouser`), and do not reuse numbers. On most servers, lock an account rather than delete it.
- **Accounts nobody logs in to.** `awk -F: '$3 < 1000'` on `/etc/passwd`, `/usr/sbin/nologin`, `useradd --system`. The collector should have one instead of running as pat (8.3 does it).
- **Locking.** `usermod -L` puts `!` before the hash. It stops the password and not an SSH key; `chage -E 0` stops both (12.2 returns to it).
- **Task.** `amara` and `tomas`, with homes, bash, the group `devs`, a password, and a forced change at first login. And `erik` (made by `setup.sh`, with files in `/srv/erik`) has left: he must not be able to log in, and his files must stay. **Check** by state; `erik` by expiry, not only by `!`. Mistakes: no `-m`; `-G` without `-a` for someone; `userdel -r erik`; only the password locked.

## 5.5 setuid, setgid and the sticky bit (`special-bits`, lab, 15 min)

- **Opens on** a puzzle: `/etc/shadow` can be written by root alone, and you can change your password. How?
- **setuid.** `-rwsr-xr-x root` on `/usr/bin/passwd`: the program runs with its owner's number, not yours. See it happen: run `passwd` in one terminal and leave it waiting, and in a second (`ssh localhost` in tmux, or `Ctrl+Z`) `ps -o pid,ruid,euid,user,cmd -C passwd`. Then a copy of `id` (tried): in `/srv`, root-owned, 4755, it prints `euid=0(root)`. In `/tmp` it does not: `/tmp` is mounted `nosuid` (`findmnt /tmp`). A setuid copy of `bash` drops the power unless you give `-p`. The kernel ignores the bit on scripts. Why: between reading `#!` and opening the script, somebody can swap it.
- **Written by you:** eight lines of C that print `getuid()` and `geteuid()` and try to open `/etc/shadow`, compiled with gcc, with and without the bit. Optional, in a `<Reveal>`, for readers who want to see it from inside.
- **setgid on a directory.** New files take the directory's group, and new directories take the bit as well. Without it `amara`'s file in a shared directory belongs to the group `amara`. Together with umask 002 (5.2) it makes a shared directory work.
- **The sticky bit.** In a directory everyone may write to, anyone may delete anyone's files (5.1). `t` on `/tmp`: only the file's owner, the directory's owner and root may. `S` and `T` in capitals: the bit is set where `x` is missing.
- **Finding them.** `find / -xdev -perm -4000 -type f` (what `-` means before the mode). Every one is a door. `dpkg -S FILE` says which package brought it. `setup.sh` has put one there that no package brought: a root-owned setuid copy of `find` under an innocent name in `/usr/local/lib`. Show, on the learner's own copy or in words, why a setuid `find` is a root shell (`-exec`). The learner has to find it and take the bit off (or remove the file).
- **Task.** `/srv/team` for the group `devs`: both can write, new files belong to `devs`, neither can delete the other's, others may read. And no setuid program that no package brought. **Check** by behaviour, as amara and as tomas, and clean up after itself. Mistakes: 2775 without the sticky bit; 1777; `chgrp` without setgid; `chmod -R u-s /usr/bin` (then `sudo` is broken: the check must be able to say so, and the text must say how to get back).
- History: the bit was patented (F-U19). One note.

## 5.6 Access control lists (`acls`, lab, 13 min)

- **Opens on** a request that three groups of bits cannot express: tomas may read the station's log directory (made by `setup.sh`), amara may write to it, nobody else may see it, and it stays `pat:pat`.
- **getfacl and setfacl.** `-m u:tomas:rx`, `-x`, `-b`, `-R` with `X`. The `+` at the end of the mode in `ls -l`.
- **The rule again, longer.** Owner; then a named user; then the groups, any of them that grants; then others. Compare with 5.1.
- **The mask.** The surprise of the lesson (tried): after `setfacl -m u:learner:rw` on a file at 640, `ls -l` shows `-rw-rw----+`, and the group did not get write. With an ACL the middle three bits are the **mask**, the most that named users and groups can have. So `chmod 600` silences every entry: `getfacl` says `#effective:---`. Prediction before it, explanation after it.
- **Default ACLs** on a directory are copied to what is made in it: `setfacl -d -m …`. They replace the umask there. A file that is moved in does not get them (it was not made there).
- **Who keeps them?** `cp -a` and `mv` do, plain `cp` does not, `tar` only with `--acls`, `rsync` only with `-A`. Check each on gull. Worth one table.
- **When not to.** A group is easier to see and to undo. An ACL is for the exception.
- **Task.** The request above, holding for files made tomorrow as well. **Check** with `runuser` as each person, on an old file and on one the check makes as pat. Mistakes: no default ACL; `chmod` afterwards, so that the mask is empty; others can read; ownership changed.

## Interactive: `<PermissionBits>`

One component, used in 5.1, 5.2, 5.5 and 5.6. A file or a directory with owner and group, its mode as nine switches (and three
more when `special` is given), as letters and as a number, all three kept in step and all three editable. Below it a question in plain
words, "May tomas write to it?", with the answer and **the bits that decided it lit**, the others dimmed. `path` reads a real file from the machine
(`stat`, `id USER`) and offers the machine's users; without it, `file` and `people` give a made-up case. The decision comes from a
model in its own file, tested against the kernel: a script on the machine makes files with all 512 modes for owner, group member and
stranger, as file and as directory, and compares.
