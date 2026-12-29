# Chapter 16: Configuration management with Ansible

Briefs for the four items of `config-management`. Read with [linux-item.md](../../../authoring/linux-item.md),
[linux-lab.md](../../../authoring/linux-lab.md), [facts.md](../facts.md) and the finished chapters 8 to 15. Titles, summaries and minutes
are in `content/linux-course.ts`.

**What the learner has.** A server they built by hand over nine chapters: two units and a timer, an account, nginx with HTTPS, a
firewall, SSH settings, a sudo rule, a nightly backup. Nobody could build it again. It was entered on 3 January, and 14.2 said what that
means.

**The thread.** Write gull down so that a program can read it, and then prove it: at the end there is an empty Debian, and forty minutes
later the harbour has its page back. 1.1 has shown a time-lapse of this moment.

**The machines.** desk has `ansible-core` 2.19 and drives gull over SSH with the key of 12.2; on gull it needs Python (3.13, there).
`sudo` on gull: `ansible-playbook -K` asks for the password; the lessons' `setup.sh` allows `learner` to use sudo without one **only for
these lessons**, by `/etc/sudoers.d/ansible`, and the text says what that means (whoever has desk's key has root on gull) and what others
do.

**It is slow here** (tried, with a busy computer): Python on an emulated processor. `ansible --version` 4 to 9 s, a ping 10 s, each task
of a playbook 5 to 8 s, each item of a loop 3 to 4 s, a syntax check 6 s, all facts 19 s. A playbook of six tasks: 60 s the first time,
44 s the second. So: `gather_facts: false` unless needed; `pipelining = true`; SSH's `ControlPersist`; `interpreter_python =
/usr/bin/python3`, which also silences a warning; packages as one list and not a loop; `--start-at-task`, `--tags`. Say at the start of
16.2 that a run takes about a minute and what it takes on real machines, and give the learner something to predict while it runs: "which
of these will say *changed*?". Never more than one full run per step.

**Lessons build on each other:**

| Item | `# after:` | Leaves (`leaves.sh`) |
|---|---|---|
| 16.1 | ssh/ssh-basics, ssh/ssh-keys | `~/station/ansible.cfg` and `hosts.ini` on desk |
| 16.2 | as 16.1, and ansible-basics | `~/station/site.yml`, the reference playbook of that lesson |
| 16.3 | as 16.2, and playbooks | `~/station/` with roles, as 16.4 wants it |
| 16.4 | its own pair of machines | nothing; the end of the level |

Everything marked (tried) was tried on 27 December 2026. Print it again for the lesson.

---

## 16.1 Configuration management and Ansible (`ansible-basics`, lesson, 14 min)

- **Opens on** a question about gull: which files have you changed since chapter 8? Let the learner write down what they remember, then look (tried in parts): `sudo dpkg -V | grep ' c '`, files in `/etc` that no package owns, `systemctl list-unit-files --state=enabled` against the preset, `apt-mark showmanual`. More than anybody remembers. That list is the documentation gull does not have.
- **Three ways to write it down:** a page of notes (out of date next week), a shell script, a description. **The script's trouble:** run it twice. `echo … >> file`, `useradd`, `mkdir`: have the learner say what a second run does. Doing (steps) against saying what should be (state): *idempotent*.
- **An interactive in the item's folder:** a machine as five facts (package, account, line in a file, directory, service) and two columns: script and description. Start from three different states: empty, half done, done by hand but wrong; run both; run again. What each leaves.
- **Where it comes from:** CFEngine 1993, Puppet 2005, Ansible 2012 (F-A29); its name (F-A103). Push over SSH and nothing installed on the other side, against an agent that asks a server.
- **Inventory and first contact** (tried): `ansible.cfg`, `hosts.ini` with a group `servers`, `ansible gull -m ping`: `pong`. It is not ICMP: it logged in, ran Python and answered. `-vvv` shows what happened: a temporary directory, a module sent over as a program, JSON back. `<WireView>`: port 22 and nothing else.
- **Ad-hoc commands** (tried): `ansible servers -b -m command -a id`: `CHANGED`: for `command` Ansible cannot know, so it says changed. `-m apt -a 'name=ncdu state=present'` twice: `changed`, then `ok`. `-m setup -a 'gather_subset=!all,!min,distribution'`: facts.
- **Modules** are the vocabulary: `ansible-doc -l | wc -l`, `ansible-doc -s copy`. Eight that do most of the work here: `apt`, `user`, `group`, `file`, `copy`, `template`, `lineinfile`, `systemd_service`. And the last resort, `command`.
- **YAML in one screen:** lists, maps, indentation, why `mode: "0644"` has quotation marks (without: a number, and in YAML 1.1 an octal one), `yes`, `no`, a colon in a text. Show the error message of one real mistake (tried: it names file, line and column).
- **Recall:** which of these five is a state, which is a step?

## 16.2 Writing a playbook (`playbooks`, lab, 15 min)

- **`setup.sh`**: the pieces of gull as files on desk in `~/station/files/`: units, sandbox drop-in, site file, `station.conf`, taken from the reference (not from gull: the learner may have done it otherwise; say so). And **drift** on gull, once: `station.conf` with a wrong unit again, `/srv/team` with mode 0755.
- **Opens on** 16.1's list, sorted: packages, accounts, directories, files, services. That is also the order in which a machine is built, and why.
- **One play, one task, one run.** Then the second task. Grow it with the learner to about eight: package nginx; group and account `station`; `/srv/team` with mode `"3775"`; `station.conf` with `copy`; the two units; the services enabled and started. `name:` in full sentences that say the state ("The collector runs"): the output becomes readable by itself.
- **`--check --diff` first** (tried, 52 s for six tasks): what would change, as a diff. It finds the drift that nobody knew about: this is the moment the lesson is for. Then for real, then again: `changed=0`. That is the proof.
- **Reading the recap** (tried): `ok=7 changed=6 unreachable=0 failed=0`. Red, yellow, green.
- **Order matters:** a unit before its account exists; `daemon_reload: true` when a unit has changed. When a task fails, everything after it is not done and nothing is rolled back. Correct it and run the whole again: that is why it has to be repeatable.
- **When there is no module:** `command` with `creates:` or `changed_when:`. A playbook that says `changed` every time is a playbook that nobody reads.
- **Task.** `~/station/site.yml` brings gull to the state of the list and a second run changes nothing. **Check** (about a minute; say so): `--syntax-check`; no `shell` or `command` task where a module does it; then it breaks three things that the playbook is to repair (a mode, a line in `station.conf`, a stopped service), runs it, looks at gull, and runs `--check`: `changed=0`. Keep it under 3 minutes. **Mistakes:** `shell: echo >>`; `state: latest`; `mode: 644`; started and not enabled; `become` forgotten; written on gull itself; hand-repaired drift with no task for it.

## 16.3 Templates, handlers and roles (`templates-and-roles`, lab, 15 min)

- **Opens on** a second station: the harbour wants one at the lighthouse. The same but for port, units, names. Copy the playbook? Two copies are never the same for long.
- **Variables and Jinja2** (tried): `station.conf.j2` with `{{ station_port }}` and a loop over people; `--check --diff -e station_port=9090` shows exactly one line. **An interactive in the item's folder, or `<CommandParts>`:** template on the left, variables in the middle, result on the right; change a value and see the file. `{{ ansible_managed }}` at the top: whoever edits it on gull is warned.
- **Where a variable gets its value:** role defaults, group, host, command line; the nearer wins. No more than four levels; the manual has twenty-two (only if you check the number).
- **Handlers:** the API must be restarted when its settings change, and only then. `notify`. They run once, at the end, however often they are called. What if a later task fails? They do not run, and the next time nothing has "changed" any more: the settings are new and the service has the old ones. `--force-handlers`, and why it matters. A `<Quiz>`.
- **`validate:`** (tried): `validate: nginx -t -c %s` does not work for a part of a file; `visudo -cf %s` and `sshd -t -f %s` do. A template with a mistake never reaches the place.
- **Secrets:** restic's password does not belong in git. `ansible-vault encrypt_string`, 7 s here (tried: `$ANSIBLE_VAULT;1.1;AES256`), `--vault-password-file`. The value still shows with `-v`: `no_log: true`.
- **Roles:** `roles/station/{tasks,handlers,templates,files,defaults}/main.yml`: a playbook of four lines, and folders with fixed names. Move the tasks of 16.2 there. What becomes a role: `base` (accounts, ssh, sudo, firewall), `station`, `web`, `backup`. The learner makes `station` and gets `web` as a finished one to read; the others come in 16.4.
- **git:** `git init` in `~/station`, one commit (desk has git if the image has it; check). From now on the history of the server is in one place, with reasons.
- **Task.** The role `station` with a template and a handler; the port is a variable; a run changes nothing on gull; with `-e station_port=8090 --check` the diff shows the change and the handler would run. **Check:** layout, no fixed port in the template, a run in check mode, a real run with another port in a throw-away target directory if possible (`station_conf_path`), else on gull and back. **Mistakes:** handler in `tasks/`; `notify` with another name than the handler's (it fails loudly: print it); restart as a plain task, so that it always restarts; secrets in `defaults`; template owned by learner.

## 16.4 Project: rebuild the server from nothing (`rebuild`, project, 60 min)

- **Its own pair of machines** (saved state `blank-start`; gull is built, desk still wants what is listed here): gull is a fresh Debian 13 with the same name and address, new host keys, `learner` with desk's key and sudo, the local package source, Python, and nothing else: no station, no nginx, no accounts, no data, an empty second disk. desk has `~/station/` as 16.3 leaves it, with the roles `station` and `web`; the authority of 13.4 in `~/ca`; the restic repository of last night in `/srv/backup/gull` with its password in the learner's vault; and the station's sources in `~/station/files/`.
- **About the new gull** (tried on 28 December 2026): 09:00 on 6 January 2027. nginx and restic come from its own package source and nginx starts by itself. `python3-apt` is there. The account `station` gets uid 989, not 988: what restic brings back belongs to a number. So the reference says `uid: 988` in its task for the account (chapters 17 to 23 count on that number too), and the lesson says why. A reload empties gull but for the home directory, and the playbook brings it back: say so on the page. Packages with Ansible: 160 s on a busy computer, half of that on a quiet one.
- **The page of the project:** gull was entered on 3 January. Today it is given up. What is known to be good: what you wrote down, and the backup of before. The goal in one sentence: at the end `<DeskBrowser>` shows the wind at `https://gull.station.internal/`, with last year's readings in place, and the auditor of 14.6 has nothing to say.
- **Stages,** each checked on its own, so that nobody waits for a whole run: 1. reach it (host key has changed: 12.1's warning, and this time you know why); 2. `base`: accounts, groups, SSH, sudo, firewall, with the way back in mind; 3. `station`: account, programs built or copied, units, timer; 4. data from restic: *which* snapshot? The one from before 3 January for `/etc`-like things, the newest for the readings, and why data and programs are treated differently; `/home/pat` and its key are not restored; 5. `web`: nginx, a new certificate (the old key was on the entered machine: 13.4), the redirect; 6. `backup`: restic again, to the same repository, with a new key for desk's account; 7. the second run changes nothing.
- **Decisions** the learner has to make and write into `~/station/README.md`, one line each: what is restored, what is made anew, which secrets are replaced (host keys, certificate, restic's password, backup key, learner's password), which not and why.
- **Then the checker breaks three things** (announced, one after another, at the learner's word): a changed unit file, a deleted account, a firewall rule by hand. The answer to all three is the same command. How long did it take? Compare with chapter 8.
- **Check,** by stage and as a whole (labs.md, section 8.4): services, page and API over HTTPS with the chain, accounts and groups, firewall by probes, `sshd -T`, backup timer and one run of it, readings with checksums, no foreign key anywhere, `--check` with `changed=0`. A full run of the reference takes 3 to 4 minutes: measure it, and keep the number of tasks near thirty.
- **Hints** by stage, two each. **Mistakes** for `lab/test.mjs`: the foreign key restored with `/home`; the old certificate's key restored; everything done by hand on gull (a second run in check mode shows it); firewall before SSH works; readings owned by root; restic's old key.
- **At the end:** the certificate page of the Administration level, the time it took, what a real team would add (tests on a throw-away machine, more than one server, images). And one honest line: the collector lost the readings of the hours in between.
