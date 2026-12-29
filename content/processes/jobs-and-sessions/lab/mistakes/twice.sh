# fails at: Exactly one collector is running
as pat sh -c 'setsid -f station-collect; setsid -f station-collect' \
  </dev/null >/dev/null 2>&1 3>&- 4>&- 5>&- 6>&- 7>&- 8>&- 9>&-
sleep 1
