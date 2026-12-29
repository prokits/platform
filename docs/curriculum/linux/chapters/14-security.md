# Chapter 14: Security and hardening

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Briefs for the six items of `security`, and for the interactive `<NetfilterPath>`. Read with
[linux-item.md](../../../authoring/linux-item.md), [linux-lab.md](../../../authoring/linux-lab.md), [facts.md](../facts.md) and the finished
lessons of chapters 11 to 13. Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** A server that works and is reached from desk by key and over HTTPS. Owners, modes and `sudo` (5.x), units with
sandboxes and accounts of their own (8.3, 8.5), the journal (8.4), signatures and updates (9.x), packets (11.x), `sshd`'s settings file
(12.x). They have been told twice that chapter 14 turns password logins off.

**The thread.** gull has been attacked since 27 December, and on 3 January somebody got in. It is all in the journal, and nothing in the
course has mentioned it so far. 14.1 is history: the first time this happened to a whole network. 14.2 finds the break-in. 14.3 to 14.5
close the doors: the network, the logins, the rights. 14.6 does it all on a server that has not had the lessons, and an audit from
outside says what is still open.

**What happened on gull** (true in the saved machine; do not tell it before 14.2 has the learner find it). From 27 December to 3 January
a computer at 10.20.0.66 guesses passwords over SSH, a few tries at a time: 118 wrong ones, ten names. On 3 January at 04:12:39 it tries
`pat` three times in one connection; the third is right (`sunshine1`). The session lasts one second and puts a key into
`/home/pat/.ssh/authorized_keys` (comment `root@localhost`, `SHA256:SwvBqEX0I4…`). On 4 January at 04:09:52 it comes back with that key,
for one second. It could not become root: pat is not in `sudo`. Who sits at 10.20.0.66 is never known; most likely a machine that was
broken into itself. Do not make up a person.

**Tone.** Defence only: how to read, close and prove. Nobody attacks another machine in this chapter; probes come from the check, and it
says so beforehand.

**Lessons build on each other:**

| Item | `# after:` | Leaves (`leaves.sh`) |
|---|---|---|
| 14.2 | none | the evidence saved, pat's foreign key gone |
| 14.3 | networking/ports-and-sockets, ssh/ssh-basics, ssh/ssh-keys, web-and-tls/nginx, web-and-tls/https | `/etc/nftables.conf`, enabled |
| 14.4 | as 14.3, and nftables | `sshd_config.d/station.conf`, group `ssh-users`, pat locked |
| 14.5 | ssh/ssh-basics, ssh/ssh-keys | `/etc/sudoers.d/amara` |
| 14.6 | network and web only; it must start unhardened | nothing |

**Do not let anybody lock themselves out for good.** gull's own terminal is there, always. But treat the SSH session from desk as if it
were the only way in, because on a real server it is: a second session stays open, every change is tried from a third, and a timer takes
it back.

Everything marked (tried) was tried on 27 December 2026. Print it again for the lesson.

---

## `<NetfilterPath>`: which rule decides

The learner's own ruleset (`nft -j list ruleset`, live) as a path: arrival at `eth0`, `prerouting`, "for this machine?", then `input` to
a program or `forward` and out; `output` and `postrouting` for what gull sends. Hooks without a chain are there and faint. A chain opens
as its list of rules in nft's own words, with counters if it has any. The learner picks a packet, or types one: from (`desk`,
`10.20.0.66`, `gull itself`), protocol and port, new or belonging to a connection. **Real packets, not a model:** the component sends the
probe (`machine.probe`, or `nc` on desk) with a trace switched on for it (tried): a table of its own, `inet course`, with a chain at
`prerouting` priority -350 and `meta nftrace set 1` for that address and port; `nft monitor trace` started with `setsid -f` and its
output in a file (a foreground start blocks the agent); afterwards the table is deleted. The trace names each rule that matched, with its
verdict, and `policy drop` at the end. Show the rules lighting up one after another until one decides, and what the sender hears:
answered, refused, nothing. If the ruleset is empty: one straight path, and everything arrives. `gate`: `"dropped"` (a packet that the
policy or a rule drops), `"both"` (one accepted from desk and one dropped from the stranger, on the same port). It appears again in 21.3
with `forward` and NAT.

