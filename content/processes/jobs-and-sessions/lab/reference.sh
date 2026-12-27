# Replace any failed attempts. Each collector reads the same serial port.
pkill -TERM -x station-collect
as pat sh -c 'setsid -f station-collect </dev/null >>"$HOME/collect.log" 2>&1' \
  3>&- 4>&- 5>&- 6>&- 7>&- 8>&- 9>&-
# Allow a full interval before looking for the new reading.
sleep 11
