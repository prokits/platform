# Chapter 9: Packages and software

> **December 2026:** this chapter has been told again in the voice of `docs/authoring/linux-language.md`. Where a task or an example below differs from the lesson, the lesson is right.

Briefs for the five items of `packages`. Read with [linux-item.md](../../../authoring/linux-item.md), [linux-lab.md](../../../authoring/linux-lab.md),
[facts.md](../facts.md) and the finished lessons of chapter 8. Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Files, owners, modes, links (3.x, 5.x), pipes and text tools, scripts, services and the journal (8.x). They
have read about distributions in 2.5, if they chose to.

**The thread.** Everything on gull came from somewhere. 9.1 opens a package and follows apt from a signature to the files; 9.2 puts
the web server on the machine; 9.3 closes the holes that three months without updates have left; 9.4 asks what the signature is worth;
9.5 does the same jobs on other people's machines, and builds a program without any package.

**The machine.** gull in January 2027. Its only source of packages is `/srv/mirror`, a small repository on its own disk, signed like
any other: `apt` works as it does on a server with an internet connection, and the lesson says once why it is local. Eleven of the
installed packages are older than those in it. Waiting there besides: nginx, needrestart, restic, chrony, wireguard-tools, ncdu,
cowsay and figlet, and the source of `hello`. The disk was freed in 8.4, so every item here has
`# after: systemd/writing-a-service systemd/the-journal` in its `setup.sh`.

The documentation of most packages is not on the machine, so `dpkg -V` without a name prints hundreds of `missing` lines and takes
half a minute: always give it a package.

Tried on the later machine on 27 December 2026 and true there: everything marked (tried).

## 9.1 Packages, repositories and signatures (`packages-and-repositories`, lesson, 15 min)

No task. A `checks.sh` with answers only, if two `<MachineAnswer>`s are worth it (a number of packages, a version).

- **Opens on** a file: `/usr/bin/jq`. Who put it there? `dpkg -S /usr/bin/jq`, `dpkg -L jq`, `dpkg -s jq` (tried). Then the same for `/usr/local/bin/station-api`: `no path found`. That is the difference between the two directories, and 2.x's promise.
- **Take a package apart by hand** (tried). `/srv/mirror/pool/cowsay_….deb`: `ar t`: `debian-binary`, `control.tar.xz`, `data.tar.xz`. Three old formats the learner knows how to open. `ar x`, `tar tf`, `cat control`. `dpkg-deb -I`, `-c` and `-f` do it in one step. The files under `data` are the paths from `/`; the maintainer's scripts in `control` run **as root**: `/var/lib/dpkg/info/openssh-server.postinst`, 273 lines (tried). Whoever makes a package owns the machine it is installed on. Keep that sentence for 9.4.
- **Two layers.** `dpkg` puts one file on the disk and writes down what it did, in text files under `/var/lib/dpkg` (F-D04). `apt` knows about repositories and dependencies, and calls `dpkg` (F-D05). A version number taken apart with `<CommandParts>`: `1:10.0p1-7+deb13u4`: epoch, upstream's version, Debian's revision, stable update.
- **Dependencies:** `apt-cache depends nginx`, `apt-cache rdepends --installed libssl3t64` (tried: 24 lines, `systemd` and `sudo` among them): one copy of a library, and one place to mend it. F-D18 has a chain worked out.
- **The chain of trust, link by link.** This is the heart of the lesson. `cat /etc/apt/sources.list.d/course.sources`: where, and signed by which key. `cat /srv/mirror/InRelease`: a signature around a list of checksums. `sha256sum /srv/mirror/Packages` is in that list (tried). `Packages` has a checksum for every `.deb`; `sha256sum` of the `.deb` is that one (tried). So one signature covers everything. A drawing or an interactive in the item's folder: four links, and the reader breaks one and sees which check catches it. Real messages for it (all tried; the learner can do it with `sudo` on a copy, or the lesson shows it):

  | Changed | What `apt` says |
  |---|---|
  | one byte of the `.deb` | `Hash Sum mismatch` at `apt install`, with both sums |
  | one byte of `Packages` | `Hash Sum mismatch` at `apt update` |
  | one word of `InRelease` | `… /usr/bin/sqv returned an error code (1), error message is: Verifying signature: … Message has been manipulated` and `The repository … is not signed.` |
  | another key in `Signed-By` | `Missing key 53D6…, which is needed to verify signature.` |

  To see the second, the lists in `/var/lib/apt/lists` have to go first: `apt` keeps what it has already checked (tried). Nothing about it needs a secret connection: that is why a mirror run by a stranger is good enough, and why `http` was for decades. What `https` adds: nobody on the way sees what you install, or can hold back an update.
