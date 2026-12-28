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
    echo "The file \`${file##*/}\` contains the right server. But \`systemd-timesyncd\` was started at $(date -d "$began" +%T), and it reads its files only when it starts. Run \`sudo systemctl restart systemd-timesyncd\`."
    return
  fi
  # What it had to say about its files when it started.
  line=$(journalctl -q -u systemd-timesyncd "_SYSTEMD_INVOCATION_ID=$(property systemd-timesyncd InvocationID)" -o cat -g 'timesyncd.*(Unknown|Assignment|Failed to parse|Missing|Invalid)' -n 1)
  if [[ -n $line ]]; then
    echo "When the program started, it wrote this message about your settings into the journal: \`${line##*/}\`. Correct the file, and restart \`systemd-timesyncd\`. The file needs two lines: \`[Time]\` and \`NTP=$SERVER\`."
    return
  fi
  file=$(find /etc/systemd/timesyncd.conf.d -type f ! -name '*.conf' -print -quit 2>/dev/null)
  if [[ -n $file && -z ${names// /} ]]; then
    echo "The program does not read your file \`$file\`, because the name of the file does not end in \`.conf\`. Rename it, and restart \`systemd-timesyncd\`."
    return
  fi
  line=$(timedatectl show-timesync -p ServerName --value 2>/dev/null)
  if [[ -z ${names// /} ]]; then
    echo "There is no server in its files, so it tries the servers that Debian has chosen, for example \`${line:-0.debian.pool.ntp.org}\`. gull cannot reach them, because it has no connection to the internet. Write a drop-in in the directory \`/etc/systemd/timesyncd.conf.d\`."
  else
    echo "In its files it finds the server \`$(xargs <<< "$names")\`, and it is trying \`$line\` at the moment. Correct the address, and restart \`systemd-timesyncd\`."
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

  stage "A program keeps the clock right, and it starts with the computer"
  for name in systemd-timesyncd chrony; do
    [[ $(property $name LoadState) == not-found ]] || unit=$name
    [[ $(property $name ActiveState) == active ]] && break
  done
  [[ -n $unit ]] || fail "gull has neither \`systemd-timesyncd\` nor \`chrony\`, so no program asks another computer for the time. Install one of them with \`sudo apt install systemd-timesyncd\`."
  value=$(property $unit ActiveState)
  [[ $value == active ]] || fail "The state of \`$unit.service\` is \`$value\`, so no program asks another computer for the time. Switch it on with \`sudo timedatectl set-ntp true\`."
  value=$(property $unit UnitFileState)
  [[ $value == enabled ]] ||
    fail "The service \`$unit.service\` is running, but it is \`$value\`, so it will not start with the computer. Enable it with \`sudo timedatectl set-ntp true\`."

  stage "The program asks the server 10.20.0.1"
  if [[ $unit == chrony ]]; then
    if ! wait_for 5 has_chrony; then
      value=$(chronyc -n -c sources 2>/dev/null | cut -d, -f3 | xargs)
      [[ -z $value ]] || fail "The program \`chrony\` asks \`$value\`, but it should ask \`$SERVER\`. Write the line \`server $SERVER iburst\` into the file \`/etc/chrony/sources.d/station.sources\`, and restart \`chrony\`."
      fail "The program \`chrony\` has no server that it can ask. In its files it finds \`$(chrony_names | xargs)\`, but gull does not know an address for this name. Write the line \`server $SERVER iburst\` into the file \`/etc/chrony/sources.d/station.sources\`, and restart \`chrony\`."
    fi
    among $(chrony_names) ||
      fail "The program \`chrony\` asks \`$SERVER\` now, but this server is not in any file in \`/etc/chrony\`, so \`chrony\` will not know it after the next start. Write the line \`server $SERVER iburst\` into the file \`/etc/chrony/sources.d/station.sources\`."
  else
    wait_for 3 has_timesyncd || fail "The program \`systemd-timesyncd\` does not ask the server \`$SERVER\`. $(why_timesyncd)"
    among $(in_files etc) ||
      fail "The program \`systemd-timesyncd\` asks \`$SERVER\` now, but this server is not in any of its files in \`/etc/systemd\`, so the program will not know it after the next start. Write a drop-in in the directory \`/etc/systemd/timesyncd.conf.d\`."
  fi

  stage "The clock of gull is right"
  if ! wait_for 8 right; then
    off=$(off_by) || fail "The server \`$SERVER\` does not answer, so this check cannot find out whether the clock of gull is right. Wait for a moment, and try again. If it does not help, choose \"Reset the machine\" in the menu above the terminal."
    value="The clock of gull is ${off#-} seconds $( ((off < 0)) && echo behind || echo ahead of) the clock of the server."
    synchronized || value+=" The program \`$unit\` is running, but it has not corrected the clock yet. Wait for a minute, and check again. The command \`sudo systemctl restart $unit\` makes it ask the server immediately."
    fail "$value"
  fi
  note "The clock of gull and the clock of \`$SERVER\` show the same time: $(date '+%T %Z')."
  synchronized || note "The program \`$unit\` is still waiting for more answers. For a minute or two, \`timedatectl\` can still print \`System clock synchronized: no\`."
}
