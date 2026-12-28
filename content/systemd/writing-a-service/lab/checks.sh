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
  [[ -z $text ]] || echo " Its last message was: \`$text\`"
}

# The time of the last reading, in seconds since 1970.
last_reading() { date -d "$(tail -n 1 "$READINGS/$(today).csv" | cut -d, -f1)" +%s 2>/dev/null; }

check_service() {
  local name unit pid state uid shell id began last tries groups path
  local -A main

  stage "Each program runs once, as a service of its own"
  for name in station-collect station-api; do
    unit=$name.service
    state=$(property $unit LoadState)
    case $state in
      loaded) ;;
      not-found) fail "There is no service \`$unit\` yet. Write the file \`/etc/systemd/system/$unit\`. If the file exists, run \`sudo systemctl daemon-reload\`, so that systemd reads it." ;;
      *) fail "systemd cannot use the file of \`$unit\`. Its state is \`$state\`. Run \`systemd-analyze verify /etc/systemd/system/$unit\`, which shows you the wrong line. $(property $unit LoadError)" ;;
    esac
    for pid in $(copies $name); do
      grep -q "/$name\.service\$" "/proc/$pid/cgroup" ||
        fail "A process \`$name\` is running that does not belong to \`$unit\`. Its PID is $pid, and its user is \`$(ps -o user= -p "$pid")\`. With two collectors, every reading is stored twice, and only one API can use port 8080. End this process with \`sudo kill $pid\`."
    done
    state=$(property $unit ActiveState)
    [[ $state == active ]] || fail "The service \`$unit\` is not running. Its state is \`$state\`. Start it with \`sudo systemctl start $name\`, and look at its status if it does not stay active.$(last_message $name)"
    main[$name]=$(property $unit MainPID)
    [[ $(property $unit NeedDaemonReload) == no ]] ||
      fail "You have changed the file of \`$unit\`, but systemd still uses the old version. Run \`sudo systemctl daemon-reload\`, and then \`sudo systemctl restart $name\`."
  done

  stage "Both programs run with the account station"
  id=$(id -u station 2>/dev/null) || fail "The account \`station\` does not exist yet. Create it with \`sudo useradd --system --shell /usr/sbin/nologin station\`."
  shell=$(getent passwd station | cut -d: -f7)
  [[ $id -gt 0 && $id -lt 1000 && $shell == */@(nologin|false) ]] ||
    fail "The account \`station\` has the number $id and the shell \`${shell:-/bin/sh}\`. A system account should have a number below 1000 and the shell \`/usr/sbin/nologin\`, so that nobody can log in with it. Stop both services, delete the account with \`sudo userdel station\`, and create it again with \`sudo useradd --system --shell /usr/sbin/nologin station\`."
  for name in station-collect station-api; do
    for pid in $(copies $name); do
      uid=$(stat -c %U "/proc/$pid") || fail "\`$name\` ended while the check was running. Look at its status, and read its last message."
      [[ $uid == station ]] ||
        fail "\`$name\` (PID $pid) runs as \`$uid\`, but it should run as \`station\`. In the version of the unit file that systemd uses, the setting is \`User=$(property $name User)\`. Correct the file, and run \`daemon-reload\` and \`restart\`."
    done
  done

  stage "cron does not start them any more"
  if crontab -u pat -l 2>/dev/null | grep -q '^[[:space:]]*@reboot.*station-'; then
    fail "The crontab of pat still contains a line with \`@reboot\` for the station. After the next restart of gull, there would be two copies of the program. Delete the line with \`sudo crontab -u pat -e\`."
  fi

  stage "Both services start with the computer"
  for name in station-collect station-api; do
    state=$(property $name UnitFileState)
    [[ $state == enabled ]] ||
      fail "The service \`$name\` is running now, but it would not start with the computer, because its state is \`$state\`. The unit file needs the line \`WantedBy=multi-user.target\` in the section \`[Install]\`. Then run \`sudo systemctl enable $name\`."
  done

  # A reading newer than the collector's own start can only come from this collector. They are ten seconds apart.
  stage "The collector can store readings, today and tomorrow"
  began=$(systemctl show --timestamp=unix -p ExecMainStartTimestamp --value station-collect)
  for ((tries = 13; ; tries--)); do
    last=$(last_reading)
    (( ${last:-0} > ${began#@} && $(date +%s) - last < 25 )) && break
    ((tries > 0)) ||
      fail "The service \`station-collect\` is active, but it does not store readings. The last reading in the file of today is from $(date -ud "@${last:-0}" +%T). The account \`station\` needs the permission to write in \`$READINGS\`.$(last_message station-collect)"
    sleep 1
  done
  # Ask with the rights that the running process has, its extra groups included.
  groups=$(sed -n 's/^Groups:[[:space:]]*//p' "/proc/${main[station-collect]}/status")
  path=$(setpriv --reuid=station --regid="$(stat -c %g "/proc/${main[station-collect]}")" --groups="$(tr -s ' ' , <<< "${groups% }")" \
    find "$READINGS" ! -writable -print -quit 2>/dev/null)
  [[ -z $path ]] ||
    fail "The collector can write into the file of today, but not into \`$path\`, which belongs to \`$(owner "$path")\`. At midnight it has to create a new file in \`$READINGS\`. Give the directory and everything in it to the account: \`sudo chown -R station:station $READINGS\`."
  wait_for 4 curl -fsS -m 2 http://127.0.0.1:8080/latest ||
    fail "The service \`station-api\` is active, but it does not answer. Try \`curl localhost:8080/latest\` yourself, and look at the status of the service.$(last_message station-api)"

  stage "Both services come back after a crash"
  state=$(property station-api Restart)
  [[ $state == @(always|on-failure|on-abnormal|on-abort) ]] ||
    fail "The service \`station-api\` has the setting \`Restart=$state\`, so systemd would not start it again after a crash. Write \`Restart=always\` in its file, and run \`daemon-reload\` and \`restart\`."
  pid=${main[station-collect]}
  kill -KILL "$pid"
  for ((tries = 20; ; tries--)); do
    sleep 0.5
    state=$(systemctl show -p ActiveState -p MainPID station-collect)
    [[ $state == *ActiveState=active* && $state != *MainPID=$pid* && $state != *MainPID=0* ]] && break
    ((tries > 0)) ||
      fail "The check ended the collector (PID $pid) with the signal \`KILL\`. Ten seconds later the service is not back: its state is \`$(property station-collect ActiveState)\`, and its setting is \`Restart=$(property station-collect Restart)\`. Write \`Restart=always\` and \`RestartSec=2\` in its file, and run \`daemon-reload\` and \`restart\`."
  done
  note "The check ended the collector, which had the PID $pid. systemd started it again, and now it has the PID $(property station-collect MainPID)."
  [[ -n $(property station-api ExecReload) ]] ||
    note "The file of \`station-api\` has no line with \`ExecReload=\`, so \`sudo systemctl reload station-api\` does not work yet. Add the line \`ExecReload=/bin/kill -HUP \$MAINPID\`."
  crontab -u pat -l 2>/dev/null | grep -q '^[^#]*--archive' ||
    note "The line with \`--archive\` is not in the crontab of pat any more. This is not a problem for this task. In a later lesson you write a timer that puts the old readings away."
}
