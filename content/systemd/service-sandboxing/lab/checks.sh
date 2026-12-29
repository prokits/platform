# The system call that the kernel last ended a station-api for, by name and by number.
answer_call() {
  local number
  number=$(journalctl -q -k -g 'comm="station-api".* syscall=' -n 1 -o cat | sed 's/.* syscall=\([0-9]*\).*/\1/')
  ausyscall "${number:-102}"
  echo "${number:-102}"
}

# One property of a unit, as systemd has it in memory.
property() { systemctl show -p "$2" --value "$1"; }

# What a service last said about itself, and how its process ended if it does not stay up.
last_words() {
  local said ended= words=
  said=$(journalctl -q -u "$1" -t "$1" "_SYSTEMD_INVOCATION_ID=$(property "$1" InvocationID)" -n 1 -o cat)
  [[ $(unit_state "$1") == active && $(property "$1" NRestarts) == 0 ]] ||
    ended=$(journalctl -q -u "$1" -g 'process exited|failed at step' -n 1 -o cat)
  [[ -z $said ]] || words+=" The last message of the program is: \`$said\`."
  [[ -z $ended ]] || words+=" The journal also says: \`${ended#"$1.service: "}\`."
  echo "$words"
}

# An option can stand in a file and have no effect. Look for the reason.
why() {
  local line began newest file
  line=$(systemd-analyze verify "$1.service" 2>&1 | grep -m 1 "/$1.*Unknown")
  if [[ -n $line ]]; then
    echo " systemd ignores a line in one of your files: \`${line##*/}\`. Check the name of the setting, and that it is in the section \`[Service]\`."
    return
  fi
  began=$(systemctl show --timestamp=unix -p ExecMainStartTimestamp --value "$1")
  read -r newest file < <(stat -c '%Z %n' $(property "$1" FragmentPath) $(property "$1" DropInPaths) | grep -v system.control | sort -rn)
  ((newest <= ${began#@})) ||
    echo " You changed the file \`${file##*/}\` at $(date -d "@$newest" +%T), but the service has been running since $(date -d "$began" +%T), and it keeps the settings with which it was started. Run \`sudo systemctl restart $1\`."
}

# The time of the last reading, in seconds since 1970.
last_reading() { date -d "$(tail -n 1 "$READINGS/$(today).csv" | cut -d, -f1)" +%s 2>/dev/null; }

check_sandbox() {
  local name unit pid state began last tries dir file value kind
  local -A main called=([station-api]="the API" [station-collect]="the collector")

  stage "Both services do their work"
  for name in station-api station-collect; do
    unit=$name.service
    state=$(property $name ActiveState)
    [[ $state == active ]] || fail "The service \`$unit\` is not running. Its state is \`$state\`. One of its settings is probably too strict.$(last_words $name)"
    [[ $(property $name NeedDaemonReload) == no ]] ||
      fail "The files of \`$unit\` have changed, but systemd still uses the old version. Run \`sudo systemctl daemon-reload\` and then \`sudo systemctl restart $name\`."
  done
  if ! wait_for 4 curl -fsS -m 2 http://127.0.0.1:8080/latest; then
    [[ $(property station-api PrivateNetwork) != yes ]] ||
      fail "The service \`station-api.service\` is \`$(unit_state station-api)\`, but nobody can reach it. With \`PrivateNetwork=yes\` it has a network of its own, and its address 127.0.0.1 is not the one that the rest of gull uses. Use \`IPAddressDeny=any\` and \`IPAddressAllow=localhost\` for the API instead."
    fail "The service \`station-api.service\` is \`$(unit_state station-api)\`, but it does not answer requests on port 8080. One of its settings is probably too strict.$(last_words station-api)"
  fi
  # A reading newer than the collector's own start can only come from this collector. They are ten seconds apart.
  began=$(systemctl show --timestamp=unix -p ExecMainStartTimestamp --value station-collect)
  for ((tries = 13; ; tries--)); do
    last=$(last_reading)
    (( ${last:-0} > ${began#@} && $(date +%s) - last < 25 )) && break
    ((tries > 0)) ||
      fail "The service \`station-collect.service\` is \`$(unit_state station-collect)\`, but it does not store readings. The last reading in the file of today is from $(date -d "@${last:-0}" +%T).$(last_words station-collect)"
    sleep 1
  done
  for name in station-api station-collect; do main[$name]=$(main_pid $name); done

  # /proc/PID/root is the tree of files as that process finds it. Root may write anywhere, unless it is mounted read-only.
  stage "Both services see the files of gull read-only"
  [[ ! -w /proc/${main[station-api]}/root$READINGS ]] ||
    fail "The API can still write in \`$READINGS\`, so it could change or delete every reading. It needs the setting \`ProtectSystem=strict\`, and no line with \`ReadWritePaths=\`.$(why station-api)"
  for name in station-api station-collect; do
    for dir in /etc /usr /var/lib; do
      [[ ! -w /proc/${main[$name]}/root$dir ]] ||
        fail "For ${called[$name]}, the directory \`$dir\` is not read-only. The setting \`ProtectSystem=strict\` does this.$(why $name)"
    done
    for dir in /tmp /var/tmp; do
      [[ ! -w /proc/${main[$name]}/root$dir || ! /proc/${main[$name]}/root$dir -ef $dir ]] ||
        fail "The directory \`$dir\` of ${called[$name]} is the same one that all other programs on gull use. With \`PrivateTmp=yes\` the service gets its own.$(why $name)"
    done
  done

  stage "Neither of them sees a home directory"
  for name in station-api station-collect; do
    file=$(ls -A "/proc/${main[$name]}/root/home" | tr '\n' ' ')
    [[ -z $file ]] || fail "In \`/home\`, ${called[$name]} still sees these directories: ${file% }. The setting \`ProtectHome=yes\` hides them.$(why $name)"
  done

  stage "Neither of them can reach another computer"
  for name in station-api station-collect; do
    # A network of its own, with nothing on it.
    [[ "$(readlink "/proc/${main[$name]}/ns/net")" == "$(readlink /proc/1/ns/net)" ]] || continue
    # A list of system calls without the one that opens a connection.
    value=$(property $name SystemCallFilter)
    [[ -n $value && $value != "~"* && " $value " != *" connect "* && " $value " != *" socketcall "* ]] && continue
    if [[ $(property $name IPAddressDeny) != *0.0.0.0/0* ]]; then
      for kind in RestrictAddressFamilies RestrictNetworkInterfaces; do
        [[ -z $(property $name $kind) ]] ||
          fail "You have set \`$kind=\`, but this setting has no effect on gull, because gull has a 32-bit processor. So ${called[$name]} can still reach every computer that gull can reach. Use \`IPAddressDeny=any\` for this."
      done
      fail "At the moment, ${called[$name]} can still reach every computer that gull can reach. The API needs \`IPAddressDeny=any\` and \`IPAddressAllow=localhost\`, and the collector needs no network at all.$(why $name)"
    fi
    for value in $(property $name IPAddressAllow); do
      [[ $value == @(127.*|::1/128) ]] || fail "The setting \`IPAddressAllow=\` contains \`$value\`, so ${called[$name]} can still reach more than gull itself. The value \`localhost\` is enough."
    done
  done

  stage "Both services have a memory limit"
  for name in station-api station-collect; do
    value=$(cat "/sys/fs/cgroup$(property $name ControlGroup)/memory.max")
    [[ $value != max ]] ||
      fail "The service \`$name.service\` has no memory limit yet. Its file \`memory.max\` contains the word \`max\`, which means \"no limit\". You can set one with \`sudo systemctl set-property $name MemoryMax=32M\`.$(why $name)"
    ((value <= 200 * 1024 * 1024)) ||
      fail "The service \`$name.service\` may use $((value / 1048576)) MB. This is too much, because gull has only $(free -m | awk '/^Mem/ { print $2 }') MB for all programs. 32 MB are enough."
    grep -qs '^[[:space:]]*MemoryMax' $(property $name FragmentPath) $(property $name DropInPaths | tr ' ' '\n' | grep -v '^/run/') ||
      fail "The memory limit of \`$name.service\` is only in a file in \`/run\`, so it is gone after the next restart of gull. Use \`set-property\` without the option \`--runtime\`."
  done

  stage "The result of systemd-analyze security is OK for both"
  for name in station-api station-collect; do
    value=$(systemd-analyze security --no-pager "$name.service" | sed -n 's/.*exposure level for [^:]*: \([0-9.]* [A-Z]*\).*/\1/p')
    ((10#${value//[!0-9]/} < 50)) ||
      fail "The result for \`$name.service\` is ${value/ /, \`}\`, and it should be below 5. The service sees only what it needs, but it could still get more rights. Add \`NoNewPrivileges=yes\`, \`CapabilityBoundingSet=\` and \`SystemCallFilter=@system-service\`, and restart it."
    note "The result for ${called[$name]} is ${value/ /, \`}\`."
  done
}
