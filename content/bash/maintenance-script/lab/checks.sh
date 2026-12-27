answer_cutoff() {
  date -u -d '43 days ago' +%F
}

check_runs() {
  exercise runs
}

check_faults() {
  exercise faults
}

exercise() {
  local script=$HOME_L/bin/station-maint
  stage "An executable station-maint"
  [[ -f $script ]] || fail 'Looked in `~/bin`: no `station-maint` file.'
  as "$L" test -x "$script" ||
    fail 'Tested `~/bin/station-maint` as learner: not executable.'

  # Private mounts disappear even if the agent kills the whole check.
  # When PID 1 exits, the kernel also stops any surviving children.
  unshare --mount --pid --fork --kill-child --mount-proc bash -ec '
    mount -t tmpfs -o size=8m,mode=1777 tmpfs /var/tmp
    mount -t tmpfs -o size=8m,mode=1777 tmpfs /tmp
    cd /var/tmp
    if [[ $1 == faults ]]; then
      mkdir -p full/archive
      chown learner:learner full
      mount -t tmpfs -o size=4k,mode=1777 tmpfs full/archive
    fi
    exec setpriv --reuid=learner --regid=learner --init-groups \
      python3 -IS - "$@"
  ' bash "$1" "$script" <<'PY' || exit 1
import gzip
import os
import signal
import subprocess
import sys
import time
import zlib
from datetime import datetime, timedelta, timezone
from pathlib import Path

group, script = sys.argv[1:]
root = Path.cwd()
today = datetime.now(timezone.utc).date()
deadline = time.monotonic() + 20
os.environ.update(HOME=str(root), TMPDIR=str(root))


def day(age):
    return f"{today - timedelta(days=age)}.csv"


def stage(title):
    print("\001S" + title, flush=True)


def fail(message):
    print(f"\001F{action}: {message}".replace("\n", r"\n"))
    sys.exit(0)


def start(*args, mode=""):
    env = os.environ.copy()
    if mode:
        env.update(PATH=f"{root}/bin:/usr/bin:/bin", mode=mode)
    try:
        return subprocess.Popen(
            [script, *args], env=env, start_new_session=True,
            stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
            stderr=subprocess.PIPE)
    except OSError as error:
        fail(f"could not start `station-maint`: {error.strerror}.")


def finish(proc):
    try:
        out, err = proc.communicate(timeout=deadline-time.monotonic())
    except subprocess.TimeoutExpired:
        fail("`station-maint` was still running at the 20 s limit.")
    return (proc.returncode, out.decode(errors="replace").splitlines(),
            err.decode(errors="replace").strip())


def run(*args, **options):
    return finish(start(*args, **options))


def report(result, lines, status=0):
    code, out, err = result
    if code != status:
        fail(f"`station-maint` exited {code}, expected {status}. "
             f"stderr: {err[:100] or '(empty)'}")
    if status and not err:
        fail("`station-maint` left standard error empty.")
    if not status and err:
        fail(f"`station-maint` wrote to stderr: {err[:100]}")
    expected = [f"{verb} {name}" for name, verb in lines.items()]
    for line in out[:-1]:
        if line not in expected:
            fail(f"`station-maint` printed unexpected `{line[:80]}`.")
        expected.remove(line)
    if expected:
        fail(f"`station-maint` did not report `{expected[0]}` "
             "before the summary.")
    count = list(lines.values()).count("failed")
    summary = f"total {len(lines)} failed {count}"
    if out[-1:] != [summary]:
        last = out[-1][:80] if out else "(nothing)"
        fail(f"`station-maint` ended with `{last}`, not `{summary}`.")


def snapshot(tree):
    state = {}
    for path in tree.rglob("*"):
        name = str(path.relative_to(tree))
        if path.is_symlink():
            state[name] = path.readlink()
        elif path.is_dir():
            state[name] = None
        elif path.is_file():
            info = path.stat()
            state[name] = (info.st_ino, info.st_mtime_ns,
                           path.read_bytes())
        else:
            fail(f"`{name}` is no longer a regular file.")
    return state


def inspect(tree, before, archived=(), *, dry=False):
    after = snapshot(tree)
    want = before.copy()
    if not dry:
        want.pop("archive", None)
        if after.get("archive") is None:
            after.pop("archive", None)
        # An unlocked flock file may remain between real runs.
        for state in (want, after):
            lock = state.get(".lock")
            if isinstance(lock, tuple) and not lock[2]:
                del state[".lock"]
    for name in archived:
        dest = f"archive/{name}.gz"
        original = want.pop(name)[2]
        if dest in want:
            continue  # An existing identical copy must not change.
        if not isinstance(after.get(dest), tuple):
            fail(f"no regular `{dest}`; `{name}` is "
                 f"{'still present' if name in after else 'missing'}.")
        try:
            data = after.pop(dest)[2]
            if not data or gzip.decompress(data) != original:
                fail(f"`{dest}` does not reproduce `{name}`.")
        except (OSError, EOFError, zlib.error):
            fail(f"`{dest}` is not a complete gzip stream.")
    for name, value in want.items():
        if name not in after:
            fail(f"`{name}` is missing.")
        if after.pop(name) != value:
            fail(f"`{name}` changed.")
    if after:
        fail(f"unexpected `{next(iter(after))}` remains.")


def sample(folder, *ages):
    tree = root / folder
    tree.mkdir(exist_ok=True)
    for age in ages:
        (tree / day(age)).write_bytes(f"{age},wind\n".encode() * 100)
    return tree


def ordinary():
    global action
    stage("A fresh directory")
    action = f"Ran with the default age on {day(31)} and {day(30)}"
    tree = sample("plain", 60, 31, 30, 0)
    before = snapshot(tree)
    result = run(tree)
    old = {day(60): "archived", day(31): "archived"}
    inspect(tree, before, old)
    report(result, old)

    stage("A second run")
    action = f"Ran again after archiving {day(31)}"
    before = snapshot(tree)
    result = run(tree)
    inspect(tree, before)
    report(result, {})

    stage("Hostile names and a dry run")
    tree = sample("two days", 2, 1, 0)
    (tree / day(4)).mkdir()
    (tree / day(4) / day(5)).write_text("nested")
    target = root / "outside"
    target.write_text("outside")
    (tree / day(3)).symlink_to(target)
    for name in (f"{day(2)} copy", "west\npier.csv", "-old.csv",
                 "*.csv", "2026-13-45.csv", "2025-02-29.csv", "notes"):
        (tree / name).write_text("keep")
    before = snapshot(tree)
    action = f"Ran -n -k 1 in `two days` with {day(2)}"
    result = run("-n", "-k", "1", tree)
    inspect(tree, before, dry=True)
    report(result, {day(2): "would"})
    action = f"Ran -k 0 in `two days` with {day(1)}"
    result = run("-k", "0", tree)
    old = {day(2): "archived", day(1): "archived"}
    inspect(tree, before, old)
    if not target.is_file() or target.read_text() != "outside":
        fail(f"the target of `{day(3)}` changed or disappeared.")
    report(result, old)

    stage("Wrong use")
    before = snapshot(tree)
    for args, status in [
        ((), 2), (("-x", tree), 2), (("-k", "-1", tree), 2),
        (("-k", "two", tree), 2), ((tree, tree), 2),
        ((root / "missing",), 1),
    ]:
        given = " ".join(map(str, args)) or "no arguments"
        action = f"Ran `station-maint` with {given}"
        code, out, err = run(*args)
        inspect(tree, before, dry=True)
        if code != status or out or not err:
            fail(f"status {code} (expected {status}), "
                 f"{len(out)} stdout lines, "
                 f"stderr: {err[:80] or '(empty)'}.")


# Pause the first gzip through PATH, not a sleep in the test.
# The marker proves the script reached compression before we act.
def pause(tree, mode):
    (root / "ready").unlink(missing_ok=True)
    (root / "go").unlink(missing_ok=True)
    proc = start(tree, mode=mode)
    while not (root / "ready").exists():
        if proc.poll() is not None:
            fail(f"`station-maint` exited {proc.returncode} before "
                 "calling `gzip` through PATH.")
        if time.monotonic() >= deadline:
            fail("`station-maint` never reached `gzip` within 20 s.")
        time.sleep(.04)
    return proc


def faults():
    global action
    name = day(40)
    stage("A full archive filesystem")
    action = f"Filled archive/ before processing {name}"
    tree = sample("full", 40, 39)
    (tree / "archive/pad").write_bytes(bytes(4096))
    before = snapshot(tree)
    result = run(tree)
    inspect(tree, before)
    report(result, {name: "failed", day(39): "failed"}, 1)

    stage("An existing copy")
    action = f"Supplied a conflict for {name} and a match for {day(41)}"
    tree = sample("existing", 40, 41)
    (tree / "archive").mkdir()
    for age in (40, 41):
        data = b"other" if age == 40 else (tree / day(age)).read_bytes()
        dest = tree / f"archive/{day(age)}.gz"
        dest.write_bytes(gzip.compress(data))
    before = snapshot(tree)
    result = run(tree)
    inspect(tree, before, [day(41)])
    report(result, {name: "failed", day(41): "archived"}, 1)

    (root / "bin").mkdir()
    wrapper = root / "bin/gzip"
    wrapper.write_text(r"""#!/bin/bash
if [[ ! -e /var/tmp/ready ]]; then
  # Leave a real prefix of a gzip header in the interrupted output.
  if [[ $mode == stop ]]; then printf '\037\213\010\000'; fi
  : > /var/tmp/ready
  if [[ $mode == wrong ]]; then
    exec /usr/bin/gzip -c </dev/null
  fi
  while [[ ! -e /var/tmp/go ]]; do sleep 0.05; done
fi
exec /usr/bin/gzip "$@"
""")
    wrapper.chmod(0o755)
    stage("A valid stream with the wrong bytes")
    action = f"Made gzip compress empty input instead of {name}"
    tree = sample("wrong", 40)
    before = snapshot(tree)
    result = run(tree, mode="wrong")
    inspect(tree, before)
    report(result, {name: "failed"}, 1)

    stage("Two runs at once")
    action = f"Started a second run while gzip paused on {name}"
    tree = sample("overlap", 40)
    before = snapshot(tree)
    first = pause(tree, "overlap")
    paused = snapshot(tree)
    code, out, err = run(tree)
    inspect(tree, paused, dry=True)
    if code != 1 or out or not err:
        fail(f"second `station-maint` exited {code}, "
             f"{len(out)} lines, stderr: {err[:80] or '(empty)'}.")
    (root / "go").touch()
    result = finish(first)
    inspect(tree, before, [name])
    report(result, {name: "archived"})

    stage("TERM during compression")
    action = f"Sent TERM to the process group during gzip on {name}"
    tree = sample("stop", 40)
    before = snapshot(tree)
    proc = pause(tree, "stop")
    os.killpg(proc.pid, signal.SIGTERM)
    finish(proc)
    inspect(tree, before)
    action = f"Retried {name} after TERM"
    result = run(tree)
    inspect(tree, before, [name])
    report(result, {name: "archived"})


if group == "runs":
    ordinary()
else:
    faults()
PY
}

check_note() {
  local file="$HOME_L/maint-note.txt"
  stage "A note about a fault"
  [[ -f $file && -s $file ]] ||
    fail 'Looked for `~/maint-note.txt`: it is missing or empty.'
  as "$L" grep -Eiq 'TERM|full|lock|gzip' "$file" ||
    fail 'Read `~/maint-note.txt`: no TERM, full, lock or gzip.'
}
