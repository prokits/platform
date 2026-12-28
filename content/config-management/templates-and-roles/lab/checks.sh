# on: desk
# A run of Ansible takes too long for a check. So this one reads the files in the way Ansible reads them. After that come the
# history in git, and gull.
check_settings() {
  cd "$HOME_L/station" 2> /dev/null || cd "$HOME_L"
  python3 - <<'PY' || return 0
import glob, os, re, sys
import yaml

def stage(title): print(f"\x01S{title}")
def fail(message):
    print(f"\x01F{message}")
    sys.exit(1)

class Loader(yaml.SafeLoader): pass
Loader.add_constructor("!vault", lambda loader, node: "encrypted")
Loader.add_constructor("!unsafe", lambda loader, node: loader.construct_scalar(node))

def load(file, wanted):
    try:
        data = yaml.load(open(file, encoding="utf-8", errors="replace"), Loader)
    except OSError:
        return None
    except yaml.YAMLError as error:
        mark = getattr(error, "problem_mark", None)
        where = f" The problem was noticed in line {mark.line + 1}." if mark else ""
        fail(f"The file `{file}` is not correct YAML.{where} Compare the columns with the lines above it.")
    if data is not None and not isinstance(data, wanted):
        fail(f"The file `{file}` does not have the right form. " + ("It has to be a list, so each entry begins with a hyphen." if wanted is list else "It needs lines with a name, a colon and a value."))
    return data

ROLE = "roles/station"
SETTINGS = "/etc/station/station.conf"
short = lambda name: str(name).split(".")[-1]

stage("The playbook uses the role `station`")
plays = load("site.yml", list)
if plays is None:
    fail("There is no file `site.yml` in the directory `~/station` on desk. The step “Sort the tasks into roles” shows its contents.")
roles = [role.get("role", role.get("name")) if isinstance(role, dict) else role for play in plays if isinstance(play, dict) for role in play.get("roles") or []]
text = open("site.yml", encoding="utf-8", errors="replace").read()
if "station" not in roles and not re.search(r"(import|include)_role:.*\n?.*\bstation\b", text):
    fail("The file `site.yml` does not use the role `station`. It needs the line `roles:`, and below it the entry `- station`. The step “Sort the tasks into roles” shows the whole file.")

stage("Ansible makes `station.conf` from your template")
tasks = load(f"{ROLE}/tasks/main.yml", list)
if tasks is None:
    fail(f"The file `~/station/{ROLE}/tasks/main.yml` is missing, so the role has no tasks. This page gives you a new one if you move the directory `~/station/roles/station` to another place and reload the page.")
flat = []
def collect(entries):
    for task in entries or []:
        if isinstance(task, dict):
            collect(task["block"]) if "block" in task else flat.append(task)
collect(tasks)
def module(task, *names):
    return next((task[key] for key in task if short(key) in names), None)
def given(args, *keys):
    if isinstance(args, str): args = dict(part.split("=", 1) for part in args.split() if "=" in part)
    return next((str(args[key]) for key in keys if isinstance(args, dict) and key in args), "")
mine = [task for task in flat if given(module(task, "template"), "dest").rstrip("/") in (SETTINGS, "/etc/station")]
copies = [task for task in flat if given(module(task, "copy"), "dest").rstrip("/") == SETTINGS]
if copies:
    fail("The task for `station.conf` still uses the module `copy`. This module does not fill in any values, so gull would get the text `{{ interval_s }}` instead of a number. Write `template:` instead of `copy:`.")
if not mine:
    fail(f"The role does not contain a task with the module `template` for the file `{SETTINGS}`.")
source = given(module(mine[0], "template"), "src")
file = next((path for path in (f"{ROLE}/templates/{source}", f"{ROLE}/{source}", source) if os.path.isfile(path)), None)
if not file:
    fail(f"The task names the template `{source}`, but there is no such file in `~/station/{ROLE}/templates`. The directory contains: {', '.join(sorted(os.listdir(f'{ROLE}/templates'))) if os.path.isdir(f'{ROLE}/templates') else 'nothing, because it does not exist'}.")
line = re.search(r"^\s*interval_s\s*=\s*(.*?)\s*$", open(file, encoding="utf-8", errors="replace").read(), re.M)
if not line:
    fail(f"The template `{source}` does not contain a line that begins with `interval_s =`.")
variable = re.fullmatch(r"\{\{\s*(\w+)\s*(\|.*)?\}\}", line[1])
if not variable:
    fail(f"In the template, the line for the interval says `{line[1]}`. It should contain the variable `{{{{ interval_s }}}}`, so that each server can have its own value.")
name = variable[1]

stage("All servers of the group measure every five seconds")
# From the weakest place to the strongest: the last one that says something wins.
places = [f"{ROLE}/defaults/main.yml", *sorted(glob.glob("group_vars/all*")), *sorted(glob.glob("group_vars/servers*")), *sorted(glob.glob("host_vars/gull*")), f"{ROLE}/vars/main.yml"]
value, found = None, None
for place in places:
    for path in sorted(glob.glob(place + "/*")) if os.path.isdir(place) else [place]:
        data = load(path, dict)
        if data and name in data: value, found = str(data[name]).strip(), path
if value is None:
    fail(f"No file gives a value to the variable `{name}`. Write the usual value into `roles/station/defaults/main.yml`, and the new value into `group_vars/servers.yml`.")
if value != "5":
    fail(f"The variable `{name}` still has the value {value}, and it comes from the file `{found}`. Write the line `{name}: 5` into the file `group_vars/servers.yml`. A value that you give with `-e` only counts for this one run.")

stage("A handler restarts the collector")
for task in flat:
    if given(module(task, "systemd_service", "systemd", "service"), "state") in ("restarted", "reloaded"):
        fail(f"The task “{task.get('name', 'without a name')}” is in the file `tasks/main.yml`, so it restarts a service in every run. Move it into the file `handlers/main.yml`. Then it only runs if another task calls it.")
handlers = load(f"{ROLE}/handlers/main.yml", list)
if not handlers:
    fail(f"The role does not have any handlers yet. They belong in the file `~/station/{ROLE}/handlers/main.yml`.")
as_list = lambda value: value if isinstance(value, list) else [value] if value else []
handlers = [one for one in handlers if isinstance(one, dict)]
def restarts(handler):
    args = module(handler, "systemd_service", "systemd", "service")
    names = [str(one) for one in as_list(handler.get("loop") or handler.get("with_items"))] if "item" in given(args, "name", "unit") else [given(args, "name", "unit")]
    return given(args, "state") == "restarted" and any(re.fullmatch(r"station-collect(\.service)?", one) for one in names)
right = [one for one in handlers if restarts(one)]
if not right:
    fail("No handler restarts the service `station-collect`. The handler needs the module `systemd_service`, with `state: restarted` and the name of the service.")
known = {str(word) for one in right for word in [one.get("name"), *as_list(one.get("listen"))]}
called = [str(word) for word in as_list(mine[0].get("notify"))]
if not called:
    fail(f"The task for `station.conf` does not call the handler. Add the line `notify: {right[0].get('name')}` to this task, in the same column as `template:`.")
if not known & set(called):
    fail(f"The task calls the handler “{called[0]}”, but your handler has the name “{right[0].get('name')}”. The two names have to be exactly the same.")
PY

  local dir=$HOME_L/station file
  stage "Your files are in git, and the password of the vault is not"
  repo() { as "$L" git -C "$dir" "$@" 2> /dev/null; }
  [[ -d $dir/.git ]] || fail "The directory \`~/station\` is not a git repository yet. The step “Keep the history with git” shows the commands."
  repo rev-parse -q --verify HEAD > /dev/null || fail "The repository does not contain a commit yet. \`git add .\` chooses the files, and \`git commit\` saves them."
  [[ -z $(repo log --all --format=%h -- vault.pass) ]] || fail "The file \`vault.pass\` is in one of your commits. Everybody who gets a copy of the repository can now decrypt your passwords, even if you delete the file in the next commit, because git keeps all old versions. Your repository is still new, so begin again: delete the directory \`~/station/.git\`, write \`vault.pass\` into the file \`.gitignore\`, and create the repository again."
  [[ -z $(repo ls-files vault.pass) ]] || fail "You have chosen the file \`vault.pass\` for the next commit. Take it back with \`git rm --cached vault.pass\`, and write its name into the file \`.gitignore\`."
  repo check-ignore -q vault.pass || fail "The file \`vault.pass\` is not in the repository, but the next \`git add .\` would add it. Write its name into the file \`~/station/.gitignore\`."
  file=$(repo status --porcelain --untracked-files=all -- site.yml roles group_vars | head -n 1 | cut -c 4-)
  [[ -z $file ]] || fail "The newest version of the file \`$file\` is not in a commit yet. Run \`git add .\` and then \`git commit\` again."
}

# on: gull
check_settings() {
  local value started changed
  stage "The collector on gull works with the new value"
  value=$(sed -nE 's/^[[:space:]]*interval_s[[:space:]]*=[[:space:]]*(.*[^[:space:]])[[:space:]]*$/\1/p' /etc/station/station.conf | tail -n 1)
  [[ $value == 5 ]] || fail "On gull, the file \`/etc/station/station.conf\` still contains \`interval_s = $value\`. Your files on desk are right, so run \`ansible-playbook site.yml --tags settings\`."
  [[ $(unit_state station-collect) == active ]] || fail "The service \`station-collect\` is not running on gull. \`sudo journalctl -u station-collect -n 10\` shows you the reason."
  started=$(systemctl show --timestamp=unix -p ExecMainStartTimestamp --value station-collect)
  changed=$(stat -c %Z /etc/station/station.conf)
  ((${started#@} >= changed)) || fail "The file on gull is right, but the collector has not been restarted since then, so it still works with the old value. This happens if the file was changed before your handler was ready: now nothing changes any more, so nobody calls the handler. Restart the collector by hand this one time, with \`sudo systemctl restart station-collect\` on gull."
}
