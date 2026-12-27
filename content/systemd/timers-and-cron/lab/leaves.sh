# What lesson 8.6 leaves on the server: the archive as a service with a timer at 00:05, and no crontab that runs it. Units
# of the learner's own stay as they are if they do that, however they are written.
units=/etc/systemd/system
job='station-collect.*--archive'

# Is a calendar expression 00:05 on every day of the coming month, and no other time?
nightly() {
  [[ $1 == '*-*-* 00:05:00' ]] && return 0
  systemd-analyze calendar --iterations=31 "$1" 2>/dev/null | sed -nE 's/^ *(Next elapse|Iteration #[0-9]+): //p' |
    date -u -f - +%s |
    awk '$1 % 86400 != 300 || (NR > 1 && $1 - last != 86400) { bad = 1 } { last = $1 } END { exit bad || NR != 31 }'
}

# At most a minute late, whether by AccuracySec= or by RandomizedDelaySec=.
punctual() {
  [[ $1 == @(0|1min) ]] && return 0
  (($(systemd-analyze timespan "$1" | sed -nE 's/^.*s: ([0-9]+)$/\1/p') <= 60000000))
}

job_suits() {
  local is
  is=$(systemctl show -p LoadState -p Type -p RemainAfterExit -p User -p ExecStart station-archive.service)
  [[ $is == *LoadState=loaded* && $is == *Type=oneshot* && $is == *RemainAfterExit=no* &&
    $is =~ (^|$'\n')User=station($|$'\n') ]] || return 1
  [[ $is =~ $job ]] || grep -qsI -- "$job" "$(sed -nE 's/^ExecStart=.*path=([^ ;]+) .*/\1/p' <<< "$is" | head -n 1)"
}

timer_suits() {
  local name value specs= spec
  local -A is
  while IFS='=' read -r name value; do
    is[$name]+=$value
    [[ $value != *OnCalendar=* ]] || specs+=$(sed -E 's/.*OnCalendar=(.*) ; next_elapse=.*/\1/' <<< "$value")$'\n'
  done < <(systemctl show -p LoadState -p Unit -p TimersCalendar -p TimersMonotonic -p AccuracyUSec \
    -p RandomizedDelayUSec -p Persistent -p UnitFileState -p WantedBy station-archive.timer)
  [[ ${is[LoadState]} == loaded && ${is[Unit]} == station-archive.service && $specs ]] || return 1
  [[ ${is[Persistent]} == yes || ${is[TimersMonotonic]} =~ On(Boot|Startup)USec= ]] || return 1
  [[ ! ${is[TimersMonotonic]} =~ On(Active|UnitActive|UnitInactive)USec= ]] || return 1
  punctual "${is[AccuracyUSec]}" && punctual "${is[RandomizedDelayUSec]}" || return 1
  # Enabled for a target that is not there: nothing would pull it in.
  [[ ${is[UnitFileState]} != enabled || ${is[WantedBy]} ]] || return 1
  while IFS= read -r spec; do nightly "$spec" || return 1; done <<< "${specs%$'\n'}"
}

new=
if ! job_suits; then
  rm -f $units/station-archive.service
  cat > $units/station-archive.service <<'UNIT'
[Unit]
Description=Archive old weather readings

[Service]
Type=oneshot
User=station
ExecStart=/usr/local/bin/station-collect --archive
UNIT
  new=yes
fi
if ! timer_suits; then
  rm -f $units/station-archive.timer
  cat > $units/station-archive.timer <<'UNIT'
[Unit]
Description=Archive old weather readings every night

[Timer]
OnCalendar=*-*-* 00:05:00
Persistent=true

[Install]
WantedBy=timers.target
UNIT
  new=yes
fi

# "enable" also makes systemd read its files again. That takes most of the time here, so do it only if something is new.
# One of its helpers then writes to the console, which is the learner's terminal: keep that quiet meanwhile.
is=$(systemctl show -p ActiveState -p UnitFileState station-archive.timer)
if [[ $new || $is != *ActiveState=active* || $is != *UnitFileState=enabled* ||
  $(systemctl show -p NeedDaemonReload station-archive.timer station-archive.service) == *yes* ]]; then
  read -r level _ < /proc/sys/kernel/printk
  echo 1 > /proc/sys/kernel/printk
  systemctl enable --quiet station-archive.timer
  echo "$level" > /proc/sys/kernel/printk
  systemctl restart station-archive.timer
fi

# cron and the timer would both start it at 00:05.
for table in $(grep -ls "^[^#]*$job" /var/spool/cron/crontabs/* /etc/crontab /etc/cron.d/*); do
  case $table in
    /var/*) crontab -u "${table##*/}" -l | sed "/^[^#]*$job/d" | crontab -u "${table##*/}" - ;;
    *) sed -i "/^[^#]*$job/d" "$table" ;;
  esac
done
true