- **What it does not prove:** that the program is good. One sentence, and `<See item="packages/heartbleed-and-xz" />`.
- **A key of somebody else's.** The instructions of a hundred projects say to put their key in `/etc/apt/trusted.gpg.d`. Then it may sign any package, `openssh-server` too. `Signed-By:` with a file in `/usr/share/keyrings` or `/etc/apt/keyrings` ties a key to its repository. `apt-cache policy` shows sources and priorities (tried: 500, 100). `curl … | sudo bash` has none of these four links.
- **Ends on** `apt list --upgradable`: eleven lines. 9.3.

## 9.2 Installing, inspecting and removing software (`apt`, lab, 14 min)

- **`setup.sh`**: puts `cowsay` on the machine, installed by apt, as if pat had been playing. The station's page is there since the server was set up: `/var/www/station/` (`index.html`, `status.js`, `style.css`). It shows "no data" until 13.2 puts the API behind it: say so. The setup also puts a site file for nginx there, `/usr/local/share/station/nginx-site.conf` (root, 644), if it is missing: a comment "The page of the weather station.", `server { listen 127.0.0.1:80; server_name _; root /var/www/station; index index.html; }`. nginx's language is taught in 13.2, so here the learner reads this file, understands `root`, and enables it as it is.
- **Opens on** a wish: the harbour wants to see the station in a browser. Search: `apt search`, `apt show nginx`, `apt policy nginx`: what would be installed, from where, how large.
- **Look before you leap:** `apt install -s nginx`. Then for real: about half a minute here (tried). Read what it prints: two packages, one of them "automatically"; unpack, set up, a link in `multi-user.target.wants`, triggers for `man-db`. In Debian a service starts as soon as it is installed (tried: `systemctl status nginx` is active): on the open internet with its default settings. Red Hat's family does not do that. How to prevent it: `policy-rc.d` or `systemctl mask nginx` beforehand.
- **What did it bring?** `dpkg -L nginx-common | grep etc`. `sites-available`, `sites-enabled` with links: the pattern is Debian's, not nginx's. `dpkg -S /etc/nginx/sites-enabled/default`: nobody's, a script made the link (tried).
- **Settings belong to you.** A *conffile* that you have changed is not overwritten; `dpkg` asks at an update (keep or take). `dpkg -V nginx-common` after a change: `??5?????? c /etc/nginx/nginx.conf` (tried); take it apart with `<CommandParts>`. That is how you find out months later what somebody changed.
- **Removing** (tried): `apt remove nginx` leaves `nginx-common` with "no longer required" and the settings; `apt autoremove`; `apt purge`. `dpkg -l` has the state in its first column: `ii`, `rc`. `apt-mark showmanual` and `auto` are how it knows. A table: which command removes what.
- **When it cannot:** `apt install sl` (tried): `sl : Depends: libncurses6 (>= 6) but it is not installable`. Read the message from the end. It happens with half-copied mirrors, mixed releases and packages from elsewhere. Never `dpkg --force-depends`.
- **A single `.deb`** from a website: `apt install ./file.deb`, not `dpkg -i`, which does not fetch what it needs. And what 9.1 says about its signature: there is none.
- **The logs:** `/var/log/apt/history.log` and `/var/log/dpkg.log`: what changed on this machine, when, and by which command. The first place to look when something worked yesterday.
- **`apt` or `apt-get`:** `apt` warns that it has no stable output for scripts (tried). `apt-get`, `dpkg-query -W -f`, `DEBIAN_FRONTEND=noninteractive` in scripts.
- **The trap that stays:** the site file listens on `127.0.0.1` only, so nobody but gull itself sees the page. That is on purpose and is found and mended in 11.3 from another computer. The lesson checks with `curl http://127.0.0.1/` and ends honestly: gull serves the page to itself; whether the harbour can see it has not been tried, because we have not left this machine yet. Do not name the fault. If a learner writes a site of their own that listens everywhere, the check passes as well.
- **Task.** nginx is installed and serves `/var/www/station` on port 80 as the only site; `cowsay` and what came with it are gone, settings and all. **Check** by state: package status, unit active and enabled, `curl http://127.0.0.1/` gives the station's page and not nginx's, the default site is not enabled (its file in `sites-available` may stay), `nginx -t` is clean, cowsay not in `dpkg`. Mistakes: page copied over `/var/www/html/index.nginx-debian.html`; site written and not enabled; enabled and not reloaded; default left on, so that it answers (say who answers); `apt remove` where `rc` stays (accept for cowsay, which has no settings).
- **`leaves.sh`**: nginx installed, the station's site enabled exactly as the file ships (`listen 127.0.0.1:80`), the default one off. It takes half a minute, so later lessons use it only where they need nginx.

