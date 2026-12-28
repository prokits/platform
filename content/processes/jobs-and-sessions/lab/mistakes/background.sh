# fails at: It does not depend on a login
# A job in the background of a login: pat logs in at a terminal, starts the collector with & and stays at the prompt.
(
  { wait_for 30 pgrep -u pat -x bash
    printf 'station-collect &\n'
    sleep 60
  } | script -qec 'exec login -f pat' /dev/null
) </dev/null >/dev/null 2>&1 3>&- 4>&- 5>&- 6>&- 7>&- 8>&- 9>&- &
wait_for 40 pgrep -x station-collect
