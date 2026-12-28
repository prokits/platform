answer_boundary() {
  date -u -d '40 days ago' +%F
}

check_normal() {
  exercise normal
}

check_faults() {
  exercise faults
}

exercise() {
  local script=$HOME_L/bin/archive-old
  stage "There is a command archive-old"
  [[ -f $script ]] || fail "There is no file \`~/bin/archive-old\` yet."
  as "$L" test -x "$script" ||
    fail "The file \`~/bin/archive-old\` is there, but you may not run it. Give it the permission with \`chmod u+x ~/bin/archive-old\`."

  # The tests use private file systems, which disappear with the process, even if the whole check is killed.
  # When PID 1 of the new namespace exits, the kernel also ends every child that is left.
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
action = ""


def day(age):
    return f"{today - timedelta(days=age)}.csv"


def stage(title):
    print("\001S" + title, flush=True)


def fail(message):
    print(f"\001F{action} {message}".replace("\n", r"\n"))
    sys.exit(0)


def note(message):
    print("\001N" + message, flush=True)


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
        fail(f"The script could not be started: {error.strerror}. "
             "Is the first line `#!/bin/bash`?")


def finish(proc):
    try:
        out, err = proc.communicate(timeout=max(.1, deadline-time.monotonic()))
    except subprocess.TimeoutExpired:
        fail("The script was still running after 20 seconds. "
             "Perhaps a command in it waits for input.")
    return (proc.returncode, out.decode(errors="replace").splitlines(),
            err.decode(errors="replace").strip())


def run(*args, **options):
    return finish(start(*args, **options))


def shown(text):
    text = text.replace("`", "'")
    return f"`{text[:120]}`" if text else "nothing"


def report(result, lines, status=0):
    code, out, err = result
    out = [line for line in out if " differ: " not in line]  # from cmp
    expected = [f"{verb} {name}" for name, verb in lines.items()]
    for line in out[:-1]:
        if line not in expected:
            fail(f"The script printed the line {shown(line)}, which should "
                 "not be there.")
        expected.remove(line)
    if expected:
        fail(f"The line `{expected[0]}` is missing in the output. The "
             f"messages on the standard error were: {shown(err)}.")
    count = list(lines.values()).count("failed")
    summary = f"total {len(lines)}, failed {count}"
    if out[-1:] != [summary]:
        fail(f"The last line should be `{summary}`, but it was "
             f"{shown(out[-1] if out else '')}.")
    if code != status:
        fail(f"The output is right, but the exit status was {code}, and it "
             f"should be {status}.")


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
            state[name] = "special"
    return state


def inspect(tree, before, archived=(), *, unchanged=False):
    after = snapshot(tree)
    want = before.copy()
    if not unchanged:
        want.pop("archive", None)
        if after.get("archive") is None:
            after.pop("archive", None)
        # An empty lock file does no harm.
        for state in (want, after):
            for name in (".lock", "lock"):
                lock = state.get(name)
                if isinstance(lock, tuple) and not lock[2]:
                    del state[name]
    for name in archived:
        dest = f"archive/{name}.gz"
        original = want.pop(name)[2]
        if dest in want:
            continue  # A right copy that was there before must not change.
        if not isinstance(after.get(dest), tuple):
            left = ("is still there" if name in after
                    else "has been deleted, so its readings are lost")
            fail(f"There should be a file `{dest}`, but there is none. "
                 f"The original `{name}` {left}.")
        try:
            data = after.pop(dest)[2]
            if not data or gzip.decompress(data) != original:
                fail(f"The file `{dest}` does not contain the same readings "
                     f"as the original `{name}`.")
        except (OSError, EOFError, zlib.error):
            fail(f"The file `{dest}` is damaged or incomplete, and `zcat` "
                 "cannot read it.")
    for name, value in want.items():
        if name not in after:
            fail(f"The file `{name}` has disappeared, but it should still "
                 "be there.")
        if after.pop(name) != value:
            fail(f"The file `{name}` was changed, but it should have stayed "
                 "as it was.")
    if after:
        left = next(iter(after))
        if left in archived:
            fail(f"The copy of `{left}` is in the archive, but the original "
                 "was not deleted.")
        fail(f"Afterwards there was a file or directory `{left}` that should "
             "not be there.")


def sample(folder, *ages):
    tree = root / folder
    tree.mkdir(exist_ok=True)
    for age in ages:
        (tree / day(age)).write_bytes(f"{age},wind\n".encode() * 100)
    return tree


def normal():
    global action
    stage("Old files are archived")
    action = ("The check ran `archive-old` without options in a directory "
              f"with the files `{day(60)}`, `{day(31)}`, `{day(30)}` and "
              f"`{day(0)}`. The first two are older than 30 days.")
    tree = sample("plain", 60, 31, 30, 0)
    before = snapshot(tree)
    result = run(tree)
    old = {day(60): "archived", day(31): "archived"}
    inspect(tree, before, old)
    report(result, old)

    stage("A second run finds nothing to do")
    action = "The check ran `archive-old` a second time in the same directory."
    before = snapshot(tree)
    result = run(tree)
    inspect(tree, before)
    report(result, {})

    stage("With -n, nothing changes")
    tree = sample("two days", 2, 1, 0)
    (tree / day(4)).mkdir()
    (tree / day(4) / day(5)).write_text("nested")
    for name in (f"{day(2)} copy", "west pier.csv", "-old.csv", "README"):
        (tree / name).write_text("keep")
    before = snapshot(tree)
    action = ("The check ran `archive-old -n -k 1` in a directory with the "
              f"files `{day(2)}`, `{day(1)}` and `{day(0)}` and with some "
              "other files.")
    result = run("-n", "-k", "1", tree)
    inspect(tree, before, unchanged=True)
    report(result, {day(2): "would archive"})

    stage("Other files stay as they are")
    action = ("The check ran `archive-old -k 0` in a directory with the "
              f"files `{day(2)}`, `{day(1)}` and `{day(0)}`, with files such "
              f"as `west pier.csv`, and with a directory called `{day(4)}`.")
    result = run("-k", "0", tree)
    old = {day(2): "archived", day(1): "archived"}
    inspect(tree, before, old)
    report(result, old)

    stage("Wrong use is refused")
    before = snapshot(tree)
    for args, status, why in [
        ((), 2, "without a directory"),
        (("-x", tree), 2, "with the unknown option `-x`"),
        (("-k", "two", tree), 2, "with `-k two`, which is not a number"),
        ((tree, tree), 2, "with two directories"),
        ((root / "missing",), 1, "with a directory that does not exist"),
    ]:
        action = f"The check ran `archive-old` {why}."
        code, out, err = run(*args)
        inspect(tree, before, unchanged=True)
        if code != status:
            fail(f"The exit status should be {status}, but it was {code}.")
        if out:
            fail(f"The script printed {shown(out[0])} on the standard "
                 "output. Messages about problems belong on the standard "
                 "error.")
        if not err:
            fail("The exit status is right, but there was no message, so "
                 "nobody would know what was wrong.")
    note("The check used directories of its own, and did not touch "
         "`~/old-readings`.")


# Stop the first gzip through PATH, instead of guessing how long it takes.
# The file `ready` shows that the script has begun to compress.
def pause(tree, mode):
    (root / "ready").unlink(missing_ok=True)
    (root / "go").unlink(missing_ok=True)
    proc = start(tree, mode=mode)
    while not (root / "ready").exists():
        if proc.poll() is not None:
            fail("The script ended before it called `gzip`. It should find "
                 "`gzip` by its name, without a path.")
        if time.monotonic() >= deadline:
            fail("The script did not call `gzip` within 20 seconds.")
        time.sleep(.04)
    return proc


def faults():
    global action
    name = day(40)
    stage("The disk is full")
    action = (f"The check ran `archive-old` with `{name}` and `{day(39)}`, "
              "while there was no space left in the directory `archive`.")
    tree = sample("full", 40, 39)
    (tree / "archive/pad").write_bytes(bytes(4096))
    before = snapshot(tree)
    result = run(tree)
    inspect(tree, before)
    report(result, {name: "failed", day(39): "failed"}, 1)

    stage("There is already a copy in the archive")
    action = (f"Before the check ran `archive-old`, it put a right copy of "
              f"`{day(41)}` into the archive, and a wrong copy of `{name}`.")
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
  # An interrupted run leaves the beginning of a real gzip file behind.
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
    stage("The copy is not correct")
    action = (f"The check replaced `gzip` with a program that reports "
              f"success but writes an empty copy of `{name}`.")
    tree = sample("wrong", 40)
    before = snapshot(tree)
    result = run(tree, mode="wrong")
    inspect(tree, before)
    report(result, {name: "failed"}, 1)

    stage("Two runs at the same time")
    action = ("The check started `archive-old` a second time in the same "
              "directory while the first run was still compressing.")
    tree = sample("overlap", 40)
    before = snapshot(tree)
    first = pause(tree, "overlap")
    paused = snapshot(tree)
    code, out, err = run(tree)
    inspect(tree, paused, unchanged=True)
    if code != 1 or out or not err:
        fail("The second run should only print a message on the standard "
             f"error and end with the status 1. Its status was {code}, and "
             f"its output was {shown(' '.join(out))}.")
    (root / "go").touch()
    result = finish(first)
    action = "The check let the first of two runs finish."
    inspect(tree, before, [name])
    report(result, {name: "archived"})

    stage("The script is interrupted")
    action = ("The check sent the signal `TERM` to your script while `gzip` "
              f"was compressing `{name}`.")
    tree = sample("stop", 40)
    before = snapshot(tree)
    proc = pause(tree, "stop")
    os.killpg(proc.pid, signal.SIGTERM)
    finish(proc)
    inspect(tree, before)
    action = "The check ran `archive-old` again after an interrupted run."
    result = run(tree)
    inspect(tree, before, [name])
    report(result, {name: "archived"})
    note("Whatever happened, there was always at least one complete copy of "
         "the readings.")


if group == "normal":
    normal()
else:
    faults()
PY
}
