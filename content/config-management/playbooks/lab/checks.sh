# on: desk
# A run of Ansible takes too long for a check. So this one reads the playbook in the way Ansible reads it, and then the last
# run in ansible.log. gull is asked at the end.
check_playbook() {
  cd "$HOME_L/station" 2> /dev/null || cd "$HOME_L"
  [[ ! -e files/station.conf ]] || tell WANTED "$(sha files/station.conf)"
  python3 - <<'PY'
import os, re, shlex, sys, time
import yaml

def stage(title): print(f"\x01S{title}")
def fail(message):
    print(f"\x01F{message}")
    sys.exit(0)

SETTINGS = "/etc/station/station.conf"
stage("Ansible can read the file `site.yml`")
if not os.path.exists("site.yml"):
    fail("There is no file `site.yml` in the directory `~/station` on desk. The step “Write your first playbook” shows how it begins.")
text = open("site.yml", encoding="utf-8", errors="replace").read()
try:
    plays = yaml.safe_load(text)
except yaml.YAMLError as error:
    mark = getattr(error, "problem_mark", None)
    where = f" The problem was noticed in line {mark.line + 1}, but the cause can also be the line above." if mark else ""
    fail(f"The file `site.yml` is not correct YAML.{where} `ansible-playbook --syntax-check site.yml` shows you the place.")
if not isinstance(plays, list) or not all(isinstance(play, dict) and "hosts" in play for play in plays):
    fail("The file `site.yml` is not a playbook yet. It has to begin with a line that starts with a hyphen, and the line `hosts: servers` belongs to it.")

# The tasks of all plays, also those in a block or in another file, each with its module, its arguments and "as root or not".
WORDS = {"name", "when", "become", "become_user", "register", "loop", "with_items", "notify", "tags", "vars", "changed_when", "failed_when",
         "check_mode", "diff", "ignore_errors", "no_log", "args", "environment", "delegate_to", "run_once", "until", "retries", "delay"}
yes = lambda value: value is True or str(value).lower() in ("yes", "true", "on", "1")
tasks = []
def collect(entries, root):
    for task in entries or []:
        if not isinstance(task, dict):
            fail("One entry below `tasks` is not a task. Look at the hyphens and at the indentation in `site.yml`.")
        as_root = yes(task["become"]) if "become" in task else root
        if "block" in task:
            collect(task["block"], as_root)
            continue
        module = next((key for key in task if key not in WORDS), None)
        if module is None:
            fail(f"The task “{task.get('name', 'without a name')}” does not name a module. The line with the module, for example `file:`, belongs directly below `name`, and in the same column.")
        given, module = task[module], module.split(".")[-1]
        if module in ("import_tasks", "include_tasks"):
            file = given.get("file") if isinstance(given, dict) else given
            try:
                collect(yaml.safe_load(open(str(file))), as_root)
            except (OSError, yaml.YAMLError):
                fail(f"`site.yml` names the file `{file}`, but this file cannot be read.")
            continue
        words = {}
        if isinstance(given, str):
            try: parts = shlex.split(given)
            except ValueError: parts = []
            words = dict(part.split("=", 1) for part in parts if "=" in part)
        args = {**(task.get("args") or {}), **(given if isinstance(given, dict) else words)}
        tasks.append({"name": task.get("name") or module, "module": module, "args": args, "task": task, "root": as_root})
for play in plays:
    if not isinstance(play.get("tasks") or [], list):
        fail("Below `tasks`, every task has to begin with a hyphen.")
    if not re.search(r"\b(all|servers|gull)\b", str(play["hosts"])):
        fail(f"The line `hosts: {play['hosts']}` in `site.yml` does not name gull. The group in your inventory is called `servers`.")
    for part in ("pre_tasks", "tasks", "post_tasks"):
        collect(play.get(part), yes(play.get("become")))
if not tasks:
    fail("The file `site.yml` does not contain any tasks yet.")

stage("Every task describes a state and not a step")
for task in tasks:
    name, module, args = task["name"], task["module"], task["args"]
    if module in ("shell", "command", "raw", "script") and not ({"creates", "removes"} & set(args) or "changed_when" in task["task"]):
        fail(f"The task “{name}” uses the module `{module}`. It runs its command again with every run, and always reports `changed`. Use the module that describes the state: `copy` for a file, `apt` for a package, `systemd_service` for a service or a timer.")
    if args.get("state") == "latest":
        fail(f"The task “{name}” contains `state: latest`. Then one of the next runs will install a new version, without anybody having decided it. `state: present` only means that the package is installed.")
    if args.get("state") in ("restarted", "reloaded"):
        fail(f"The task “{name}” contains `state: {args['state']}`. This is a step, and it happens again with every run. The state that you want is `started`.")
wrong = re.search(r"^\s*mode:\s*([1-7]\d{2,3})\s*(#.*)?$", text, re.M)
if wrong:
    fail(f"In `mode: {wrong[1]}`, the quotation marks are missing. Without them, Ansible reads an ordinary number and sets different permissions. Write `mode: \"{wrong[1]}\"`.")
config = open("ansible.cfg").read() if os.path.exists("ansible.cfg") else ""
if not re.search(r"^\s*become\s*=\s*(true|yes|1)", config, re.M | re.I):
    for task in tasks:
        if not task["root"]:
            fail(f"The task “{task['name']}” does not run as root, so it cannot change anything in `/etc` or `/srv` on gull. Add the line `become: true` to the play, below `hosts`.")

def find(modules, keys, value):
    for task in tasks:
        if task["module"] not in modules: continue
        for key in keys:
            given = task["args"].get(key)
            given = given if isinstance(given, list) else str(given).split(",")
            if "{{ item }}" in given: given = task["task"].get("loop") or task["task"].get("with_items") or []
            if value in [str(one).strip().rstrip("/") for one in given]: return task

stage("The tasks for `/srv/team` and `station.conf` are in the file")
if not find(["file"], ["path", "dest", "name"], "/srv/team"):
    fail("The file `site.yml` does not contain a task with the module `file` for the directory `/srv/team`. You have written it in the step “Write your first playbook”.")
if not (find(["copy", "template", "lineinfile"], ["dest", "path"], SETTINGS) or find(["copy"], ["dest"], "/etc/station")):
    fail(f"The file `site.yml` does not contain a task for `{SETTINGS}`. You have added it in the step “Add a second task”.")

stage("A task describes the package `ncdu`")
package = find(["apt", "package"], ["name", "pkg"], "ncdu")
if not package:
    fail("The file `site.yml` does not contain a task for the package `ncdu` yet. The module is `apt`, and it needs the lines `name` and `state`.")
if package["args"].get("state", "present") not in ("present", "installed"):
    fail(f"The task for `ncdu` contains `state: {package['args']['state']}`. The package should be installed, so the state is `present`.")

stage("A task describes the timer")
timer = find(["systemd_service", "systemd", "service"], ["name", "unit"], "station-archive.timer")
if not timer:
    other = find(["systemd_service", "systemd", "service"], ["name", "unit"], "station-archive") or find(["systemd_service", "systemd", "service"], ["name", "unit"], "station-archive.service")
    fail("The task names the service `station-archive`, but the timer decides when it runs. Write the full name `station-archive.timer`." if other
         else "The file `site.yml` does not contain a task for `station-archive.timer` yet. The module is `systemd_service`.")
if not yes(timer["args"].get("enabled")):
    fail("The task for the timer does not say that it should start together with gull. After the next restart of gull, nobody would archive the old readings. Add the line `enabled: true`.")
if timer["args"].get("state") != "started":
    fail("The task for the timer does not say that it should be running now. With `enabled: true` alone, it would only start after the next restart of gull. Add the line `state: started`.")

stage("The last run has changed nothing")
# One run of ansible-playbook has one process number, and ends with a line of numbers for each server.
runs, seen = [], {}
if os.path.exists("ansible.log"):
    for line in open("ansible.log", encoding="utf-8", errors="replace"):
        head = re.match(r"(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d),\d+ p=(\d+) \S+ n=ansible \w+\| (.*)", line)
        if not head: continue
        when, process, rest = head.groups()
        if rest.startswith("TASK ["): seen[process] = seen.get(process, 0) + 1
        counts = re.match(r"gull\s*: (ok=.*)", rest)
        if counts:
            numbers = {key: int(value) for key, value in re.findall(r"(\w+)=(\d+)", counts[1])}
            runs.append((time.mktime(time.strptime(when, "%Y-%m-%d %H:%M:%S")), seen.pop(process, 0), numbers))
if not runs:
    fail("The file is complete, but you have not run it yet. Run `ansible-playbook site.yml` in the directory `~/station`.")
when, count, numbers = runs[-1]
if numbers["unreachable"]:
    fail("In the last run, Ansible could not log in to gull. Try `ssh gull hostname` first. If it asks for a passphrase, `ssh-add` helps.")
if numbers["failed"]:
    fail("The last run stopped at a task that failed. The reason is in the output, in the line that begins with `[ERROR]`. Correct `site.yml`, and run it again.")
if when < int(max(os.path.getmtime(file) for file in ("site.yml", "files/station.conf") if os.path.exists(file))):
    fail("You have changed the files after the last run, so gull does not have the newest version yet. Run the playbook again.")
if count < len(tasks):
    fail("The last run did not contain all tasks. Run the whole playbook with `ansible-playbook site.yml`.")
if numbers["changed"]:
    fail(f"The last run still reports `changed={numbers['changed']}`. This is right for the first run. Run the playbook once more, to show that nothing is left to do.")
PY
}

