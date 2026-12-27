answer_lost() {
  journalctl -u station-collect | grep -c 'cannot write' || true
}

# One property of a unit, as systemd has it in memory.
property() { systemctl show -p "$2" --value "$1"; }

# The processes of one of the two programs, without a run of --archive.
copies() { pgrep -xf "(/usr/local/bin/)?$1"; }

# What a program said last. systemd's own remarks come after it and say less.
last_message() {
  local text
  text=$(journalctl -u "$1.service" -t "$1" -n 1 -o cat 2>/dev/null)
  [[ -n $text ]] || text=$(journalctl -u "$1.service" -n 1 -o cat 2>/dev/null)
  [[ -z $text ]] || echo " Its last message: \`$text\`"
}

# The time of the last reading, in seconds since 1970.
last_reading() { date -d "$(tail -n 1 "$READINGS/$(today).csv" | cut -d, -f1)" +%s 2>/dev/null; }

check_service() {
  local name unit pid state uid shell id began last tries groups path
  local -A main

  stage "Each program runs once, under its own unit"
  for name in station-collect station-api; do
    unit=$name.service
    state=$(property $unit LoadState)
    case $state in
      loaded) ;;
      not-found) fail "systemd knows no \`$unit\`." ;;
      *) fail "\`$unit\` cannot be used: its load state is \`$state\`. $(property $unit LoadError)" ;;
    esac
    for pid in $(copies $name); do
      grep -q "/$name\.service\$" "/proc/$pid/cgroup" ||
        fail "A \`$name\` runs outside \`$unit\`: PID $pid, user \`$(ps -o user= -p "$pid")\`. Two collectors store every reading twice, and only one API can have port 8080."
    done
    state=$(property $unit ActiveState)
    [[ $state == active ]] || fail "\`$unit\` is \`$state\`.$(last_message $name)"
    main[$name]=$(property $unit MainPID)
    [[ $(property $unit NeedDaemonReload) == no ]] ||
      fail "The files of \`$unit\` have changed on disk since systemd read them. It still works from the older version."
  done

  stage "Both run as station"
  id=$(id -u station 2>/dev/null) || fail "There is no account \`station\`."
  shell=$(getent passwd station | cut -d: -f7)
  [[ $id -gt 0 && $id -lt 1000 && $shell == */@(nologin|false) ]] ||
    fail "\`station\` has the ID $id and the shell \`${shell:-/bin/sh}\`. A system account has an ID under 1000, and nobody can log in to it."
  for name in station-collect station-api; do
    for pid in $(copies $name); do
      uid=$(stat -c %U "/proc/$pid") || fail "\`$name\` ended during the check. Does it stay up?"
      [[ $uid == station ]] ||
        fail "\`$name\` (PID $pid) runs as \`$uid\`. For its unit, systemd has \`User=$(property $name User)\`."
    done
  done

  stage "cron leaves them alone"
  if crontab -u pat -l 2>/dev/null | grep -q '^[[:space:]]*@reboot.*station-'; then
    fail "pat's crontab still has an \`@reboot\` line for the station. After the next restart there are two copies again."
  fi

  stage "Both start with the machine"
  for name in station-collect station-api; do
    state=$(property $name UnitFileState)
    [[ $state == enabled ]] ||
      fail "\`$name.service\` runs now, but its unit file is \`$state\`. No target pulls it in when gull starts."
  done

  # A reading newer than the collector's own start can only come from this collector. They are ten seconds apart.
  stage "Readings arrive, and tomorrow's can"
  began=$(systemctl show --timestamp=unix -p ExecMainStartTimestamp --value station-collect)
  for ((tries = 13; ; tries--)); do
    last=$(last_reading)
    (( ${last:-0} > ${began#@} && $(date +%s) - last < 25 )) && break
    ((tries > 0)) ||
      fail "\`station-collect\` is active, but the last reading in today's file is from $(date -ud "@${last:-0}" +%T).$(last_message station-collect)"
    sleep 1
  done
  # Ask with the rights that the running process has, its extra groups included.
  groups=$(sed -n 's/^Groups:[[:space:]]*//p' "/proc/${main[station-collect]}/status")
  path=$(setpriv --reuid=station --regid="$(stat -c %g "/proc/${main[station-collect]}")" --groups="$(tr -s ' ' , <<< "${groups% }")" \
    find "$READINGS" ! -writable -print -quit 2>/dev/null)
  [[ -z $path ]] ||
    fail "\`station-collect\` can write today's file, but \`$path\` belongs to \`$(owner "$path")\` and is closed to it. At midnight it needs a new file in \`$READINGS\`."
  wait_for 4 curl -fsS -m 2 http://127.0.0.1:8080/latest ||
    fail "The API is active, but \`/latest\` on port 8080 gives no reading."

  stage "Both come back after a crash"
  state=$(property station-api Restart)
  [[ $state == @(always|on-failure|on-abnormal|on-abort) ]] ||
    fail "\`station-api.service\` has \`Restart=$state\`. After a crash it stays down."
  pid=${main[station-collect]}
  kill -KILL "$pid"
  for ((tries = 20; ; tries--)); do
    sleep 0.5
    state=$(systemctl show -p ActiveState -p MainPID station-collect)
    [[ $state == *ActiveState=active* && $state != *MainPID=$pid* && $state != *MainPID=0* ]] && break
    ((tries > 0)) ||
      fail "The check ended the collector (PID $pid) with KILL. Ten seconds later \`station-collect.service\` is \`$(property station-collect ActiveState)\`, with \`Restart=$(property station-collect Restart)\`."
  done
  note "The collector was PID $pid. systemd started it again as PID $(property station-collect MainPID)."
  crontab -u pat -l 2>/dev/null | grep -q '^[^#]*--archive' ||
    note "pat's crontab has lost its archive line as well. Nothing puts old readings away until there is a timer for it."
}
