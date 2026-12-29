# Chapter 23: Troubleshooting and incidents

Briefs for the four items of `incidents`, the end of the course. Read with [linux-item.md](../../../authoring/linux-item.md),
[linux-lab.md](../../../authoring/linux-lab.md), [facts.md](../facts.md) and the finished lessons of chapters 6, 8, 11, 13, 17 and 22. Titles,
summaries and minutes are in `content/linux-course.ts`.

**What the learner has.** Everything. Nothing in this chapter is a new command. What is new is that nobody says which chapter the fault belongs to.

**The thread.** So far each lab had one fault, of the kind the lesson had just explained. At night the telephone says "it does not work". 23.1 gives an order to
go by, which the learner has used for twenty chapters without its name: the three levels of every hint were its steps
([guidelines.md](../guidelines.md), section 7). 23.2 practises it on three faults that no log explains. 23.3 is the examination of the course: a service
that people need, several alarms at once, the clock running, and a report at the end. 23.4 is the last article.

**Tone.** The learner is on duty, not on trial. Every hint may be used. Nobody in these stories is stupid: tomas did what the instructions allowed.

**The machine must bring** (`internals-start`): the station as it is after 16.x, with nginx, TLS, firewall and restic; and nothing of 23.2 or 23.3. What is marked
(tried) was tried on 28 December 2026 on the machine of 8.5, without nginx: try the whole path again on the real one.

**Decided on 29 December 2026: 23.3 has no saved state of its own.** `sudo ~/drill start` on `internals-start` begins the incident when the learner is ready, so it can be repeated, its traces are just as real, and nobody downloads another machine. Its hours come from the clock that gull has at that moment, so the text of the lesson names none. The first plan was: **a saved state of its own, `drill-start`,** made from `internals-start` by playing its afternoon with the clock of gull (as `lab/net/afternoon.mjs` does): the
learner arrives twenty minutes after the change that started it all, and every trace of it is real.

**Lessons build on each other** only in what the learner knows. No `# after:` between them, no `leaves.sh`.

---

## 23.1 A method for when things break (`troubleshooting-method`, lesson, 14 min)

- **Opens on** 75 cents (F-A16). In 1986 the computer accounts at the Lawrence Berkeley laboratory were wrong by that much, and Clifford Stoll, an astronomer who managed the computers there, was asked to find out why. Stop there; the story ends at the end of the lesson. Question: who of us would have rounded it?
- **The six steps,** each with the question, the commands the learner has for it, and one line on what goes wrong when it is left out:
  1. **What exactly is wrong?** Who sees it, since when, always or now and then, and a number. "The display is broken" is not yet a fault; "`https://gull/api/latest` takes 60 s and then says 504, since 14:21, from desk and from gull" is.
  2. **What has changed?** (F-A110: "a working computer system tends to remain in motion until acted upon by an external force".) `journalctl --since`, `last`, `/var/log/apt/history.log`, `find /etc -newermt '2027-01-12 12:00'`, `systemctl list-timers`, and best of all `ansible-playbook --check --diff` (16.2): it compares the machine with its description.
  3. **Where on the way?** Draw the way of one reading: sensor, serial line, collector, file, API, nginx, firewall, network, page. Measure in the middle. One measurement halves what is left (F-A110: "bisection"). Nine places, at most four measurements.
  4. **One guess, one test.** The guess must say what you will see if it is wrong. "I think it is the firewall" is no test; "if it is the firewall, then `curl` on gull to the same address works" is.
  5. **Repair, one thing, and look at the symptom of step 1 again,** with the same command. Two changes at once, and you will never know which it was, nor what the other one broke.
  6. **Write it down:** what it was, how it was found, what would have shown it earlier.