# on: gull
check_playbook() {
  local now
  stage "gull is in the state that you have described"
  now="Somebody has changed it after your last run. Run the playbook again."
  [[ $(owner /srv/team) == root:devs && $(mode /srv/team) == 3775 ]] || fail "The directory \`/srv/team\` belongs to \`$(owner /srv/team)\` and has the mode $(mode /srv/team). It should belong to \`root:devs\` and have the mode 3775. Compare this with your task."
  grep -qE '^units[[:space:]]*=[[:space:]]*metric[[:space:]]*$' /etc/station/station.conf || fail "In \`/etc/station/station.conf\` on gull, the line \`units = metric\` is missing. Look at \`~/station/files/station.conf\` on desk."
  [[ -z $WANTED || $(sha /etc/station/station.conf) == "$WANTED" ]] || note "The file \`station.conf\` on gull is not the same as the one on desk, but the unit is right."
  dpkg-query -W -f '${db:Status-Status}' ncdu 2> /dev/null | grep -qx installed || fail "The package \`ncdu\` is not installed on gull. $now"
  systemctl is-enabled -q station-archive.timer || fail "The timer \`station-archive.timer\` does not start together with gull. $now"
  systemctl is-active -q station-archive.timer || fail "The timer \`station-archive.timer\` is not running on gull. $now"
}
