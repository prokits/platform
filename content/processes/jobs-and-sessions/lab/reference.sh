# Run as root. First end every collector that is running, because two of them would write every reading twice.
pkill -TERM -x station-collect
as pat sh -c 'setsid -f station-collect </dev/null >>"$HOME/collect.log" 2>&1' \
  3>&- 4>&- 5>&- 6>&- 7>&- 8>&- 9>&-
# The first reading arrives after ten seconds at the latest.
sleep 11
