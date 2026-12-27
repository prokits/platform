# The weather station as lesson 8.3 leaves it: two services with an account of their own, in place of two lines in pat's
# crontab. Work that is there already stays as it is, whoever did it.
units=/etc/systemd/system

# Is a unit what the lesson asks for? It runs as station, comes back after a crash and can be enabled.
suits() {
  local is
  is=$(systemctl show -p LoadState -p User -p Restart -p UnitFileState "$1")
  [[ $is == *LoadState=loaded* && $is =~ (^|$'\n')User=station($|$'\n') &&
    $is =~ (^|$'\n')Restart=(always|on-failure|on-abnormal|on-abort)($|$'\n') &&
    $is =~ UnitFileState=(enabled|disabled)($|$'\n') ]]
}

# Active, and not only for the moment between two failures: once systemd has restarted it, it has to stay up a little.
runs() {
  local is up
  is=$(systemctl show -p ActiveState -p NRestarts -p ExecMainStartTimestampMonotonic "$1")
  read -r up _ < /proc/uptime
  [[ $is == *ActiveState=active* ]] || return 1
  [[ $is == *NRestarts=0* ]] && return 0
  [[ $is =~ Monotonic=([0-9]+) ]] && ((10#${up/./} * 10000 - BASH_REMATCH[1] > 1500000))
}

# A learner's unit that is right but stands still gets a start. If its program does not stay up, the unit is no use,
# unless a drop-in from a later lesson is what stops it: then that is the learner's to find.
keeps() {
  suits "$1" || return 1
  runs "$1" && return 0
  systemctl reset-failed "$1" 2>/dev/null
  systemctl start "$1" 2>/dev/null
  sleep 2
  runs "$1" || [[ -n $(systemctl show -p DropInPaths --value "$1") ]]
}

id -u station >/dev/null 2>&1 || useradd --system --shell /usr/sbin/nologin station

if [[ -n $(find "$READINGS" ! -user station -print -quit) ]]; then
  chown -R station:station "$READINGS"
fi

# Only the two lines that start the programs with the machine. The archive line is for lesson 8.6.
if table=$(crontab -u pat -l 2>/dev/null) && grep -q '^[[:space:]]*@reboot.*station-' <<< "$table"; then
  sed '/^[[:space:]]*@reboot.*station-/d' <<< "$table" | crontab -u pat -
fi

# Copies that no unit looks after: cron's, or one from a terminal. An archive run is not one of them.
for name in station-collect station-api; do
  for pid in $(pgrep -xf "(/usr/local/bin/)?$name"); do
    grep -q "/$name\.service\$" "/proc/$pid/cgroup" 2>/dev/null || kill "$pid"
  done
done

new=()
if ! keeps station-collect; then
  rm -f $units/station-collect.service
  cat > $units/station-collect.service <<'UNIT'
[Unit]
Description=Weather station collector

[Service]
ExecStart=/usr/local/bin/station-collect
User=station
SupplementaryGroups=dialout
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
UNIT
  new+=(station-collect)
fi
if ! keeps station-api; then
  rm -f $units/station-api.service
  cat > $units/station-api.service <<'UNIT'
[Unit]
Description=Weather station API

[Service]
ExecStart=/usr/local/bin/station-api
ExecReload=/bin/kill -HUP $MAINPID
User=station
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
UNIT
  new+=(station-api)
fi

# "enable" also makes systemd read its files again. That takes most of the time here, so do it once and only if needed.
# One of its helpers then writes to the console, which is the learner's terminal: keep that quiet meanwhile.
if ((${#new[@]})) || ! systemctl is-enabled --quiet station-collect || ! systemctl is-enabled --quiet station-api; then
  read -r level _ < /proc/sys/kernel/printk
  echo 1 > /proc/sys/kernel/printk
  systemctl enable --quiet station-collect station-api
  echo "$level" > /proc/sys/kernel/printk
fi
if ((${#new[@]})); then
  systemctl reset-failed "${new[@]}" 2>/dev/null
  systemctl restart "${new[@]}"
fi
true
