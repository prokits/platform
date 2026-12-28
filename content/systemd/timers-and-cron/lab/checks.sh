# When logrotate runs next. Its timer adds a random part of an hour to midnight.
answer_rotation() {
  local next
  next=$(systemctl show -p NextElapseUSecRealtime --value logrotate.timer)
  date -d "$next" '+%H:%M%n%H:%M:%S%n%-H:%M%n%-H:%M:%S'
}

# One property of a unit, as systemd has it in memory.
property() { systemctl show -p "$2" --value "$1"; }

# A stretch of time such as "1h 30min" as a number.
microseconds() { systemd-analyze timespan "$1" | sed -nE 's/^.*s: ([0-9]+)$/\1/p'; }

# Where a calendar expression leaves the path: 00:05 on each of the next 31 days. It may be written in many ways, so ask
# for its times and look at those. Prints nothing if all of them are right.
astray() {
  local at last=0 n=0
  for at in $(systemd-analyze calendar --iterations=31 "$1" | sed -nE 's/^ *(Next elapse|Iteration #[0-9]+): //p' | date -u -f - +%s); do
    if ((at % 86400 != 5 * 60 || (last && at - last != 86400))); then
      ((last)) && echo -n "After the start at \`$(date -ud "@$last" '+%F %H:%M')\`, the next one would be" || echo -n "The next start would be"
      echo " at \`$(date -ud "@$at" '+%F %H:%M')\`."
      return
    fi
    last=$at n=$((n + 1))
  done
  ((n == 31)) || echo "It fits only $n more times, and then never again."
}

# Can systemd use this unit, in the version that is on the disk? If not, say why and stop.
usable() {
  local state why
  state=$(property "$1" LoadState)
  if [[ $state != loaded ]]; then
    why=$(systemd-analyze verify "$(property "$1" FragmentPath)" 2>&1 | head -n 1)
    fail "systemd cannot use the file of \`$1\`. Its state is \`$state\`.${why:+ \`systemd-analyze verify\` says: \`${why##*/}\`.}"
  fi
  [[ $(property "$1" NeedDaemonReload) == no ]] ||
    fail "You have changed the file of \`$1\`, but systemd still uses the old version. Run \`sudo systemctl daemon-reload\`. If it is the timer, also run \`sudo systemctl restart $1\`."
}

