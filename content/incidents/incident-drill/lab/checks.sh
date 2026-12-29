# on: gull
_drill=/var/lib/course/drill

_begun() {
  stage "The exercise has begun"
  [[ -e $_drill/started ]] || fail "The exercise is not running. Start it with \`sudo ~/drill start\`."
}

# Who has a connection to the API, other than nginx and the API itself?
_caller() { ss -Htnp state established '( dport = :8080 )' | grep -v '"nginx"\|"curl"' | grep -o '((".*' | cut -d'"' -f2 | head -n 1; }

check_display() {
  local time age i
  _begun
  stage "Nobody blocks the API"
  for i in {1..18}; do
    [[ -z $(_caller) ]] || fail "A program has opened a connection to the API on port 8080, and it does not close it. The API waits for this program, and everybody else has to wait too."
    [[ $(unit_state camera) == active || $(unit_state camera) == activating ]] || break
    sleep 1
  done
  stage "The page shows new readings"
  for i in 1 2 3; do
    time=$(curl -sk -m 5 https://gull.station.internal/api/latest | sed -n 's/.*"time":"\([^"]*\)".*/\1/p')
    [[ -z $time ]] || break
    sleep 2
  done
  [[ -n $time ]] || fail "\`https://gull.station.internal/api/latest\` still does not show a reading within five seconds."
  age=$(( $(date +%s) - $(date -d "$time" +%s) ))
  (( age < 60 )) || fail "The page shows a reading from ${time:11:8}, and it is $(date +%T) now. Does the collector still work, and is there enough space on the disk?"
}

check_disk() {
  local before free
  _begun
  stage "No new pictures are saved"
  before=$(ls /var/lib/camera 2> /dev/null | tail -n 1)
  sleep 2.5
  [[ $(ls /var/lib/camera 2> /dev/null | tail -n 1) == "$before" ]] || fail "There is a new picture in \`/var/lib/camera\` every second. If you delete the old ones now, the disk will be full again in a few minutes."
  stage "All the readings are still there"
  (cd /var/lib/station/readings && sha256sum --quiet -c "$_drill/readings.sum") > /dev/null 2>&1 || fail "Some of the old readings in \`/var/lib/station/readings\` are missing or were changed. Nobody can measure them again. This time, you find a copy of them in \`$_drill/readings\`."
  [[ -s /var/lib/station/readings/$(today).csv ]] || fail "The file with the readings of today is missing."
  stage "The disk has enough free space"
  free=$(df --output=avail -BM / | tr -dc 0-9)
  (( free >= 300 )) || fail "Only $free MB are free. Before the exercise, more than 400 MB were free. Which directory has grown?"
  tell "$free MB are free."
}

# The last answer to each question since gull was started: how many of the four are OK?
_good() {
  local boot=$(( $(date +%s) - $(cut -d. -f1 /proc/uptime) ))
  awk -v from="$(date -d "@$boot" '+%F %T')" '$1 " " $2 >= from { state[$4] = $3 } END { for (q in state) n += state[q] == "OK"; exit n != 4 }' /var/lib/watchman/log
}

check_restart() {
  _begun
  stage "Tomas can use the camera again next week"
  [[ -e /etc/systemd/system/camera.service && -e /usr/local/bin/camera ]] || fail "The program or the unit file of the camera is gone, but Tomas still needs them. There is a copy of both in \`$_drill\`."
  stage "gull has been restarted"
  [[ $(cat /proc/sys/kernel/random/boot_id) != "$(cat "$_drill/boot")" ]] || fail "gull has not been restarted since the exercise began. So you do not know yet what happens after a power failure."
  stage "The camera does not come back by itself"
  [[ $(unit_state camera) != active ]] || fail "After the restart, the camera is running again. It was started automatically, because it is still enabled."
  ! systemctl -q is-enabled camera 2> /dev/null || fail "The camera is still enabled. It starts again with the next restart."
  stage "The watchman is satisfied"
  systemctl -q is-active watchman || fail "The service \`watchman\` is not running."
  wait_for 25 _good || fail "At least one of the four questions still has the answer ALERT. Look at the table on the page, or at the file \`/var/lib/watchman/log\`."
}

_part() { awk -v h="## $1" '$0 == h { on = 1; next } /^## / { on = 0 } on && NF && !/^\(/' "$HOME_L/incident.md"; }

check_report() {
  local part times first found line
  _begun
  stage "Every part of the report has a text"
  [[ -s $HOME_L/incident.md ]] || fail "There is no text in the file \`~/incident.md\`."
  for part in "What happened" "Effect" "Timeline" "Causes" "What we change"; do
    [[ -n $(_part "$part") ]] || fail "The part \`## $part\` is still empty. The lines in parentheses are only an explanation, and they do not count."
  done
  stage "The timeline begins with the change"
  times=$(_part Timeline | grep -oE '^[^0-9]*[0-2]?[0-9]:[0-5][0-9]' | grep -oE '[0-9]+:[0-9]+')
  (( $(grep -c . <<< "$times") >= 4 )) || fail "The timeline has $(grep -c . <<< "$times") lines that begin with a time. Write at least four."
  first=$(cat "$_drill/started")
  for line in $times; do
    (( $(date -d "$(date -d "@$first" +%F) $line" +%s) - first < 90 && first - $(date -d "$(date -d "@$first" +%F) $line" +%s) < 90 )) && found=1
  done
  [[ -n $found ]] || fail "One moment is missing in the timeline: when did Tomas start the camera? You find the time in the journal of \`sudo\`."
  stage "There is more than one cause, and more than one change"
  (( $(_part Causes | wc -l) >= 2 )) || fail "You have written down only one cause. What made it possible that a small new program stopped the display?"
  (( $(_part "What we change" | wc -l) >= 2 )) || fail "Write down at least two things that you want to change."
}
