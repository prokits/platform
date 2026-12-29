# Run as root. On a new machine, both programs may still be starting.
dir=/srv/pressure-map
if pgrep -u pat -x 'map\.py' > /dev/null; then
  # The program is probably paused, and then it cannot react to TERM.
  pkill -CONT -u pat -x 'map\.py'
  wait_for 12 test -s "$dir/map.part"
  pkill -TERM -u pat -x 'map\.py'
  sleep 2
fi

# This one ignores TERM. Try it anyway, wait, and then use KILL.
if pkill -TERM -u pat -x 'watch\.py'; then
  sleep 3
  pkill -KILL -u pat -x 'watch\.py'
fi

# If the map was ended with KILL before, its files are still there. Delete them only if it is not running.
if ! pgrep -u pat -x 'map\.py' > /dev/null; then
  rm -f -- "$dir/map.lock" "$dir/map.part"
fi

# Let the API read its settings again.
kill -HUP "$(pidof station-api)"