check_archive() {
  local service=station-archive.service timer=station-archive.timer job='station-collect.*--archive'
  local value program user path spec specs delay table line

  stage "The archive is a service that runs as station"
  if [[ $(property $service LoadState) == not-found ]]; then
    path=$(grep -ls -- "$job" /etc/systemd/system/*.service | head -n 1)
    [[ -z $path ]] ||
      fail "The archive is in the file \`${path##*/}\`. Please use the name \`$service\`, because later lessons look for this name. The timer should be called \`$timer\`."
    fail "There is no service \`$service\` yet. You wrote it two steps ago as \`/etc/systemd/system/$service\`. If the file is there, run \`sudo systemctl daemon-reload\`. If you have reloaded this page since then, gull has started from its saved state again, and you have to write the file once more."
  fi
  usable $service
  value=$(property $service ExecStart)
  program=$(sed -nE '1s/.*path=([^ ;]+) .*/\1/p' <<< "$value")
  [[ $value =~ $job ]] || grep -qsI -- "$job" "$program" ||
    fail "The service \`$service\` starts another command: \`$(sed -nE '1s/.*argv\[\]=(.*) ; ignore_errors.*/\1/p' <<< "$value")\`. It should be \`/usr/local/bin/station-collect --archive\`."
  value=$(property $service Type)
  [[ $value == oneshot ]] ||
    fail "The service \`$service\` has the setting \`Type=$value\`. With this type, systemd does not wait until the archive has finished, so \`systemctl start\` cannot tell you whether it worked. Use \`Type=oneshot\`."
  [[ $(property $service RemainAfterExit) == no ]] ||
    fail "The service \`$service\` has the setting \`RemainAfterExit=yes\`. So it stays \`active\` after its first run, and systemd does not start a service again that is active. Delete this line."
  value=$(property $service User)
  user=$(getent passwd "${value:-root}" | cut -d: -f1)
  [[ $user == station ]] ||
    fail "The service \`$service\` runs as \`${user:-$value}\`, but the readings belong to \`station\`. Write \`User=station\` into the section \`[Service]\`."

  stage "The archive runs without an error"
  if ! timeout 20 systemctl start $service 2>/dev/null; then
    line=$(journalctl -q "_SYSTEMD_INVOCATION_ID=$(property $service InvocationID)" -o cat | head -n 1)
    [[ -n $line ]] || line=$(journalctl -q -u $service -n 1 -o cat)
    fail "The check started \`$service\`, and it failed. The result was \`$(property $service Result)\`, and the first message in the journal is: \`$line\`."
  fi
  # Most of the time there is nothing to pack, so look at the rights as well.
  path=$(as station find "$READINGS" ! -writable -print -quit 2>/dev/null)
  [[ -z $path ]] ||
    fail "This time the service worked, because there was nothing to do. But \`$path\` belongs to \`$(owner "$path")\`, and \`station\` cannot change it. So the archive will fail one night. Give the readings to the account with \`sudo chown -R station:station $READINGS\`."

  stage "The timer is active, and it starts with the computer"
  if [[ $(property $timer LoadState) == not-found ]]; then
    [[ $(property $service UnitFileState) != enabled ]] ||
      fail "You have enabled \`$service\`, so the archive runs each time gull starts, and at no other time. There is no \`$timer\` yet. Disable the service with \`sudo systemctl disable $service\`, and write a timer."
    fail "There is no timer \`$timer\` yet, so nothing starts the service at night. Write the file \`/etc/systemd/system/$timer\`. If the file is there, run \`sudo systemctl daemon-reload\`."
  fi
  usable $timer
  value=$(property $timer Unit)
  [[ $value == "$service" ]] || fail "The timer \`$timer\` starts \`$value\`, and not \`$service\`. Delete the line with \`Unit=\`. Then it starts the service with the same name."
  value=$(property $timer ActiveState)
  [[ $value == active ]] || fail "The state of \`$timer\` is \`$value\`, so nothing would happen tonight. Start it with \`sudo systemctl start $timer\`."
  value=$(property $timer UnitFileState)
  [[ $value == enabled ]] || fail "The timer \`$timer\` is active now, but it would not be active after the next restart, because the state of its file is \`$value\`. The file needs the section \`[Install]\` with \`WantedBy=timers.target\`. Then run \`sudo systemctl enable $timer\`."
  [[ -n $(property $timer WantedBy)$(property $timer RequiredBy) ]] ||
    fail "In the file of \`$timer\` you find the line \`$(grep -m 1 -E '^[[:space:]]*(WantedBy|RequiredBy)=' "$(property $timer FragmentPath)")\`, but there is no target with this name, so nothing would start the timer. The right name is \`timers.target\`. After the change, run \`sudo systemctl reenable $timer\`."

  stage "It starts the archive at 00:05 every night"
  specs=$(property $timer TimersCalendar | sed -nE 's/.*OnCalendar=(.*) ; next_elapse=.*/\1/p')
  [[ -n $specs ]] || fail "The timer \`$timer\` has no fixed time. Write \`OnCalendar=00:05\` into the section \`[Timer]\`."
  while IFS= read -r spec; do
    value=$(astray "$spec")
    [[ -z $value ]] || fail "The timer \`$timer\` has the setting \`OnCalendar=$spec\`. $value It should be 00:05 every night. Test your expression with \`systemd-analyze calendar --iterations=4\`."
  done <<< "$specs"
  value=$(property $timer TimersMonotonic | grep -vE 'On(Boot|Startup)USec=' | sed -nE 's/^\{ (On[A-Za-z]+)USec=([^;]*) ;.*/\1Sec=\2/p' | head -n 1)
  [[ -z $value ]] || fail "The timer \`$timer\` also contains \`$value\`, so it would start the archive at other times too. Delete this line."
  for delay in AccuracyUSec RandomizedDelayUSec; do
    value=$(property $timer $delay)
    (($(microseconds "$value") <= 60000000)) ||
      fail "The timer \`$timer\` has the setting \`${delay/USec/Sec}=$value\`, so the archive could start much later than 00:05. Delete this line, and restart the timer."
  done

  # Persistent=, or a run after every start: both make up for a night without power.
  stage "The archive runs later if gull was off at 00:05"
  [[ $(property $timer Persistent) == yes || $(property $timer TimersMonotonic) =~ On(Boot|Startup)USec= ]] ||
    fail "If gull is off at 00:05, the archive does not run at all on that night. Write \`Persistent=true\` into the section \`[Timer]\`."

  stage "cron does not start the archive any more"
  table=$(grep -ls "^[^#]*$job" /var/spool/cron/crontabs/* /etc/crontab /etc/cron.d/* | head -n 1)
  if [[ -n $table ]]; then
    line=$(grep -m 1 "^[^#]*$job" "$table")
    if [[ $table == /etc/* ]]; then
      fail "The file \`$table\` still contains a line for the archive: \`$line\`. So \`cron\` and the timer would both start it. Delete this line."
    fi
    fail "The crontab of ${table##*/} still contains a line for the archive: \`$line\`. So \`cron\` and the timer would both start it. Delete the line with \`sudo crontab -u ${table##*/} -e\`."
  fi
  note "The archive starts the next time at this time: $(property $timer NextElapseUSecRealtime)."
}