## 14.1 The Morris worm and what it taught (`morris-worm`, article, 13 min)

An article: no lab folder, no machine. Models: `content/packages/heartbleed-and-xz/`, `content/unix-history/sco-and-linux-in-business/`,
guidelines section 3.3. 2,200 to 2,600 words. Quotations only from `docs/curriculum/linux/excerpts/morris-worm.txt` (`pnpm check:quotes
morris-worm`). Facts F-A15, F-A31, F-A89 to F-A93, F-U20 for the password file.

**The question it answers.** Four doors, all of them known, were enough for the whole network. Which of them have been closed since, and
which does gull still have open today?

1. **Open on the night itself**, by the hours of Eichin and Rochlis (F-A89): machines that grow slow, one after another; at 3:10 a.m. "we suspect that whole internet is infected by now". A timeline as a figure, with the warning of 3:34 that arrived on Saturday.
2. **The four doors** (F-A92), one short section each, with the thing itself: `sendmail`'s debug command (a feature left on); `fingerd` and `gets` (six lines of C: ask the reader to find what is missing, as in 9.4; then the mend, `fgets`, which has one argument more); trust by address, `.rhosts` and `hosts.equiv` (one machine lets in the next); passwords: the name, the name backwards, 432 words, the dictionary. Everybody could read `/etc/passwd` with the hashes in it (5.x has said why that ended).
3. **One in seven.** What he wanted and what the program did (F-A90), in the court's words. **Interactive in the item's folder:** machines in a grid, a worm that asks "are you there already?" and copies itself all the same every Nth time. The reader chooses N: never, 1 in 7, 1 in 50, always; and watches the number of copies per machine. It is a model with invented numbers (say so), and its lesson is real: a guess about a rate that nobody had tried on a small network first.
4. **The numbers nobody knew** (F-A91): how "6,000 machines" was made. A good exercise in where a number comes from. The loss "between $100,000 and $10 million".
5. **The people on the other side:** two groups took it apart in two nights; a network of their own to try it on; renaming the compiler; the mend posted at 5:58 a.m. And the sites that pulled the plug and so got neither the warning nor the mends (F-A93).
6. **What came of it:** CERT (F-A31), the first conviction under the new law, a sentence that is still argued about: he had to have meant to enter, not to do harm. Give the sentence and leave the verdict on the man to the reader. Facts say what he is today only if facts.md does.
7. **The doors today.** A table: 1988, today's name for it, and where on gull you can look: services that nobody needs (`ss -tlnp`), a buffer without a limit (Heartbleed, 9.4), trust by address or by a key that lies around (12.x), guessed passwords. The last one is open on gull at this moment. "Look at the journal of the third of January" would give it away; end instead with the question: how would you know?

Do not write: "the first virus", "brought down the Internet", "caused $10 million damage" without the other end of the range, "by accident" as a fact. Name the worm's author once with his full name and then "Morris"; no picture of him.

## 14.2 Reading attacks in the logs (`reading-attacks`, lab, 14 min)

The answers are found by reading; the terminal is gull's, or a session from desk.

