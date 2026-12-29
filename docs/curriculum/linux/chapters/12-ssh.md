# Chapter 12: SSH and remote administration

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Briefs for the five items of `ssh`. Read with [linux-item.md](../../../authoring/linux-item.md),
[linux-lab.md](../../../authoring/linux-lab.md) (section on two machines), [facts.md](../facts.md) and the finished lessons of chapter 11.
Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Two machines and the network between them: addresses, ports, names, a capture (chapter 11). They have seen that
HTTP can be read on the way. Pseudo-terminals and `sshd` in the process tree (1.2, 6.x), owners and modes (5.x), units and the journal
(8.x). They have never logged in over the network: until now they had a terminal on each machine.

**The thread.** From here on gull is administered from desk, as servers are. 12.1 looks at one login from both ends; 12.2 replaces the
password by a key; 12.3 reaches what is not open to the network; 12.4 has one authority vouch for everybody; 12.5 moves files.

**The machines.** gull after chapter 10, the station's page open to the network (11.3). desk 10.20.0.3, the learner's workstation. The
account is `learner` on both; passwords `gull-lab` and `desk-lab`. gull has OpenSSH 10.0p1, desk the same. gull accepts passwords,
because nobody has changed that: 14.4 does. Do not call it a mistake here; say "chapter 14 turns it off".

**Times here.** A login takes 1.5 to 3.4 seconds (tried): two emulated processors do the arithmetic. On real machines it is a tenth of
that. Say it once, in 12.1.

**`<WireView gate="ssh" />`** names the messages of the SSH handshake and shows that what follows is unreadable. `<WireView />` with a
filter of your own for the tunnel in 12.3. One to a step.

**Lessons build on each other:**

| Item | `# after:` | Leaves (`leaves.sh`) |
|---|---|---|
| 12.1 | networking/ports-and-sockets | gull's host key in desk's `~/.ssh/known_hosts` |
| 12.2 | ssh-basics | key `~/.ssh/id_ed25519` on desk, its public half on gull, `Host gull` in `~/.ssh/config` with connection sharing |
| 12.3 | ssh-basics, ssh-keys | nothing |
| 12.4 | ssh-basics, ssh-keys | nothing (14.4 and chapter 16 use the plain key) |
| 12.5 | ssh-basics, ssh-keys | nothing |

The key that `leaves.sh` of 12.2 makes has **no passphrase**, so that later lessons can log in without an agent; a comment in the script
says so, and the later lessons say "the key from 12.2 is in place". A key of the learner's own, with a passphrase, stays as it is. It needs an agent then, and none
outlives a reload: linux-lab.md, "Logging in from desk", says what the texts, checks and references of later lessons do about that.

**Being locked out** cannot happen here: both terminals of the page are the machines' own. Say it once, and say that on a real server
the second open session plays this part. 14.4 makes much of it.

Everything marked (tried) was tried on 27 December 2026 with the two machines. Print it again for the lesson.

---

## 12.1 How SSH works (`ssh-basics`, lesson, 14 min)

No task; two or three `<MachineAnswer>`s and the gate of `<WireView>`.

- **Opens on** what 11.4 showed: everybody on the way can read HTTP. In 1995 it was the same with logins: `telnet` and `rlogin` sent the password as it was typed. A password-sniffing attack at Ylönen's university (F-A12); port 22, and how he got it (F-A13). Where today's program comes from (F-A14, F-A75), short.
- **The first login, slowly.** On desk `ssh gull` (tried):

  ```
  The authenticity of host 'gull (10.20.0.2)' can't be established.
  ED25519 key fingerprint is SHA256:fCkNwX8k….
  ```

  Everybody types `yes` here. What was asked? Not "do you want to go on" but "is this really gull?". Have the learner predict what happens after `no` (tried: `Host key verification failed.`), and then answer the question properly: on gull's own terminal `ssh-keygen -l -f /etc/ssh/ssh_host_ed25519_key.pub`. The prompt takes the fingerprint itself in place of `yes`, and compares: the best answer there is (try it). In real life: from the provider's console, from a colleague, or by certificate (12.4).
