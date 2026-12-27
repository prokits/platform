# Leave a replacement collector alone, including one started from a login.
for pid in $(pidof station-collect); do
  read -r _ _ _ parent _ < "/proc/$pid/stat" || continue
  read -r _ name _ grandparent _ < "/proc/$parent/stat" || continue
  [[ $name == '(sh)' && $(<"/proc/$grandparent/comm") == cron ]] || continue
  mapfile -d '' -t args < "/proc/$pid/cmdline"
  if [[ ${#args[@]} == 1 && ${args[0]} == /usr/local/bin/station-collect ]]; then
    kill -TERM "$pid"
  fi
done

# The API's original PID and start tick also mark this boot's first visit.
[[ ! -e /run/pressure-map.api ]] || return 0
api=$(pidof station-api)
read -ra fields < "/proc/$api/stat" || return 1
sed -i 's/^units = imperial$/units = metric/' /etc/station/station.conf
dir=/srv/pressure-map
install -d -o pat -g pat "$dir"
cat > "$dir/map.py" <<'PY'
#!/usr/bin/python3 -S
import os
import _signal as signal

os.chdir('/srv/pressure-map')
try:
    with open('map.lock', 'x') as lock:
        print(os.getpid(), file=lock)
except FileExistsError:
    raise SystemExit('map.lock exists: refusing to start')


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
import _signal as signal

signal.signal(signal.SIGINT, signal.SIG_IGN)
signal.signal(signal.SIGTERM, signal.SIG_IGN)
while True:
    signal.pause()
PY
chmod 755 "$dir/map.py" "$dir/watch.py"
# Detach both programs from the agent's input, output and script files.
as pat sh -c 'setsid -f "$1/watch.py"; setsid -f "$1/map.py"' sh "$dir" \
  </dev/null >/dev/null 2>&1 3>&- 4>&- 5>&- 6>&- 7>&- 8>&- 9>&-
echo "$api ${fields[21]}" > /run/pressure-map.api
