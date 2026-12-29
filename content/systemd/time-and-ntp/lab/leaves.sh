# What lesson 8.7 leaves on the server: a client that is on, now and after the next start, and keeps gull's clock by the
# server of this network. A learner who has installed chrony keeps it.
server=10.20.0.1

is_server() { [[ $1 == "$server" ]] || [[ $(getent ahostsv4 "$1" 2>/dev/null) == "$server "* ]]; }

# The names that a client's files in /etc give it. timesyncd uses FallbackNTP= only if NTP= names nobody.
timesyncd_names() {
  cat /etc/systemd/timesyncd.conf /etc/systemd/timesyncd.conf.d/*.conf 2>/dev/null | awk '
    /^\[/ { section = $1 }
    section == "[Time]" && /^[ \t]*(Fallback)?NTP[ \t]*=/ {
      key = /Fallback/ ? "fallback" : "first"
      sub(/^[^=]*=[ \t]*/, "")
      names[key] = $0 == "" ? "" : names[key] " " $0
    }
    END { print names["first"] == "" ? names["fallback"] : names["first"] }'
}
chrony_names() {
  cat /etc/chrony/chrony.conf /etc/chrony/conf.d/*.conf /etc/chrony/sources.d/*.sources 2>/dev/null |
    awk '$1 ~ /^(server|pool|peer)$/ { print $2 }'
}
named() { for name in $("$1"); do is_server "$name" && return; done; return 1; }

if [[ $(systemctl show -p LoadState --value chrony) == loaded ]]; then
  unit=chrony
  if ! named chrony_names; then
    echo "server $server iburst" > /etc/chrony/sources.d/station.sources
    chronyc reload sources > /dev/null 2>&1
  fi
  asks() { chronyc -n -c sources 2>/dev/null | grep -q ",$server,"; }
else
  unit=systemd-timesyncd
  if ! named timesyncd_names; then
    mkdir -p /etc/systemd/timesyncd.conf.d
    printf '[Time]\nNTP=%s\n' $server > /etc/systemd/timesyncd.conf.d/station.conf
  fi
  asks() { [[ $(timedatectl show-timesync -p ServerAddress --value 2>/dev/null) == "$server" ]]; }
fi

is=$(systemctl show -p ActiveState -p UnitFileState $unit)
if [[ $is != *UnitFileState=enabled* ]]; then
  # "enable" makes systemd read its files again. One of its helpers then writes to the console, which is the learner's
  # terminal: keep that quiet meanwhile.
  read -r level _ < /proc/sys/kernel/printk
  echo 1 > /proc/sys/kernel/printk
  systemctl unmask --quiet $unit
  systemctl enable --quiet $unit
  echo "$level" > /proc/sys/kernel/printk
fi
# It reads its settings when it starts. If it asks the server already, it has them.
if [[ $is != *ActiveState=active* ]] || ! asks; then
  systemctl restart $unit
  # The first answer sets a clock that is wrong. What runs after this script should find the right time.
  wait_for 3 test -e /run/systemd/timesync/synchronized
fi
true