- **What desk wrote down.** `~/.ssh/known_hosts`, names hashed (tried; why: a stolen file should not be a list of your servers). `ssh-keygen -F gull`. The key in it is a public key; only gull has the other half, in a file only root can read.
- **When the key has changed.** Show the warning (tried): `WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!`. Two explanations, one harmless (the machine was installed anew) and one not (somebody is in between). Which is it? Not to be found out from desk. `ssh-keygen -R gull` only after you know. A `<Quiz>` on this, with "delete the line and go on" as the tempting answer. **Do not** have the learner change gull's keys; a printed transcript is enough.
- **What was agreed before you typed the password.** `<WireView gate="ssh" />` while they log in again: banner in clear text, `KEXINIT`, key exchange, `NEWKEYS`, then nothing readable. `ssh -v gull` prints the same from inside (tried): `mlkem768x25519-sha256`, `chacha20-poly1305`, the methods that gull offers. Explain the order in four steps, one sentence each: both sides mix a secret that nobody who listens can work out; gull signs it with its host key, which is how desk knows whom it has a secret with; from there on all is encrypted; and only now comes the question who *you* are. So a password travels encrypted, but it does arrive: gull reads it. 12.2 is about that. The post-quantum half: F-A76, in a `<Reveal>`.
- **An interactive of your own**, in the item's folder, if it earns its place: a machine in the middle. The reader sits between desk and gull and may pass on, read or answer in gull's name; three situations (host key not checked, host key known, password against key) and what the one in the middle gets. It is the reason for the whole host key business, and hard to say in prose. Keep it to choices and results, no simulated typing.
- **At the other end.** While logged in: `echo $SSH_CONNECTION`, `tty` (`/dev/pts/0`), `who`, and `ps` or `pstree -p` on gull's own terminal (tried): `sshd`, `sshd-session`, `sshd-session`, `bash`. Two of them, one as root and one as learner: the part that talks to a stranger has no rights (privilege separation). `sudo journalctl -u ssh -n 5`: every login leaves its lines, with address and method.
- **One command instead of a session:** `ssh gull uptime`, its exit status is yours (`$?`), 255 is SSH's own. `ssh gull 'cat /etc/hostname'` against `ssh gull cat $HOME`: which shell expands it? (7.1.) `ssh gull 'df -h /' | tail -1`: it is a filter like any other. No terminal is made for it: `ssh gull top` complains, `ssh -t gull top` works.
- **When it hangs:** Enter, `~`, `.` ends the client. `~?` lists the rest. In a `<Reveal>` with `ServerAliveInterval`.
- **Recall:** what proves gull's identity to desk, what proves yours to gull, and in what order.

## 12.2 Keys, agents and client configuration (`ssh-keys`, lab, 15 min)

**Film:** V8, "Logging in with a key" (`/media/video/linux-public-key-login.mp4`), after the learner has made and used a key.

