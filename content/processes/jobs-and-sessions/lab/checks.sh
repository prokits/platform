# Lesson 6.3: jobs, sessions and terminals.

answer_session() {
  ps -t ttyS0 -o sid=,comm= | awk '$2 == "bash" {print $1; exit}'
}

check_collector() {
  local pid uid state parent name stamp when age
  local -a collectors

  stage "Exactly one collector is running"
  mapfile -t collectors < <(pgrep -x station-collect)
  case ${#collectors[@]} in
    0) fail "No collector is running. If you have started one, it has ended again. Did you start it as the user \`pat\`? Other users may not use the sensor. If you sent its messages into a file, look for the reason there." ;;
    1) pid=${collectors[0]} ;;
    *) fail "There are ${#collectors[@]} collectors at the same time, with the PIDs ${collectors[*]}. They write every reading more than once. End all of them, and start only one." ;;
  esac
  read -r uid state < <(ps -p "$pid" -o euid=,state=)
  [[ $state == S || $state == R || $state == D ]] ||
    fail "The collector with the PID $pid is there, but it is paused (its state is \`$state\`), so it does not write readings. Let it continue, or end it and start a new one."

  stage "It runs as pat"
  [[ $uid == 1001 ]] ||
    fail "The collector with the PID $pid runs as the user \`$(id -un "$uid")\`. It should run as \`pat\`, because the files with the readings belong to pat. End it, and start it again with \`sudo -u pat\`."

  stage "It does not depend on a login"
  parent=$pid
  while (( parent > 1 )); do
    read -r parent name < <(ps -p "$parent" -o ppid=,comm=) ||
      fail "The collector ended while it was checked. Look whether it is still running."
    case $name in
      login|sshd-session)
        fail "The collector with the PID $pid still belongs to a login. You can see this with \`pstree -sp $pid\`: there is \`$name\` among its parents. It may end when this login ends. Start it in a session of its own." ;;
    esac
  done

  stage "New readings arrive"
  stamp=$(tail -n 1 "$READINGS/$(today).csv" 2>/dev/null | cut -d, -f1)
  when=$(date -d "$stamp" +%s 2>/dev/null)
  [[ $stamp == ????-??-??T??:??:??Z && $when ]] ||
    fail "The last line in the file of today does not begin with a time, so it is not a complete reading. Wait for ten seconds, and check again."
  age=$(( $(date +%s) - when ))
  (( age >= 0 && age < 25 )) ||
    fail "The collector is running, but the last reading is $age seconds old. A new collector needs up to ten seconds for its first reading. Wait a moment, and check again."
}
