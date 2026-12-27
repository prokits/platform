# Chapter 9: Packages and software

Briefs for the five items of `packages`. Read with [linux-item.md](../../../authoring/linux-item.md), [linux-lab.md](../../../authoring/linux-lab.md),
[facts.md](../facts.md) and the finished lessons of chapter 8. Titles, summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Files, owners, modes, links (3.x, 5.x), pipes and text tools, scripts, services and the journal (8.x). They
have read about distributions in 2.5, if they chose to.

**The thread.** Everything on gull came from somewhere. 9.1 opens a package and follows apt from a signature to the files; 9.2 puts
the web server on the machine; 9.3 closes the holes that three weeks without updates have left; 9.4 asks what the signature is worth;
9.5 does the same jobs on other people's machines, and builds a program without any package.

Tried on the machine in December 2026 and true there: everything marked (tried).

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