- **Opens on** a question: gull reads your password at every login. What if somebody has changed gull's `sshd`? And who else knows a password that is used on six servers? A key answers both: what arrives proves that you have the secret, and is not the secret.
- **Make one** (tried): `ssh-keygen -t ed25519 -C learner@desk`. A passphrase when it asks, and why: the file alone is then worthless. `ls -l ~/.ssh`: 600 and 644. `cat` the public one: type, key, comment; one line. Say that the comment means nothing to the server. Why Ed25519 and not RSA in a sentence.
- **Bring it over:** `ssh-copy-id gull` (tried). What it did can be done by hand: append one line to `~/.ssh/authorized_keys`, 700 for the directory and 600 for the file. Login: it asks for the passphrase now, not for the password. The difference: the passphrase goes nowhere, it opens the file on desk.
- **What went over the wire** (F-A79): a signature over the session identifier and the name. Not usable a second time and not on another server. Film. Question: gull is broken into, and the attacker reads `authorized_keys`. What do they have? Nothing.
- **When the server says no.** Two faults to try, both real (tried): on gull `chmod 666 ~/.ssh/authorized_keys`: desk is asked for the password again, without a reason; the reason is in gull's journal: `Authentication refused: bad ownership or modes for file …`. On desk `chmod 644` on the private key: `WARNING: UNPROTECTED PRIVATE KEY FILE!`, and the key is ignored. The first lesson of SSH faults: the client is told little on purpose, so read the server's log. `ssh -v` for the client's half: which keys it offered.
- **The agent** (tried): on desk none runs in this terminal. `eval $(ssh-agent)`, `ssh-add`, `ssh-add -l`; from then on no passphrase. What the agent does: it keeps the open key in memory and signs; it never hands it out. It ends with… nothing: `ssh-agent -k`. On a desktop it is started for you. **Agent forwarding** (`-A`): root on the machine in between can use your agent while you are there. Avoid; `ProxyJump` (12.3) does it better.
- **`~/.ssh/config`** (tried): from `ssh -p 22 -i … learner@gull.station.internal` to `ssh gull`. `Host`, `HostName`, `User`, `IdentityFile`, `IdentitiesOnly`, `*`. First match wins, value by value, so `Host *` goes last. With `HostName gull.station.internal` desk asks about the host key again, and says that it knows it "by the following other names" (tried): explain. `ssh -G gull | head` shows what is in force.
- **Sharing a connection** (tried: 1.6 s, then 0.2 s): `ControlMaster auto`, `ControlPath ~/.ssh/%C`, `ControlPersist 10m`. Chapter 16 lives on it. A shared connection also keeps old settings: after a change to the server, `ssh -O exit gull`, or you test the old session (this is a trap in 14.4).
- **A key made here is not a secret** (tried): the page restores the same saved machine for everybody, with the same store of random numbers, so two learners who type the same commands get the same key. Say it in a `<Reveal>` or a note: do not use it anywhere else, and the same happens to anybody who copies a virtual machine and makes keys in both copies. It is Debian's story of 2006 to 2008 again (F-A78).
- **One key per device, not per server and not one for all.** Removing a lost laptop is one line per server. In a `<Reveal>`: options before a key, `from="10.20.0.3"`, `restrict,command="…"` (15.3 uses it); keys on a FIDO2 token (`ed25519-sk`), which cannot be copied.
- **Task.** From desk `ssh gull true` works without a password, with a key that has a passphrase and an agent that holds it; `~/.ssh/config` has an entry for gull. **Check** from desk as the learner: the private key cannot be read without a passphrase (`ssh-keygen -y -P "" -f` fails), modes on both sides, `ssh -G gull` names it, the agent (find its socket among the learner's processes, `/tmp/ssh-*/agent.*`) has it, and a login with `BatchMode=yes` through this agent works. **Mistakes:** key without a passphrase; the *private* half copied to gull; the public one pasted with a line break in it; `authorized_keys` writable by others; config entry for a name nobody uses; key made as root with `sudo`.
- **`leaves.sh`:** see the table.

## 12.3 Port forwarding and jump hosts (`ssh-tunnels`, lab, 15 min)

**Interactive of your own**, in the item's folder: the tunnel as a picture. Three computers (desk, gull, mast), the learner picks `-L`, `-R` or `-D` and fills in the three fields; the figure shows which machine opens the listening port, where the line goes in and comes out, and *which machine makes the last connection*, with the name resolved there. Then two or three goals to reach ("read the API of gull on desk"). People do not fail at the syntax; they fail at the question on which side `localhost` is.

- **`setup.sh`** builds a third computer, `mast`, 10.30.0.2, "the weather mast at the end of the pier", which only gull can reach (tried): a network namespace on gull with a veth pair (gull's end `mast0`, 10.30.0.1), its own host name (`unshare -u`), its own `sshd` with its own host key (`sshd -D -f /run/mast_sshd`), and a little HTTP service on 10.30.0.2:80 that says what the sensor has measured (`socat` or `station-api` on another port). desk's key is let in. Say in the lesson that mast is a computer behind gull, and in a comment in the script how it is made; 21.1 explains namespaces. desk gets no route to 10.30.0.0/24: `ping 10.30.0.2` says "Destination Net Unreachable" from the router (tried).
- **Opens on** `curl http://gull:8080/latest` from desk: refused, as 11.3 left it, on purpose. You need it now, for ten minutes. Opening the port to everybody for that is the usual mistake.
- **Local forwarding** (tried): `ssh -L 8080:127.0.0.1:8080 gull`, then in another terminal of desk `curl http://127.0.0.1:8080/latest`. Read the three parts: the port on *my* side, then the address *as gull sees it*. `127.0.0.1` in the middle is gull's. `ss -tlnp` on desk: who listens? `ssh`. On gull: who has connected to the API? `sshd-session`. `<WireView>`: only port 22.
- **Without a shell** (tried): `ssh -fN -L … gull`; with connection sharing `ssh -O forward -L …`, `ssh -O check`, `ssh -O exit`. How to find a forgotten one: `ss -tlnp`. In the config: `LocalForward`. `ExitOnForwardFailure yes`, because a port that is taken gives only a warning.
- **To a third machine:** `-L 8081:10.30.0.2:80 gull`: gull makes the last connection, and mast sees gull's address in its log.
- **The other way round** (tried): `ssh -R 9000:127.0.0.1:22 gull` makes gull's port 9000 lead to desk. Useful for a machine behind a router that you cannot reach. And a way around every firewall: say so plainly, 14.x comes back to it. It listens on loopback unless `GatewayPorts` says otherwise.
- **Through gull to mast** (tried, 1.4 s): `ssh -J gull 10.30.0.2`. Two SSH connections, one inside the other: gull carries bytes that it cannot read, the key stays on desk, no agent is forwarded. Compare with `ssh gull`, then `ssh 10.30.0.2` from there: where would the key have to be? `ProxyJump gull` in the config: then `scp` and `rsync` work through it as well. This is a bastion: one door to a whole network.
- **`-D`** (tried): `ssh -D 1080 gull`, `curl --socks5-hostname 127.0.0.1:1080 http://10.30.0.2/`: any address, decided per connection. In a `<Reveal>`.
- **What it means for the administrator of gull:** whoever may log in can reach everything that gull can reach, loopback included. "Listens on 127.0.0.1 only" protects against the network, not against accounts. `AllowTcpForwarding no`, `PermitOpen`; `DisableForwarding` on a key.
- **Task.** On desk `ssh mast hostname` prints `mast`, and `curl http://127.0.0.1:8080/latest` gives gull's newest reading, through tunnels that are described in `~/.ssh/config` (`Host mast` with `ProxyJump`; `LocalForward` in an entry for gull or one of its own) and one of which is running. **Check** from desk: `ssh -G` for both, the login on mast, the answer on 8080, *and* that gull's API still listens on loopback only and that desk has no route of its own to 10.30.0.0/24. **Mistakes:** the API opened to the network instead; `socat` in place of a tunnel; the private key copied to gull; a tunnel to desk's own loopback; `ip route add` and forwarding switched on.

## 12.4 SSH certificates (`ssh-certificates`, lab, 14 min)

- **Opens on** a sum. 30 people, 40 servers. How many lines in `authorized_keys`? Someone leaves on Friday: how many files? And how many times did somebody answer the fingerprint question unread? A small interactive in the item's folder: people and servers to slide, keys against certificates, and three events (somebody joins, leaves, a server is reinstalled) with the number of files each of them touches.
- **What a certificate is:** a public key with a name, a list of accounts and an end date, signed by another key. The other key is the authority. Servers learn one line, once. Not the same format as those of the web (13.3), the same idea.
- **An authority for people** (tried, each under a second): on desk, for the lesson; on a real network on a machine that does nothing else. `ssh-keygen -t ed25519 -f ca/user_ca -C "station user CA"`. Sign: `ssh-keygen -s ca/user_ca -I learner@desk -n learner -V +8h -z 1 ~/.ssh/id_ed25519.pub`. Read it: `ssh-keygen -L -f ~/.ssh/id_ed25519-cert.pub`, field by field with `<CommandParts>` or marked lines: `Key ID`, `Serial`, `Valid`, `Principals`, `Extensions`.
- **gull trusts it** (tried): the public half as `/etc/ssh/user_ca.pub`, `TrustedUserCAKeys /etc/ssh/user_ca.pub` in `/etc/ssh/sshd_config.d/ca.conf`, `sudo sshd -t`, `sudo systemctl reload ssh`. Then take the learner's line out of `authorized_keys` and log in all the same. The log now says *who* (tried): `Accepted publickey for learner … ED25519-CERT … ID learner@desk (serial 1) CA ED25519 …`. With shared accounts such as `station` or `root` this is worth more than all the rest: it names the person.
- **Three ways to be refused** (tried): a certificate for `-n amara` used for the account learner (gull's log: `Certificate invalid: name is not a listed principal`); one that has run out (`-V -2h:-1h`: `Certificate invalid: expired`); one signed by another authority. Have the learner predict which of them the client is told about: none.
- **The other direction, hosts** (tried): `ssh-keygen -s ca/host_ca -h -I gull -n gull,gull.station.internal -V +52w` on gull's public host key, `HostCertificate` in the server's configuration, and on desk one line in `known_hosts`: `@cert-authority gull,*.station.internal ssh-ed25519 …`. Delete the old lines for gull (`ssh-keygen -R`), log in: no question. For every server that will ever be made.
- **Why short.** A certificate cannot be called back (there is a list, `RevokedKeys`, and every server must have it). So let it run out: eight hours, given out in the morning after a proper login with a second factor. Large companies do this; do not name one without a fact. The price: the authority is one key that opens everything, and if it is not there in the morning nobody works.
- **Task.** gull trusts the learner's authority; `ssh gull` from desk works by certificate with the learner's line gone from `authorized_keys`; the certificate is for `learner` only and valid for at most a day; desk accepts gull by host certificate without a line for gull's key in `known_hosts`. **Check:** `sshd -T`, `ssh-keygen -L`, a login with `-v` whose output names the certificate, a certificate that the check makes itself with another authority is refused, `authorized_keys` has no key of desk's. **Mistakes:** the CA's *private* key on gull; valid for ever; principals forgotten (`Certificate lacks principal list`, tried); the old line still in `authorized_keys`, so that it was the key that let them in; `reload` forgotten.
- **At the end**, one paragraph that joins this to the next chapter: the browser's certificates do the same with one difference, that the list of authorities came with your computer.

## 12.5 Copying files: scp, sftp and rsync (`file-transfer`, lab, 13 min)

**Interactive of your own**, in the item's folder: how rsync finds what is the same (F-A80). Two short files as rows of blocks, one of them changed: a character replaced, one put in at the front, a line added at the end. First guess what has to be sent if the files are cut at fixed places; then see the rolling checksum find every block again at a new position, and count the bytes. The insertion at the front is the point.

- **`setup.sh`** makes a copy on desk that has gone stale: `~/readings/`, with one file missing, one shortened, one altered in the middle (same size, older time) and one that no longer exists on gull. On gull the source is `/var/lib/station/readings` (31 MB, tried).
- **Opens on** the wish: a copy of all readings on desk, and again tomorrow. 31 MB, of which one file changes each day.
- **`scp`** for one file (tried): the colon makes the difference; without it you have a local copy named `gull`. Both directions, `-r`, through a jump host. Since OpenSSH 9.0 it speaks SFTP underneath (F-A77): what that ended. **`sftp`** for looking around, `sftp -b` for scripts; a server can allow nothing but this (15.3).
- **`rsync -av`** (tried: 9 s for everything, 2.5 s for the second run, "speedup is 9,395"). Read the last two lines. **The slash** (tried): `readings` and `readings/`. Ask first, then show both results with `--dry-run`. It is the mistake everybody makes once.
- **How it decides:** size and time. So a file that was changed and kept both is skipped: the altered one in `~/readings/`. `-c` reads everything. `-i` (`--itemize-changes`) says why, in letters: `>f.st......`, taken apart with `<CommandParts>` (tried). Without `-t` (part of `-a`) every run copies all of it again.
- **Only the difference** (tried: a changed file of 6 MB sends 12 kB). It runs a second rsync at the other end, over SSH, and the two compare checksums.
- **`--delete`** and its twin `-n`: the most useful and the most dangerous option. An empty or wrong source with `--delete` empties the copy. Always `-n --delete` first, and read. Do not call a mirror a backup: a mistake is mirrored within a day (15.1).
- **Owners** (tried): files of `station` arrive as learner's. Only root can give files away. `-a` keeps what it may. What that means for backups: 15.2.
- **Interrupted?** `--partial`, `--info=progress2`; a pipe as the last resort: `tar -cz … | ssh desk 'tar -xz'` for many small files. Compare honestly: `-z` helps on text over a slow line and not with `.gz` files.
- **Task.** `~/readings/` on desk is the same as gull's, contents, times and names, with nothing extra; and a script `~/bin/fetch-readings` does it again whenever it is run. **Check** from desk: `rsync -rtcn -i --delete` lists nothing; then, announced, it removes one file of the copy, adds a stray one and runs the learner's script; it must repair both without asking (`BatchMode`). It also runs the script with gull out of reach (another `HostName` by `-F` is not possible through the script: put `10.20.0.9 gull…` in front in a mount namespace's `/etc/hosts`, or skip this if it is not simple): non-zero exit, and the copy still there. **Mistakes:** `~/readings/readings/`; the altered file missed because of its time; `--delete` against a subdirectory that is empty; times lost with `cp` or `-r` without `-t`; script that asks for a password.
- **A table to keep:** which of the tools when.
