# fails at: No login in the parent chain
# Give pat a login terminal and leave the shell at its prompt.
(
  { wait_for 30 pgrep -u pat -x bash
    printf 'station-collect &\n'
    sleep 60
  } | script -qec 'exec login -f pat' /dev/null
) </dev/null >/dev/null 2>&1 3>&- 4>&- 5>&- 6>&- 7>&- 8>&- 9>&- &
wait_for 40 pgrep -x station-collect
