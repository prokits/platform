# Stop only the original @reboot command, never a learner's replacement.
for pid in $(pidof station-collect); do
  read -r _ _ _ parent _ < "/proc/$pid/stat" || continue
  read -r _ name _ grandparent _ < "/proc/$parent/stat" || continue
  [[ $name == '(sh)' && $(<"/proc/$grandparent/comm") == cron ]] || continue
  mapfile -d '' -t args < "/proc/$pid/cmdline"
  if [[ ${#args[@]} == 1 && ${args[0]} == /usr/local/bin/station-collect ]]; then
    kill -TERM "$pid"
  fi
done
