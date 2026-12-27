# Give both programs time to finish starting on a fresh machine.
dir=/srv/pressure-map
if pidof -x map.py >/dev/null; then
  # It may still be paused from the STOP experiment.
  as pat pkill -CONT -x 'map\.py'
  wait_for 12 test -s "$dir/map.part"
  as pat pkill -TERM -x 'map\.py'
fi
if as pat pkill -TERM -x 'watch\.py'; then
  sleep 5
  as pat pkill -KILL -x 'watch\.py'
fi

# Recover from an earlier forced stop only once no map holds the lock.
if ! pidof -x map.py >/dev/null; then
  as pat rm -f -- "$dir/map.lock" "$dir/map.part"
fi
as pat kill -HUP "$(pidof station-api)"