- **`<HalveTheWay />`** (in the item's folder): the way with its nine places; the learner chooses where to measure, sees the real command and its real output (recorded on gull for four faults), and the part that is excluded turns grey. It counts the measurements. At the end: from left to right in order it is five on average, by halves three.
- **The most expensive moment is not in the list.** Before step 2 stands a question: does somebody need this **now**? Then make it work first, by any means, and look for the cause afterwards (F-A110, "Stopping the bleeding should be your first priority", and the pilots who first fly the aeroplane). But keep what will be gone: `journalctl -o export`, `ps`, `ss`, a copy of the state **before** the restart. A restart mends many things and explains none.
- **Hangs, refuses, denies.** A table that saves more time than any other in the chapter; have each made on gull (all known from earlier chapters):

  | You see | It means | Look at |
  |---|---|---|
  | `Connection refused`, at once | there is a machine, and nobody listens there | the service, its address |
  | nothing, for a long time | a packet is lost, or somebody is waiting | firewall, then `strace -p` |
  | `No route to host` | nobody has this address, or a firewall says so | `ip neigh`, routes |
  | `Permission denied` | somebody has decided | owner, ACL, AppArmor, capability: `journalctl -k` |
  | `No such file or directory`, but it is there | another name, another root, or its interpreter is missing | `strace`, `nsenter` |
  | 502 / 504 | nginx is well, the one behind it is not there / is silent | the API |
  | nothing in any log | the one who writes the log is not the one with the fault | one step along the way |

- **Two famous ones.** Told with the steps at the margin:
  - **Half a second** (F-A19, F-A33): Andres Freund noticed logins that took 0.8 s in place of 0.3 and wanted to know. A number for "normal", a number for "now", `perf`, `strace`: the learner could do every step today. It was a back door, on its way into the login of a great many servers. (9.4 tells the story of the project; here only how it was found.)
  - **27 minutes** (F-A112): Cloudflare. Thought it was an attack, because that is what they knew. A quarter of an hour until they knew which part it was, from what the processors were doing (22.4) and from `strace`. One rule had changed, three minutes before the first alarm.
  - The end of the 75 cents: nine seconds of computer time by somebody without an account, and months later a man in Hanover who sold what he found. The number was small; **that it was wrong at all** was the news.
- **What misleads** (short, each with an example the learner has met): the first odd thing is not always the fault (`sensor timeout` stands in the journal every forty minutes, since the first chapter); two things at the same time need not have to do with each other; what worked for somebody on the internet was another machine.
- **`<Quiz>` ×2.** One on "how would you know that you are wrong"; one on order: disk full, display wrong, backup failed: which first, and why? (The one that destroys something that cannot be got back.)
- **No check.** A `<Try>`: write "normal" down: `~/normal.txt` from 22.1, plus the time of a login and of a page.
- **Ends on:** three servers. No lesson says what they have.

## 23.2 Three broken servers (`broken-servers`, lab, 15 min)

`setup.sh` installs `/usr/local/sbin/patient`: `sudo patient 1`, `2`, `3` breaks one thing, and first mends the one before. The faults lie in it encoded (`base64`), with a sentence at the top: "You may read this. Then you have found where it says so, not where it is broken." For each: the complaint as somebody says it, nothing more; three hints on request; and at the end "How it was found", with the shortest way. **The learner's own way may be another one**: say so and mean it.

1. **"The display has not moved for five minutes."** (tried)
   - What one sees: every service is `active (running)`. `/latest` answers in 5 ms, with an old time. The file of today does not grow. The collector's journal: `sensor timeout`, every ten seconds, and nothing before that. The sensor is dead? Then the learner tries it: `echo R > /dev/ttyS1` and gets lines, or not, by turns.
   - What it is: tomas wanted to see what the sensor says, `cat /dev/ttyS1 > /tmp/sensor.log`, in a unit `sensor-debug`, and went home. Two read from one line, and each character goes to one of them only. In `/tmp/sensor.log` the missing readings stand in order, twice each (the collector asks again).
   - The shortest way: `sudo fuser -v /dev/ttyS1` or `lsof /dev/ttyS1`: `station-collect` **and `cat`**. A device is not a file: what one has read the other does not get.
   - Mended: `systemctl stop sensor-debug`; the next reading comes in ten seconds. How would you keep it from happening? `flock`, `TIOCEXCL`, a rule: who wants to see the line reads the file.
2. **"From desk the page shows no data. Everything runs."** (tried on gull itself)
   - What one sees: 504 after a minute. The API: `active`, `ss -lnt` shows it on 127.0.0.1:8080, `strace -p` stands in `accept4(3,`: **nobody ever arrives**. `curl http://127.0.0.1:8080/latest` on gull hangs too. `ping 127.0.0.1` answers. `ss -tan`: `SYN-SENT`. So a packet from gull to gull gets lost, and there is only one who throws packets away.
   - What it is: in `/etc/nftables.conf` the line `iif "lo" accept` is gone (somebody "tidied up" and loaded it again). The counter of what has been thrown away grows by one with each attempt.
   - The shortest way: hang, not refused (23.1's table), and on the machine itself: firewall. `sudo nft list ruleset`.
   - Mended: the line back **in the file**, `nft -c -f`, `systemctl reload nftables`. A rule only in the kernel fails the check: it is gone after the next start.
3. **"Everything is so slow today."** (tried)
   - What one sees: `sudo true` takes five seconds, `curl http://desk/` too, a second `ls` none at all. The table of 22.1 is green from top to bottom. No log says anything.
   - What it is: `/etc/resolv.conf` begins with a name server that does not exist (10.20.0.9), and the line `127.0.1.1 gull…` is gone from `/etc/hosts`, so that even gull has to ask for its own name. Each question waits for the first server until it gives up, then asks the second, which knows. (Tried with `timeout:1`: 1 to 3 s per name. Leave out the `options` line, then it is 5.)
   - The shortest way: what waits without working? `strace -r getent hosts desk`: `connect(… 10.20.0.9 …)`, `poll(…, 5000) = 0 (Timeout)`. `<TraceView path="~/dns.trace" recording="dns" />` (built) on this trace. Or: with a number for an address in place of a name it is quick.
   - Mended: both files. How did it get in? A line in `/etc/network/interfaces` or in the DHCP client would write it again at the next start: put the cause there (what does gull's network come from after chapter 11? look), and the check restarts it.
- **Check:** each by itself, and all three at the end: the symptom is gone, measured from outside (age of `/latest` under 25 s; from desk a 200 under a second; `getent hosts desk` under 0.3 s); the cause is gone from its file or unit; nothing else was thrown away for it (firewall on and still closed to 10.20.0.66, the collector's unit unchanged). No check on `~/found.md`, but ask for it: three times three lines, symptom, cause, what showed it.
- **Mistakes:** the firewall switched off (2); `systemctl restart station-collect` again and again (1: it helps never; say why); the API moved to another port (2); the name server's line set to 127.0.0.1; `desk` written into `/etc/hosts` (3: quick, and wrong again tomorrow for the next name).
- **`setup.sh`:** starts nothing; `patient` does. After a reset it is 0. Give the learner a way to have number 1 again.
- **Ends on:** in all three the services were "running". A green light says that a process exists, nothing more. Who tells you the rest? 23.3.

## 23.3 Project: an incident under time pressure (`incident-drill`, project, 45 min)

**The situation.** 12 January, a quarter past two; storm warning for tonight, and it is true: the wind of the lab rises from 13:00 and reaches gale force about 18:00 (`STORMS` in `src/lib/machine/weather.ts`). The harbour office has the display on the wall and decides by it who may still go out. pat is on the ferry. You are on duty. In `drill-start` the afternoon has begun without you:

| Time | What happened | Trace |
|---|---|---|
| 13:58 | tomas installs `camera.service` (a picture of the harbour every second, for the new page), enables it and goes for coffee | `auth.log`/journal of `sudo`, the unit, `systemctl` |
| 13:58 | its program connects to the API to announce its pictures, sends nothing and keeps the connection; when it breaks off it tries again after 20 s | `ss -tnp` |
| 14:01 | the API serves one caller at a time (22.1, patient 3). From here on the display gets nothing | nginx: `upstream timed out` |
| until 14:15 | 3 MB a picture (tried): the disk fills, about 180 MB a minute at most; adjust so that it is full **ten minutes after the learner's start** | `df` |

**`watchman`,** the monitoring of the harbour, is real and stands at the top of the page: a program of forty lines on desk that asks every fifteen seconds and writes when something **changes**: `display` (is `https://gull/api/latest` a 200, and is the reading younger than a minute?), `disk` (over 90 %), `backup` (is today's there?), `readings` (is the file of today growing?). It writes `ALERT` and, by itself, `OK`. **`<Pager />`** (in the item's folder, or in `src/components/linux/`) shows its list with the time on gull, the time since the first alarm, and which are open. Nothing on the page says what is broken. Reading the script is part of the lesson: this is what monitoring is, and the learner may keep it.

**What will happen,** and the page says beforehand that it can: more alarms will come while you work, and in the end the power may fail.

1. **14:15, `display`.** `systemctl restart station-api` helps, for twenty seconds (tried: the camera connects again). Who restarts it five times has five times twenty seconds: a mitigation that must be bought again and again. `ss -tnp | grep 8080` names the other end: `camera`.
2. **About 14:25, `disk`, then `readings`:** `cannot write …: No space left on device`. From now on readings are lost for ever. If the learner has stopped the camera before, this never comes, and the page says so at the end ("you were faster than the second alarm").
3. **`backup`** at the next run of its timer, if the disk is still full. Is a half archive lying there? (15.x: does the job leave one? Look, and make the report honest.)
4. **The power.** When all alarms are closed the learner says so: `drill done`. Then the page restarts gull. A camera that was only **stopped** is there again, and so are the alarms. `# restart` in the check does the same. This is the point of the project: *stopped, disabled, and not coming back* are three things.

**What the learner hands in.**

- **All four quiet for two minutes, also after the restart.**
- **The camera**: tomas needs it, not today. Its unit is disabled, not deleted, its pictures are away from `/` (moved to `/srv/archive`, or deleted with a reason), its unit and program are still there for tomas. A better answer, not asked for: it runs, with a limit on space and with a client that behaves.
- **The gap** in the readings is known: from when to when (`/day/…` counts `gaps`), and it is in the report. A line that was cut in two when the disk was full: is there one? Repair or name it.
- **`~/incident.md`**, with the headings of the task: What happened, Effect (who, from when to when), Time line (at least five lines with times, from the journals, not from memory), Causes (more than one), What helped and what did not, What we change (each with a name and a date). Checked is that the headings are there, that the time line has five times and that they lie in the afternoon. **Never the prose.** Then a model report to compare with, folded up, and five questions for one's own.

**The report** (F-A111). Before the learner writes: the paragraph on blame. "tomas filled the disk" is where the report begins, not where it ends. Why could a new service take the whole disk? Why did one silent caller stop the display? Why did nobody know for fourteen minutes? The eleven causes of Cloudflare's report (F-A112) as the example, four of them quoted in full; the expression itself is one of the eleven. Five causes here, at least: the camera's client; an API with one place; `/` and the readings on one disk; no quota; no alarm at 80 %, only at 90; the change made before a storm. Which would you mend first for one day's work?

**Order.** The lesson does not say which alarm comes first; its reference does, with reasons: display first (somebody decides by it **now**), and at once afterwards the disk, because what is not written is lost. Both have the same cause, and who has asked "what has changed?" (23.1, step 2) finds it in the first minute: `journalctl --since 13:50 -u '*'`, `systemctl list-units --state=running`, `find /etc -newermt 13:50`. Show both ways at the end, with their times.

- **Hints** three per alarm, as always, with a price of nothing.
- **Pause.** 45 minutes with a clock are long, and a page can be left. The clock is gull's own and stands still when the machine is paused. No score, no countdown: the time from the first alarm to the last `OK` is shown at the end beside "minutes in which readings were lost", and it is the learner's own business.
- **Checks** in stages: display; disk; readings; camera; after the restart; the report. Each says what it saw, not what to do.
- **Mistakes:** the API restarted, camera untouched; `kill` on the camera's program (`Restart=always`, 5 s); `systemctl stop` without `disable`; `/var/lib/camera/*` deleted while it runs (space for four minutes); the readings of old days deleted for space (the worst: say so at once, and give them back from the backup: `restic restore`, 15.4); the camera's unit deleted; `watchman`'s limit raised to 99 %.
- **Danger.** The disk of gull is full in the end: everything the checks need must work with 0 bytes free (they run as root: ext4 keeps 5 % for root, on gull? look: `tune2fs -l`), and `<Terminal>` too.
- **To be tried before writing:** the whole afternoon, three times: once quickly (cause first), once by symptoms, once by doing nothing. Put the three time lines into the reference.

**Ends on:** the certificate of the course is this file: `~/incident.md`. Then 23.4.

## 23.4 Where Linux runs, and where to go next (`linux-today`, article, 14 min)

**Written** on 28 December 2026 (`content/incidents/linux-today/`). It promises: a `watchman` with four questions in 23.3, a box called `box` in 21.1, two programs on one serial line in 23.2. The notes for it were:

- **Opens on** 19 April 2021 (F-L14): a helicopter of 1.8 kg (only if a fact has it) rises on Mars. On board: Linux, on a chip made for telephones. Photograph P23. "This the first time we'll be flying Linux on Mars." (sic)
- **Then the other sentence:** "it probably never will support anything other than AT-harddisks, as that's all I have :-(" (F-L02), August 1991. Between the two lie thirty years; chapter 2 told them.
- **Where it runs,** with figures and one chart (`<Shares>`, in the item's folder), each with the month beside it: the 500 fastest computers, all since November 2017 (F-C11); telephones, Android (F-L38, F-C14); web servers (F-C12), and what W3Techs can and cannot see; the desktop, 6 % (F-C13): honest, small, growing. What the figures count, and what not.
- **Under other names:** Android, ChromeOS, routers, televisions; robots (F-C10: ROS 2 has Ubuntu as its first platform: the bridge to the site's other courses). Only with facts.
- **What you have now.** Not a list of chapters: ten things that the learner could not do in chapter 1 and can now, each a link (`<See>`): find the program that eats the disk; read a trace; build a box out of a directory; bring a server back from nothing; ….
- **What this course has left out,** from section 13 of the course plan, each with one sentence on what it is for and where to begin: monitoring with Prometheus and central logs; Kubernetes; the cloud; databases; IPv6 in earnest; SELinux in practice; kernel development; mail. No links to shops.
- **Four ways on:** administrator (a server of one's own, with a domain, that somebody needs; RHCSA, LFCS or LPI if an employer asks); developer below the surface (*The Linux Programming Interface*; the kernel's own beginner's list, F-L… of 19.6); robots; security. For each: the next thing to **do**, and one book.
- **The best next step is a machine of one's own** that somebody uses. Then come the real questions. The optional guide to install Debian in a virtual machine.
- **How to ask:** `man`, `/usr/share/doc`, the distribution's own documentation, then people: what one wanted, what one did, what happened, which version. That is step 1 of 23.1.
- **Ends on** the first thing the learner typed in 1.1, and what they would type today. No congratulations with confetti.
- **Sources** at the end; every figure with its month.

---

## Programs

The camera, as it was tried (the real one should be in C or Python, with a name of its own in `ps`):

```sh
#!/bin/bash
# Tells the station that a picture is there, and keeps the pictures.
exec 3<>/dev/tcp/127.0.0.1/8080
mkdir -p /var/lib/camera
while :; do
  dd if=/dev/urandom of=/var/lib/camera/$(date +%H%M%S).jpg bs=64k count=48 status=none
  sleep 1
done
```

With it (tried): `/latest` does not answer from the first second on; `ss -tlnp` counts the callers that wait (`LISTEN 6`); 3 MB a second or less: 225 MB free became 84 in a minute;
after `systemctl restart station-api` the display is back at once, and the old connection stands there as `CLOSE-WAIT`.