## 9.3 Updates and unattended upgrades (`updates`, lab, 14 min)

- **Opens on** `apt list --upgradable`: eleven packages, `openssl`, `openssh-server`, `sudo`. The server has had no updates since September. What is in them? The package's own list: `apt changelog` needs the internet; `zcat /usr/share/doc/openssh-server/changelog.Debian.gz | head` for the one that is installed (tried: `CVE-2026-3497`), and for the waiting one, take it out of the `.deb` as in 9.1. A change to `stable` mends and does not add: that is why `+deb13u4` and not a new version (9.4).
- **`apt update` is not an update.** It fetches lists. `upgrade`, `full-upgrade` and what each may remove. `apt-get -s upgrade` first. A restart of `sshd` does not cut the connection you are using (KillMode=process, 8.1): try it, with a second login open.
- **The upgrade** takes about a minute here (tried: 44 s). Predict before: which programs still use the old library afterwards?
- **The old library lives on.** An update replaces a file: a new inode under the same name, and whoever has the old one open keeps it (3.x's links; 4.x's descriptors). `sudo grep -l 'libcrypto.*(deleted)' /proc/[0-9]*/maps` (tried): not sshd, whose package restarted it, but `systemd-journald`, `systemd-udevd`, `systemd-logind`, the learner's own user manager and **PID 1 itself**. `needrestart` finds the same and says what to do (tried; it takes 5 s). `systemctl restart` for the services; `systemctl daemon-reexec` for PID 1, which becomes itself anew with `exec` and keeps its number and its children (6.1). `systemd-logind` is left to the next restart of the machine: `needrestart` defers it, and why.
- **When is a restart of the machine needed?** The kernel, the C library, and when you are not sure. `/run/reboot-required`. A server that has been up for 900 days is a server with 900 days of holes.
- **Holding back:** `apt-mark hold`, and its price. Going back: an older version is only there if the mirror still has it (tried: `Version … was not found`).
- **By itself:** `unattended-upgrades`. What is there (tried): the settings say yes (`20auto-upgrades`), and nothing happens, because `apt-daily.timer` and `apt-daily-upgrade.timer` are disabled; two places, and both must agree. And a third: `Unattended-Upgrade::Origins-Pattern` allows Debian's own archives and not this one, so `unattended-upgrade --dry-run -v` says `No packages found that can be upgraded unattended` (tried, 7 s). `apt-cache policy` shows the origin, `o=Course`. A file of your own, `/etc/apt/apt.conf.d/52station`, with `Unattended-Upgrade::Origins-Pattern { "origin=Course"; };` is added to the list and does not replace it (tried).
- **Is it wise?** For security fixes of a stable release on one server: yes, and the reasons. For a hundred servers: first some, then the rest. Stories of updates gone wrong only if facts.md has them.
- **Task.** Nothing is upgradable; no process uses a deleted library or program (except `systemd-logind`, which may wait: accept both); updates of this source come by themselves every day. **Check:** `apt-get -s upgrade`, `/proc/*/maps` and `exe`, both timers enabled and active, `apt-config dump` has the two periodic settings and an origin that matches (parse the merged settings, not a file). Mistakes: only `apt update`; the upgrade without restarts; PID 1 forgotten; timers enabled and origin missing; `needrestart` installed and not listened to. Restarting the machine is a correct route: the check must pass after `sudo reboot` too.
- **`leaves.sh`**: the timers and the origin only, not the upgrade (a minute). Later lessons do not depend on versions.

