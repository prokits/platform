# fails at: Exactly one collector is running
as pat setsid -f station-collect </dev/null >/dev/null 2>&1 \
  3>&- 4>&- 5>&- 6>&- 7>&- 8>&- 9>&-
wait_for 5 pgrep -x station-collect
pkill -STOP -x station-collect
