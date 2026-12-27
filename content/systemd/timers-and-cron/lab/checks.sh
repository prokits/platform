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
      ((last)) && echo -n "After \`$(date -ud "@$last" '+%F %H:%M')\` it starts" || echo -n "It starts next"
      echo " at \`$(date -ud "@$at" '+%F %H:%M')\`."
      return
    fi
    last=$at n=$((n + 1))
  done
  ((n == 31)) || echo "It has only $n more, and then none."
}

# Can systemd use this unit, in the version that is on the disk? If not, say why and stop.
usable() {
  local state why
  state=$(property "$1" LoadState)
  if [[ $state != loaded ]]; then
    why=$(systemd-analyze verify "$(property "$1" FragmentPath)" 2>&1 | head -n 1)
    fail "\`$1\` cannot be used: its load state is \`$state\`.${why:+ systemd says: \`${why##*/}\`}"
  fi
  [[ $(property "$1" NeedDaemonReload) == no ]] ||
    fail "The files of \`$1\` have changed on disk since systemd read them. It still works from the older version."
}

check_archive() {
  local service=station-archive.service timer=station-archive.timer job='station-collect.*--archive'
  local value program user path spec specs delay table line

  stage "The archive is a service that runs as station"
  if [[ $(property $service LoadState) == not-found ]]; then
    path=$(grep -ls -- "$job" /etc/systemd/system/*.service | head -n 1)
    [[ -z $path ]] ||
      fail "The archive is in \`${path##*/}\`. Later lessons look for it in \`$service\`, and systemd knows no unit of that name."
    fail "systemd knows no \`$service\`."
  fi
  usable $service
  value=$(property $service ExecStart)
  program=$(sed -nE '1s/.*path=([^ ;]+) .*/\1/p' <<< "$value")
  [[ $value =~ $job ]] || grep -qsI -- "$job" "$program" ||
    fail "\`$service\` does not start \`station-collect --archive\`. Its command is \`$(sed -nE '1s/.*argv\[\]=(.*) ; ignore_errors.*/\1/p' <<< "$value")\`."
  value=$(property $service Type)
  [[ $value == oneshot ]] ||
    fail "\`$service\` has \`Type=$value\`. For systemd its start is done while the archive is still at work, so nobody who starts it hears how it ended."
  [[ $(property $service RemainAfterExit) == no ]] ||
    fail "\`$service\` has \`RemainAfterExit=yes\`. After its first run it stays \`active\`, and what is active is not started again."
  value=$(property $service User)
  user=$(getent passwd "${value:-root}" | cut -d: -f1)
  [[ $user == station ]] ||
    fail "\`$service\` runs as \`${user:-$value}\`. The readings belong to \`station\`."

  stage "It runs, and ends without an error"
  if ! timeout 20 systemctl start $service 2>/dev/null; then
    line=$(journalctl -q "_SYSTEMD_INVOCATION_ID=$(property $service InvocationID)" -o cat | head -n 1)
    [[ -n $line ]] || line=$(journalctl -q -u $service -n 1 -o cat)
    fail "The check started \`$service\`, and it ended with \`$(property $service Result)\`. The journal has: \`$line\`"
  fi
  # Most of the time there is nothing to pack, so look at the rights as well.
  path=$(as station find "$READINGS" ! -writable -print -quit 2>/dev/null)
  [[ -z $path ]] ||
    fail "The service ended well, but \`$path\` belongs to \`$(owner "$path")\` and is closed to \`station\`. The night it is needed, the archive fails."

  stage "Its timer is on, now and after the next start"
  if [[ $(property $timer LoadState) == not-found ]]; then
    [[ $(property $service UnitFileState) != enabled ]] ||
      fail "\`$service\` is enabled, so the archive runs each time gull starts, and at no other time. There is no \`$timer\`."
    fail "systemd knows no \`$timer\`. Nothing starts the service."
  fi
  usable $timer
  value=$(property $timer Unit)
  [[ $value == "$service" ]] || fail "\`$timer\` starts \`$value\`, not \`$service\`."
  value=$(property $timer ActiveState)
  [[ $value == active ]] || fail "\`$timer\` is \`$value\`. Nobody has started it, so tonight nothing happens."
  value=$(property $timer UnitFileState)
  [[ $value == enabled ]] || fail "\`$timer\` is on now, but its unit file is \`$value\`. After the next start of gull it is off."
  [[ -n $(property $timer WantedBy)$(property $timer RequiredBy) ]] ||
    fail "\`$timer\` is enabled for a target that does not exist: \`$(grep -m 1 -E '^[[:space:]]*(WantedBy|RequiredBy)=' "$(property $timer FragmentPath)")\`. When gull starts, nothing pulls it in."

  stage "It starts the archive at 00:05, every night"
  specs=$(property $timer TimersCalendar | sed -nE 's/.*OnCalendar=(.*) ; next_elapse=.*/\1/p')
  [[ -n $specs ]] || fail "\`$timer\` has no time of day. It counts from a start or from the last run."
  while IFS= read -r spec; do
    value=$(astray "$spec")
    [[ -z $value ]] || fail "\`$timer\` has \`OnCalendar=$spec\`. $value"
  done <<< "$specs"
  value=$(property $timer TimersMonotonic | grep -vE 'On(Boot|Startup)USec=' | sed -nE 's/^\{ (On[A-Za-z]+)USec=([^;]*) ;.*/\1Sec=\2/p' | head -n 1)
  [[ -z $value ]] || fail "\`$timer\` also has \`$value\`, and starts the archive at other times as well."
  for delay in AccuracyUSec RandomizedDelayUSec; do
    value=$(property $timer $delay)
    (($(microseconds "$value") <= 60000000)) ||
      fail "\`$timer\` has \`${delay/USec/Sec}=$value\`. The archive may start that much later than 00:05."
  done

  # Persistent=, or a run after every start: both make up for a night without power.
  stage "A missed night is made up for"
  [[ $(property $timer Persistent) == yes || $(property $timer TimersMonotonic) =~ On(Boot|Startup)USec= ]] ||
    fail "\`$timer\` has \`Persistent=no\`. If gull is off at 00:05, that night's run is lost."

  stage "cron no longer runs it"
  table=$(grep -ls "^[^#]*$job" /var/spool/cron/crontabs/* /etc/crontab /etc/cron.d/* | head -n 1)
  if [[ -n $table ]]; then
    line=$(grep -m 1 "^[^#]*$job" "$table")
    if [[ $table == /etc/* ]]; then table="\`$table\`"; else table="${table##*/}'s crontab"; fi
    fail "There is still a line for the archive in $table: \`$line\`. cron and the timer would both start it."
  fi
  note "Next run: $(property $timer NextElapseUSecRealtime)."
}