- **Opens on** a line count: `sudo journalctl -u ssh | wc -l` for a week in which two people logged in, if that. Who else is talking to this server?
- **One attempt, read line by line** (tried): `Invalid user test from 10.20.0.66 port 46379`, `pam_unix … check pass; user unknown`, `Failed password for invalid user test …`, `Connection closed by invalid user … [preauth]`. Four lines of one event from three programs. `[preauth]`: the part that has no rights (12.1).
- **Count, as in 4.x** (tried): by address (one: 118), by name (root 35, git 22, pat 16, test 10, ubuntu 9, admin 9, postgres 8, debian 4, oracle 3, user 2), by day. `Failed password for \(invalid user \)\?`: the trap that gives half of the numbers; let them fall into it: 51 and 67. `-g` of `journalctl`, `-o cat`, `--since`. `<MachineAnswer>`s: how many, which name most, first and last.
- **What do the names tell?** `git`, `postgres`, `oracle`, `ubuntu`: a list that is tried on every machine of the world. Nobody means you. `pat` is on no such list: from where did they have it? `ssh` does not tell whether a name exists; the station's page, a commit, an email does. A question without a certain answer; say so.
- **The question that matters is not how many failed.** Most guides stop at the count. Have the learner say what they would look for: `Accepted`. (Tried:) two lines from 10.20.0.66: `Accepted password for pat`, 3 January 04:12:48; `Accepted publickey for pat`, 4 January 04:09:52, `SHA256:SwvBqEX0I4…`. A break like this deserves a step of its own, and quiet.
- **What did they do?** `journalctl --since "2027-01-03 04:10" --until "2027-01-03 04:16"` (tried): the session lasted one second. What a login leaves in the journal and what it does not: no command is written down (20.5 changes that); `.bash_history` is for interactive shells and can be edited. So ask the disk (tried): `sudo find / -xdev -newermt '2027-01-03 04:12' ! -newermt '2027-01-03 04:20'`: `/home/pat/.ssh`. In it a key with the comment `root@localhost`; `ssh-keygen -lf` prints the fingerprint of the second login. Why a key, when they had the password? Because you will change the password.
- **How far could they get?** What pat can do: groups (`dialout`), `sudo -l -U pat` (nothing), the readings (5.x), the crontab of pat, `/tmp`, and everything that any account can read. Look in the usual places for a way back in: `authorized_keys` of all accounts, crontabs and timers, new accounts, set-user-ID files (8 s, tried), `sudo dpkg -V | grep -v /usr/share` (47 s with everything; the course's image has no documentation, hence the filter). All clean here.
- **"Clean" is not proof.** Somebody with root could have changed the tools you are looking with. The honest rule: after a break-in with root, build the machine anew and restore the data (chapters 15 and 16 lead there; 16.4 does it). Here there is no sign of root, so close, watch, and plan the rebuild anyway.
- **What to do, and in which order?** An `<Order>`: keep the evidence (journal and the key file, copied to desk, with checksums); cut the way in (lock, remove the key, block); find out how far; mend the cause; tell those it concerns. Deleting first destroys what you need. If persons' data were on it, the law may give you 72 hours to report it (only if facts.md has it; else leave the number out).
- **Task.** On desk `~/incident/` holds the journal of ssh from 27 December on and pat's `authorized_keys`, as found; the foreign key is gone from gull; `~/incident/report.txt` says in lines `address:`, `account:`, `first:`, `entered:`, `fingerprint:` what happened. **Check** compares the five values, looks for the evidence (the `Accepted` lines and the key in it), and that no `authorized_keys` on gull has the key. **Mistakes:** key deleted and not kept; the first *failed* attempt given for the break-in; pat's home removed altogether; journal vacuumed; times in another time zone (accept UTC only, and say which was read).
- **`leaves.sh`**: evidence on desk, the key gone. pat's password stays: 14.4.

## 14.3 Firewalls with nftables (`nftables`, lab, 15 min)

**Film:** V10, "A packet through netfilter". **Interactive:** `<NetfilterPath gate="both" />`.

- **`setup.sh`**: `# after:` as in the table. On gull a small extra listener that nobody remembers, on `0.0.0.0:9100` (`socat`, a unit `metrics-test.service`, "tomas, July"), so that there is something to find.
- **Opens on** what 10.20.0.66 can reach: `nmap gull` from desk: 22, 80, 443, 9100. Who needs which? A table that the learner fills: port, who should. "Everybody may do what I have not forbidden" or the other way round? Saltzer and Schroeder, 1975 (F-A96).
- **First take away, then guard:** what does not listen needs no rule. `systemctl disable --now metrics-test`. The firewall is for what must listen but not to everybody, and for the next thing that somebody starts.
- **Netfilter and nftables** in short: hooks in the kernel, tables, chains, rules (F-A10, F-A94). Film. `iptables` in old guides; ufw and firewalld write such rules for you (one line each, no commands).
- **The ruleset, line by line** (tried; the learner writes it in `/etc/nftables.conf` with gaps to fill):

  ```
  flush ruleset
  table inet filter {
    set trusted { type ipv4_addr; elements = { 10.20.0.3 } }
    chain input {
      type filter hook input priority filter; policy drop;
      ct state vmap { established : accept, related : accept, invalid : drop }
      iif "lo" accept
      icmp type echo-request limit rate 5/second accept
      icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert, nd-router-advert } accept
      ip saddr @trusted tcp dport 22 accept
      tcp dport { 80, 443 } accept
      limit rate 5/minute log prefix "dropped: "
    }
    chain forward { type filter hook forward priority filter; policy drop; }
  }
  ```

  Why each: what breaks if it is missing? Ask it as a matching question: without the first rule gull gets no answers to its own questions (DNS); without `lo` nginx cannot reach the API; without `nd-…` IPv6 dies after a minute; `related` lets errors through. `inet` is IPv4 and IPv6 at once: a firewall for one of the two is a door beside the wall.
- **Connection tracking:** `sudo head -3 /proc/net/nf_conntrack` (tried): the kernel remembers who began. A stateless filter would have to allow every answer in.
- **Before you load it: the way back.** `sudo systemd-run --on-active=60 --unit=undo-firewall nft flush ruleset` (tried). Then `sudo nft -c -f /etc/nftables.conf` (checks only), then load, then a *new* `ssh gull` from desk; the old session proves nothing, because it is established. Good: `sudo systemctl stop undo-firewall.timer`. Not good: wait a minute. Let the learner try it on purpose with desk missing from the set (tried: `Connection timed out`), and be saved by the timer. This is the part to remember for life.
- **Silent or refused?** (11.3) `drop` tells nothing and makes honest users wait; `reject` answers. Neither makes a secret.
- **It lasts:** `sudo systemctl enable --now nftables` (it is disabled in Debian, tried). A whole file is loaded in one step or not at all.
- **What it does not do:** 80 and 443 are open, so faults of nginx and of the page are as reachable as before. Traffic from gull outwards: allowed here; what limiting it would cost and catch (a tunnel with `-R` from 12.3).
- **Watch it:** `sudo journalctl -k -g dropped:` (tried: with MAC, SRC, DPT). `nft list ruleset`, `-a` for handles, `nft insert rule`, and why changes by hand are gone after a restart.
- **Task.** From 10.20.0.66 only 80 and 443 answer, 22 is silent, and the rest too; SSH from desk works; ping works; gull resolves names and its page has data; all of it after a restart of `nftables.service`. **Check:** state (enabled, the file is valid, the loaded rules are those of the file), then, announced, it reloads the service and sends probes with `probe tcp 22 silent`, `probe tcp 9100 silent`, `probe tcp 443 answered`, `probe tcp 8080 silent`; from desk `ssh`, `curl`; on gull `getent hosts desk` and the page's `/api/latest`. **Mistakes:** `policy accept` with a few drops; the rule for port 22 without an address; loaded by hand and not in the file; `ip` in place of `inet`; loopback forgotten; `established` after the drop; `flush ruleset` missing, so that every load doubles the rules.
- **`leaves.sh`**: this ruleset, enabled.

## 14.4 Hardening SSH and accounts (`ssh-hardening`, lab, 14 min)

- **Opens on** the third of January: the password was `sunshine1`. Would the firewall have helped? Only as long as the attacker is not at a trusted address. A door that cannot be opened by guessing is better than one that few can reach.
- **What is in force:** `sudo sshd -T | grep -E 'password|root|kbd|allow'` (tried): the merged settings, not the file. `/etc/ssh/sshd_config` begins with `Include sshd_config.d/*.conf`, and in SSH the *first* value wins (12.2). Show it (tried): a `10-cloud.conf` with `PasswordAuthentication yes` beats your `station.conf`: exactly what images of cloud providers ship. So always ask `sshd -T`.
- **Four lines and a group** (tried): `PasswordAuthentication no`, `KbdInteractiveAuthentication no`, `PermitRootLogin no`, `AllowGroups ssh-users`, and `X11Forwarding no`. What each is for; `without-password` as root's default and what that means. **First** put yourself into the group. In which order? An `<Order>`: key works; group and membership; file; `sshd -t`; second session open; `reload`; new login from desk; only then close the old one. With connection sharing (12.2) `ssh gull` reuses the old connection and proves nothing: `ssh -O exit gull` first.
- **What the client hears** (tried): `Permission denied (publickey).`: the list in brackets is what the server still accepts. Before, it was `(publickey,password)`.
- **pat.** An account that nobody uses. (Tried:) `usermod -L pat` or `passwd -l`: the password is locked, `passwd -S` says `L`, and a login **with a key still works**. Have it predicted. `chage -E 0 pat`: `Your account has expired`, for every kind of login. A shell of `nologin`: `This account is currently not available`, but tunnels with `-N` go on. And the crontab? With the password locked pat's jobs run on; with the account expired cron says `account pat has expired` and `Authentication failure`, and they do not (tried, a minute each: print it, do not make the learner wait). What still belongs to pat: files (5.2, 8.3), jobs (8.6). Lock, look for two weeks, then `userdel`.
- **Every account** (tried): `awk -F: '$3 >= 1000 || $3 == 0' /etc/passwd`, `sudo passwd -Sa`: root is locked, amara and tomas have never had a password (`L`), learner has one. Is an account with no password open or closed?
- **Slowing the guesser down.** Since OpenSSH 9.8 `PerSourcePenalties` (tried: `authfail:5 … min:15 max:600`, on by default; F-A95): an address that fails a few times is refused for a while. With the defaults eight wrong logins at our speed do not reach it. With `PerSourcePenalties authfail:20 min:20` the third connection from desk is closed at once, and gull's log says `drop connection … penalty: failed authentication` (tried): show it so, and take the line out again. If the learner tries it, desk is locked out for a while with *all* accounts: say so first. `MaxAuthTries`, `LoginGraceTime`. fail2ban in one sentence. With no passwords there is nothing left to guess: the log stays full, and it does not matter.
- **Moving to another port**: less noise, no safety. A `<Quiz>` with an honest answer.
- **The hole of 2024** (F-A95): OpenSSH itself had a fault that needed no login. Hence all three: updates (9.3), few addresses (14.3), few rights (14.5).
- **Task.** Nobody can log in to gull with a password; root cannot log in at all; only members of `ssh-users`, and that is learner alone; pat's account is closed to every kind of login; desk's key works. **Check:** `sshd -T` (also `-C user=pat,addr=10.20.0.66`), then from desk: login by key, by password (`sshpass`, announced), pat with a key that the check adds and removes, root. **Mistakes:** `reload` forgotten; overruled by an earlier file (put one in `setup.sh`: `10-image.conf`, as a provider would); `usermod -L` only; `AllowUsers learner pat`; `Match` block above it that swallows the lines below; learner not in the group and saved only by the own terminal.
- **`leaves.sh`**: as said.

## 14.5 Least privilege: sudo rules and service accounts (`least-privilege`, lab, 14 min)

- **Opens on** a wish: amara wants to restart the collector when it hangs, on Sundays too. Today there are two answers: no, or `usermod -aG sudo amara`, which is everything. Saltzer and Schroeder's sentence (F-A96).
- **A rule, taken apart** with `<CommandParts>`: who, where, as whom, `NOPASSWD:`, what. In a file of its own under `/etc/sudoers.d`, with `sudo visudo -f`. `visudo -c`; modes 0440; a file name with a dot in it is ignored (tried: `notes.txt` does nothing). A syntax error: today's sudo skips the bad file and says so (tried); older ones lock everybody out: use `visudo` anyway.
- **Ask as root what somebody may do:** `sudo -l -U amara` (tried).
- **Exactly means exactly** (tried): `systemctl restart station-collect.service --no-block` is refused, `systemctl restart ssh` too. An argument list matches as a whole; a command *without* arguments in the rule allows all arguments; `""` allows none.
- **The ways out.** This is the core. Each of these rules looks harmless; which gives away the machine? (All tried, as pat, with a rule that `setup.sh` has put in a practice file; the lesson removes it.) `find`: `-exec`. `tar`: `--checkpoint-action=exec`. `vim`: `:!`. `less`: `!`. `cat /var/log/*`: the star matches spaces and slashes: `cat /var/log/dpkg.log /etc/shadow`. An editor on a unit file: `ExecStart=`. `journalctl` and `systemctl status` open a pager: on this systemd it runs in a safe mode under sudo (`SYSTEMD_PAGERSECURE` in `man systemctl`, tried), on older systems it was a root shell; so add `--no-pager` all the same. And a script that amara can write to. A sorting exercise: safe, or root in one step?
- **How to do it right:** full path; fixed arguments; no pager, no editor, no wildcard; `sudoedit` for editing one file (it edits a copy as you); `NOEXEC:` as a brake (tried: `find … Permission denied`) and why not to rely on it (on Linux it is a seccomp filter that forbids starting programs; the program itself still reads, writes and deletes as root: `find -fprintf`, `-delete`); a small script of root's own that takes no arguments. Or no sudo at all: a group that may write the file (5.x), a timer that restarts, polkit's rule for one unit (one sentence).
- **What root does with it is in the journal** (tried): `amara : PWD=… ; USER=root ; COMMAND=/usr/bin/systemctl restart station-collect.service`. The difference between everybody using root and everybody using sudo.
- **The other half: programs.** Each service has its own account (8.3), without a shell, without a home it can write, owner of nothing but its data. `ps -eo user,comm` and ask of each that runs as root: must it? `sudo -u station -s`: what could an intruder in the API do? Compare with pat owning everything (5.1).
- **Task.** amara can restart `station-collect.service` and see its state and log, without a password, and nothing else as root; the practice rules are gone; no login shell for accounts of services. The log without `sudo`: membership in `systemd-journal` is one answer and gives *all* logs; a rule with `journalctl -u station-collect.service --no-pager` is another. **Check** as amara, by `sudo -n` with a dozen commands, some of which must be refused (`--no-block`, other units, `systemctl edit`), `visudo -c`, `sudo -l -U`. **Mistakes:** `systemctl` without arguments; `restart station-*`; `status*`; group `sudo`; a file name with a dot; `ALL=(ALL)`.
- **`leaves.sh`**: the rule for amara.

## 14.6 Project: harden and audit the server (`hardening-project`, project, 30 min)

- **What it is.** gull as it was before this chapter, with four additions. The learner has thirty minutes, a checklist without commands, and an auditor (the check) who comes as often as they like and reports each time what is still open, by area, not how to close it. The form of 7.7 is the model.
- **`setup.sh`**, once: the state of 14.3's start; a second foreign key, this time in an account that is easy to overlook (`/root/.ssh/authorized_keys`, comment `backup@old-server`, from 2025, pat's doing: is it an attack or an old arrangement? the learner has to decide; nothing uses it); a world-writable script that root's timer runs; a listener on `0.0.0.0:9100`; `tomas` with `NOPASSWD: /usr/bin/less /var/log/*`. No tricks that the chapter has not taught.
- **Page of the project:** the goal in a paragraph; the rules (nobody loses access who needs it: learner by key from desk, amara's one command, the page over HTTPS, ping); the checklist in four areas: network, logins, rights, evidence; how to call the auditor; a written answer: `~/hardening.md` on desk with one line for each change and its reason, because the next administrator will ask.
- **Check,** announced in the text, in parts so that each reports on its own: from 10.20.0.66 (probes; password guesses for three accounts by `sshpass` from desk's side are allowed as a stand-in, say so); from desk; on gull as root: listeners against the list, `sshd -T`, `nft`, accounts, keys, sudo rules, set-user-ID files against the list of Debian (`dpkg -S`), world-writable files that root runs, everything enabled so that it survives a restart. At the end the services, the page and the readings must still work. A project that ends with a perfect firewall and a dead station has failed.
- **Hints** by area, two each. **Mistakes** to try with `lab/test.mjs`: every one that 14.3 to 14.5 list, at least three for each area.
- **After it passes:** the auditor's report in full, a comparison with what was open at the start, and what no audit of this kind sees: faults in the station's own programs, a colleague's laptop, the one who has the backups. Then the question of 14.2 again: is gull trustworthy now? It was entered. The honest answer is chapter 16.
