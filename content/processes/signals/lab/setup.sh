# Lesson 6.2: the collector has ended, as in 6.1. One that the learner started is left alone, even if a login started it.
for pid in $(pidof station-collect); do
  read -r _ _ _ parent _ < "/proc/$pid/stat" || continue
  read -r _ name _ grandparent _ < "/proc/$parent/stat" || continue
  [[ $name == '(sh)' && $(<"/proc/$grandparent/comm") == cron ]] || continue
  mapfile -d '' -t args < "/proc/$pid/cmdline"
  if [[ ${#args[@]} == 1 && ${args[0]} == /usr/local/bin/station-collect ]]; then
    kill -TERM "$pid"
  fi
done

# This file holds the PID and the start time of the first station-api. If it exists, the rest was done before.
[[ ! -e /run/pressure-map.api ]] || return 0
api=$(pidof station-api)
read -ra fields < "/proc/$api/stat" || return 1

# The change of lesson 5.3. The API does not know about it yet.
sed -i 's/^units = imperial$/units = metric/' /etc/station/station.conf

# Two programs of pat. They work in the directory in which they are, so a copy in ~/map does not disturb them.
dir=/srv/pressure-map
install -d -o pat -g pat "$dir"
cat > "$dir/map.py" <<'PY'
#!/usr/bin/python3 -S
# Calculates a map of the air pressure on the coast. Needs a day.
import os
import _signal as signal

os.chdir(os.path.dirname(os.path.abspath(__file__)))

# The lock file makes sure that this program runs only once.
try:
    with open('map.lock', 'x') as lock:
        print(os.getpid(), file=lock)
except FileExistsError:
    raise SystemExit('map.lock exists: refusing to start')


# Tidy up: delete the unfinished map and the lock, and then end.
def finish(signum, frame):
    os.unlink('map.part')
    os.unlink('map.lock')
    raise SystemExit


with open('map.part', 'w') as out:
    signal.signal(signal.SIGTERM, finish)
    while True:
        total = sum(i * i for i in range(10000))
        out.seek(0)
        print(total, file=out, flush=True)
PY
cat > "$dir/watch.py" <<'PY'
#!/usr/bin/python3 -S
# Waits for the finished map.
import _signal as signal

# Do not end when somebody presses Ctrl+C or sends TERM.
signal.signal(signal.SIGINT, signal.SIG_IGN)
signal.signal(signal.SIGTERM, signal.SIG_IGN)
while True:
    signal.pause()
PY
chown pat:pat "$dir/map.py" "$dir/watch.py"
chmod 755 "$dir/map.py" "$dir/watch.py"
# The two programs must not keep the input, the output or the files of this script open.
as pat sh -c 'setsid -f "$1/watch.py"; setsid -f "$1/map.py"' sh "$dir" \
  </dev/null >/dev/null 2>&1 3>&- 4>&- 5>&- 6>&- 7>&- 8>&- 9>&-
echo "$api ${fields[21]}" > /run/pressure-map.api
