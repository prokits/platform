SERVER=10.20.0.1

# What the clock says in Kathmandu when the count of seconds reaches 1,800,000,000.
answer_kathmandu() { TZ=Asia/Kathmandu date -d @1800000000 '+%H:%M%n%-I:%M %p%n%I:%M %p%n%H:%M:%S'; }

# One property of a unit, as systemd has it in memory.
property() { systemctl show -p "$2" --value "$1"; }

# The time by the server on this network, in seconds since 1970: one NTP request, sent by hand. NTP counts from 1900.
server_time() {
  local seconds
  exec 3<>/dev/udp/$SERVER/123 2>/dev/null || return
  printf '\x23%47s' '' | tr ' ' '\0' >&3
  seconds=$(timeout 3 dd bs=48 count=1 status=none <&3 | od -An -tu4 --endian=big -j40 -N4)
  exec 3>&-
  [[ -n $seconds ]] && echo $((seconds - 2208988800))
}

# How far gull's clock is from the server's, in whole seconds.
off_by() {
  local theirs
  theirs=$(server_time) || return
  echo $(($(date +%s) - theirs))
}

# Does this name or address belong to the server?
is_server() { [[ $1 == "$SERVER" ]] || [[ $(getent ahostsv4 "$1" 2>/dev/null) == "$SERVER "* ]]; }

# The servers that timesyncd's files name, as it reads them: an empty NTP= forgets those before it, and FallbackNTP= counts
# only if NTP= names nobody. `in_files etc` leaves out /run, which is empty after a restart.
in_files() {
  systemd-analyze cat-config --no-pager systemd/timesyncd.conf | awk -v from="$1" '
    /^# \// { section = ""; skip = (from == "etc" && $2 ~ /^\/run\//) }
    /^\[/ { section = $1 }
    !skip && section == "[Time]" && /^[ \t]*(Fallback)?NTP[ \t]*=/ {
      key = $0; sub(/[ \t]*=.*/, "", key); sub(/^[ \t]*/, "", key)
      value = $0; sub(/^[^=]*=[ \t]*/, "", value)
      list[key] = value == "" ? "" : list[key] " " value
    }
    END { print list["NTP"] == "" ? list["FallbackNTP"] : list["NTP"] }'
}

# timesyncd runs and does not ask the server. Why not?
why_timesyncd() {
  local began file line names
  names=$(in_files all)
  if among $names; then
    began=$(systemctl show --timestamp=unix -p ExecMainStartTimestamp --value systemd-timesyncd)
    file=$(grep -lsE '^[[:space:]]*(Fallback)?NTP[[:space:]]*=' /etc/systemd/timesyncd.conf /{etc,run}/systemd/timesyncd.conf.d/*.conf | tail -n 1)
    echo "\`${file##*/}\` names it, but \`systemd-timesyncd\` has been running since $(date -d "$began" +%T) and works with the settings that it was started with."
    return
  fi
  # What it had to say about its files when it started.
  line=$(journalctl -q -u systemd-timesyncd "_SYSTEMD_INVOCATION_ID=$(property systemd-timesyncd InvocationID)" -o cat -g 'timesyncd.*(Unknown|Assignment|Failed to parse|Missing|Invalid)' -n 1)
  if [[ -n $line ]]; then
    echo "In the log it says about its settings: \`${line##*/}\`"
    return
  fi
  file=$(find /etc/systemd/timesyncd.conf.d -type f ! -name '*.conf' -print -quit 2>/dev/null)
  if [[ -n $file && -z ${names// /} ]]; then
    echo "\`$file\` is not read, because its name does not end in \`.conf\`."
    return
  fi
  line=$(timedatectl show-timesync -p ServerName --value 2>/dev/null)
  if [[ -z ${names// /} ]]; then
    echo "None of its files names a server, so it tries those that are built in, such as \`${line:-0.debian.pool.ntp.org}\`. gull does not reach them."
  else
    echo "It has the names \`$(xargs <<< "$names")\` from its files, and is trying \`$line\`."
  fi
}

# The servers that chrony's files name. What chronyc adds is gone after a restart.
chrony_names() {
  cat /etc/chrony/chrony.conf /etc/chrony/conf.d/*.conf /etc/chrony/sources.d/*.sources 2>/dev/null |
    awk '$1 ~ /^(server|pool|peer)$/ { print $2 }'
}

# Is the server among these names?
among() { for name in "$@"; do is_server "$name" && return; done; return 1; }

# The servers that the running timesyncd has in memory. It may still be waiting for a first answer, for a minute or two after
# a start of gull: it is up before the network is.
has_timesyncd() {
  local names
  names=$(timedatectl show-timesync -p SystemNTPServers --value 2>/dev/null)
  [[ -n $names ]] || names=$(timedatectl show-timesync -p FallbackNTPServers --value 2>/dev/null)
  among $names
}
has_chrony() { among $(chronyc -n -c sources 2>/dev/null | cut -d, -f3); }
synchronized() { [[ $(timedatectl show -p NTPSynchronized --value) == yes ]]; }
right() { local off && off=$(off_by) && ((off >= -1 && off <= 1)); }

check_clock() {
  local unit= name value off

  stage "A program looks after the clock, now and after the next start"
  for name in systemd-timesyncd chrony; do
    [[ $(property $name LoadState) == not-found ]] || unit=$name
    [[ $(property $name ActiveState) == active ]] && break
  done
  [[ -n $unit ]] || fail "gull has neither \`systemd-timesyncd\` nor \`chrony\`. Nobody asks another machine for the time."
  value=$(property $unit ActiveState)
  [[ $value == active ]] || fail "\`$unit.service\` is \`$value\`, so nobody asks another machine for the time."
  value=$(property $unit UnitFileState)
  [[ $value == enabled ]] ||
    fail "\`$unit.service\` is running, but its unit file is \`$value\`. After the next start of gull nobody looks after the clock."

  stage "It asks 10.20.0.1"
  if [[ $unit == chrony ]]; then
    if ! wait_for 5 has_chrony; then
      value=$(chronyc -n -c sources 2>/dev/null | cut -d, -f3 | xargs)
      [[ -z $value ]] || fail "\`chrony\` asks \`$value\`, and not \`$SERVER\`."
      fail "\`chrony\` has nobody to ask. Its files name \`$(chrony_names | xargs)\`, and gull finds no address for that."
    fi
    among $(chrony_names) ||
      fail "\`chrony\` asks \`$SERVER\` now, but no file in \`/etc/chrony\` names it. After the next start it no longer does."
  else
    wait_for 3 has_timesyncd || fail "\`systemd-timesyncd\` does not ask \`$SERVER\`. $(why_timesyncd)"
    among $(in_files etc) ||
      fail "\`systemd-timesyncd\` asks \`$SERVER\` now, but no file in \`/etc/systemd\` that it reads at the next start names that server."
  fi

  stage "gull's clock is right"
  if ! wait_for 8 right; then
    off=$(off_by) || fail "\`$SERVER\` does not answer the check, so nobody can say whether gull's clock is right."
    value="gull's clock is ${off#-} seconds $( ((off < 0)) && echo behind || echo ahead of) the server's."
    synchronized || value+=" \`$unit\` is on and has not corrected it yet: \`timedatectl\` says \`System clock synchronized: no\`."
    fail "$value"
  fi
  note "gull's clock and \`$SERVER\` agree: $(date '+%T %Z')."
  synchronized || note "\`$unit\` is still waiting for enough answers, so \`timedatectl\` says \`System clock synchronized: no\` for a minute or two."
}
