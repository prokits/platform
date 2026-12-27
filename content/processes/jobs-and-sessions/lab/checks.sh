answer_session() {
  ps -t ttyS0 -o sid=,comm= | awk '$2 == "bash" {print $1; exit}'
}

check_collector() {
  local pid uid state parent name stamp when age
  local -a collectors
  stage "One collector"
  mapfile -t collectors < <(pgrep -x station-collect)
  case ${#collectors[@]} in
    0) fail "No collector is running. Does its user have access to the sensor? Did it end with the login?" ;;
    1) pid=${collectors[0]} ;;
    *) fail "There are ${#collectors[@]} collectors (PIDs ${collectors[*]}). They share a sensor and can record the same reading twice." ;;
  esac
  read -r uid state < <(ps -p "$pid" -o euid=,state=)
  [[ $state == S || $state == R || $state == D ]] ||
    fail "The collector has PID $pid but its state is \`$state\`. It is not collecting readings."

  stage "Running as pat"
  [[ $uid == 1001 ]] ||
    fail "PID $pid runs with UID $uid. The readings belong to \`pat\` (UID 1001)."

  stage "No login in the parent chain"
  parent=$pid
  while (( parent > 1 )); do
    read -r parent name < <(ps -p "$parent" -o ppid=,comm=) ||
      fail "The parent chain changed during the check. Is the collector still running?"
    case $name in
      login|sshd-session)
        fail "PID $pid still has \`$name\` above it. A background job can still belong to a login." ;;
    esac
  done

  stage "A reading less than 25 seconds old"
  stamp=$(tail -n 1 "$READINGS/$(today).csv" 2>/dev/null | cut -d, -f1)
  when=$(date -d "$stamp" +%s 2>/dev/null)
  [[ $stamp == ????-??-??T??:??:??Z && $when ]] ||
    fail "There is no timestamp on the last reading in today's file."
  age=$(( $(date +%s) - when ))
  (( age >= 0 && age < 25 )) ||
    fail "The last reading is $age seconds old. A new collector needs up to ten seconds for its first reading."
}