## 9.4 Heartbleed, xz and trusting software (`heartbleed-and-xz`, article, 15 min)

An article: no steps, no checks, no lab folder, and it needs no machine. Models: `content/unix-history/linux-1991/`,
`content/unix-history/sco-and-linux-in-business/`, and guidelines section 3.3. About 2,500 words of text. Quotations only from
`docs/curriculum/linux/excerpts/heartbleed-and-xz.txt`; `pnpm check:quotes heartbleed-and-xz` compares them. Facts F-A17, F-A19, F-A32,
F-A33, F-A46 to F-A54.

**The question it answers.** When you type `apt install`, whom do you trust, and with what? Three cases, three different answers: an
honest mistake that nobody saw, a patient attacker whom everybody thanked, and a mistake of the distribution itself. The reader should
come away able to say which link of the chain failed in each, what a signature on a package does and does not prove, and what an
administrator of one server can sensibly do.

1. **Open on the bug itself.** The lines of 31 December 2011 that answer a heartbeat (F-A46), as code with marks: a number that came from the network, memory set aside by it, and `memcpy` with it. Ask the reader to find what is missing before the text says it. Then what the program does with a request that says 65,535 and sends one byte. **Build an interactive for this in the item's folder:** the request as bytes, a strip of the server's memory behind it (invented content, labelled as invented: another user's password, a cookie, part of a key), a slider or field for the claimed length, and the reply that comes back; then the same with the fix of 6 April 2014 switched on. It explains and does not attack: nothing is sent anywhere.
2. **The fix** as a document (F-A32), and the sentence of RFC 6520 that had asked for it all along, written by the same author. Two years, three months between the two commits.
3. **What it cost, and why nobody saw it.** F-A47, F-A48. The argument of Steve Marquess in his own words: US$2000 a year in donations, one person full time, "the mystery is why it hasn't happened more often". The Core Infrastructure Initiative. "With enough eyes" is not quoted: it is not in the facts file.
4. **xz, from the end.** Andres Freund, who is not a security researcher and says so, looks at a login that takes 0.807 s instead of 0.299 s (F-A19, F-A50). His report as a document. The learner has met `time` and `ssh localhost`.
5. **How it got there.** Slowly: 2021 to 2024 (F-A33). The two messages of June 2022 (F-A49) as documents, one after another. Treat Lasse Collin with respect: the mail is public and is the heart of the matter, and it is an account of a tired volunteer, not of a fool. Say plainly that nobody has shown who Jia Tan was; do not guess at a country or a service.
6. **How it was hidden** (F-A50): not in git but in the tarball that everybody downloads; test files that no test uses; only while a package is being built; only on x86-64. And how a compression library came to be inside an SSH server at all: a patch by the distributions, for systemd, which needs liblzma. That is a chain worth a figure: `sshd`, `libsystemd`, `liblzma`. The learner can look at it now: on gull `ldd /usr/sbin/sshd` shows neither, and the changelog says why (F-A51, one command to try).
7. **What Debian did in two days** (F-A51): the two changelog entries one above the other, and the odd version number `5.6.1+really5.4.5-1`, which 9.1 has given the learner the means to read. The bad versions never reached a stable release. That is what "stable" buys, and it was also luck: half a second.
8. **The third link** (F-A52). May 2006: a line in Debian's changelog, meant well, to quiet valgrind. May 2008: another line. Between them 32,768 possible keys. The same tool that made the trouble here found the trouble there: Freund mentions valgrind errors too. No sneering; the change had been asked about in public. (Do not write more than the facts say about who asked whom.)
9. **What a signature proves** (link to `<See item="packages/packages-and-repositories" />`): that this file is the one the distribution published. Not that the source was good, not that the binary was built from it. Reproducible builds close the second gap (F-A53). The first has no technical answer; F-A54.
10. **What to do on one server.** Short and concrete, and each with the reason from this article: software from the distribution's stable release first; security updates at once (`<See item="packages/updates" />`); fewer programs that listen; know what is installed, because on the day of the next one you will be asked whether you have it (`dpkg -l`, `ldd`, `apt list`); keys can be replaced, so know which you have. And if a project your work rests on has one tired maintainer, that is part of your system too.

Do not write: that Heartbleed was found by reading the code by chance; that anybody proved it was or was not used before April 2014
(leave it out); that xz was "almost" on every server; the word "hacker".

## 9.5 dnf, apk, pacman and building from source (`other-package-managers`, lesson, 14 min)

A lesson with one small task at its end. `dnf`, `apk` and `pacman` cannot run on gull. Their output comes from
`docs/curriculum/linux/captures/package-managers.txt`, word for word, and the lesson says where and when it was taken: 27 December
2026, the official images of Fedora 45, Alpine 3.25 and Arch. Shorten with a line `…`, never by rewriting. F-C08, F-D06, F-D26, F-D19.

- **Opens on** a login on a machine that is not Debian: `apt: command not found`. `cat /etc/os-release` first, `ID_LIKE` second.
- **The same six jobs, four times.** Install, remove, search, who owns this file, what is in this package, update everything: a table to keep, with `apt`/`dpkg`, `dnf`/`rpm`, `apk`, `pacman`. A `<Reference>`-like block that can be copied is better than prose. Make it an interactive only if it helps: choose a job and a family, and see the real transcript.
- **Then what is really different,** one thing for each, shown in the captures: `dnf history` and `undo`: an installation is a transaction that can be taken back. `apk`: small, `/etc/apk/world` is a list of what you asked for, and the system is made to match it. `pacman -Syu`: a release that never ends, and why `-Sy` without `u` breaks a machine. All of them sign: say who signs what (the package itself in RPM and Alpine and Arch; the index in Debian: 9.1). Check in the captures what they show, and write no more than that.
- **Packages without a distribution**, five lines: Flatpak and Snap (a program with all it needs), containers (chapter 21), `pip`, `npm`: names registered by anybody, no maintainer in between. What gets lost: one copy of a library to mend.
- **When there is no package: from source.** The station's own programs: `/usr/local/src/station`, with a `Makefile` (tried; `make` takes seconds). Read it: a target, what it needs, the commands; `make -n`; `make` again does nothing, `touch conf.h` and see what is made again. `make install PREFIX=$HOME/.local` against `/usr/local`, why never into `/usr`, `ldd` for what it was linked with.
- **In a `<Reveal>`: `./configure && make && make install`** with GNU `hello` from `/srv/mirror/source` (tried: `configure` 1 minute 55, because it starts a compiler for each of its questions; `make` 43 s): what `configure` asks and why it exists. `make install 2>&1 | tail`, `dpkg -S /usr/local/bin/hello`: nobody's. `make uninstall` works here, because the authors wrote it, and only as long as you keep the directory.
- **The price:** from now on you are the maintainer. Nobody tells you about the next hole (9.4).
- **Task.** A copy of `station-api` built from source under the learner's own `~/.local`, with one change they made: the version or text that `--help` prints, or a second name in the `Server:` header. Look at `api.c` for something small and safe, and choose. **Check:** the program is in `~/.local/bin`, is not the same as `/usr/local/bin/station-api`, belongs to the learner, answers on another port if the program allows that, and shows the change. The one in `/usr/local/bin` is as it was. Mistakes: built and not installed; installed over the running one with sudo; copied instead of built.
- **Ends on** the four questions for a new machine: which family, which release, where do packages come from, when was it last updated.
