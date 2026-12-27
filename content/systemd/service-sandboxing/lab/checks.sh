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
  [[ -z $said ]] || words+=" Its last message: \`$said\`"
  [[ -z $ended ]] || words+=" In the log: \`${ended#"$1.service: "}\`"
  echo "$words"
}

# An option can stand in a file and have no effect. Look for the reason.
why() {
  local line began newest file
  line=$(systemd-analyze verify "$1.service" 2>&1 | grep -m 1 "/$1.*Unknown")
  if [[ -n $line ]]; then
    echo " systemd passes over a line: \`${line##*/}\`"
    return
  fi
  began=$(systemctl show --timestamp=unix -p ExecMainStartTimestamp --value "$1")
  read -r newest file < <(stat -c '%Z %n' $(property "$1" FragmentPath) $(property "$1" DropInPaths) | grep -v system.control | sort -rn)
  ((newest <= ${began#@})) ||
    echo " \`${file##*/}\` was changed at $(date -d "@$newest" +%T), and the process has been running since $(date -d "$began" +%T). It has the options that it was started with."
}

# The time of the last reading, in seconds since 1970.
last_reading() { date -d "$(tail -n 1 "$READINGS/$(today).csv" | cut -d, -f1)" +%s 2>/dev/null; }

check_sandbox() {
  local name unit pid state began last tries dir file value kind
  local -A main called=([station-api]="The API" [station-collect]="The collector")

  stage "Both services do their work"
  for name in station-api station-collect; do
    unit=$name.service
    state=$(property $name ActiveState)
    [[ $state == active ]] || fail "\`$unit\` is \`$state\`.$(last_words $name)"
    [[ $(property $name NeedDaemonReload) == no ]] ||
      fail "The files of \`$unit\` have changed on disk since systemd read them. It still works from the older version."
  done
  wait_for 4 curl -fsS -m 2 http://127.0.0.1:8080/latest ||
    fail "\`station-api.service\` is \`$(unit_state station-api)\`, and nobody on gull gets a reading from port 8080.$(last_words station-api)"
  # A reading newer than the collector's own start can only come from this collector. They are ten seconds apart.
  began=$(systemctl show --timestamp=unix -p ExecMainStartTimestamp --value station-collect)
  for ((tries = 13; ; tries--)); do
    last=$(last_reading)
    (( ${last:-0} > ${began#@} && $(date +%s) - last < 25 )) && break
    ((tries > 0)) ||
      fail "\`station-collect.service\` is \`$(unit_state station-collect)\`, and the last reading in today's file is from $(date -d "@${last:-0}" +%T).$(last_words station-collect)"
    sleep 1
  done
  for name in station-api station-collect; do main[$name]=$(main_pid $name); done

  # /proc/PID/root is the tree of files as that process finds it. Root may write anywhere, unless it is mounted read-only.
  stage "Both find gull's files read-only"
  [[ ! -w /proc/${main[station-api]}/root$READINGS ]] ||
    fail "For the API, \`$READINGS\` is still open for writing. It could change or delete every reading.$(why station-api)"
  for name in station-api station-collect; do
    for dir in /etc /usr /var/lib; do
      [[ ! -w /proc/${main[$name]}/root$dir ]] ||
        fail "${called[$name]} finds \`$dir\` mounted for writing. Only the modes of the files protect what is in it.$(why $name)"
    done
    for dir in /tmp /var/tmp; do
      [[ ! -w /proc/${main[$name]}/root$dir || ! /proc/${main[$name]}/root$dir -ef $dir ]] ||
        fail "${called[$name]} can write to the \`$dir\` that all of gull's programs share.$(why $name)"
    done
  done

  stage "Neither finds a home directory"
  for name in station-api station-collect; do
    file=$(ls -A "/proc/${main[$name]}/root/home" | tr '\n' ' ')
    [[ -z $file ]] || fail "${called[$name]} still finds these in \`/home\`: ${file% }.$(why $name)"
  done

  stage "Neither reaches another machine"
  for name in station-api station-collect; do
    # A network of its own, with nothing on it.
    [[ "$(readlink "/proc/${main[$name]}/ns/net")" == "$(readlink /proc/1/ns/net)" ]] || continue
    # A list of system calls without the one that opens a connection.
    value=$(property $name SystemCallFilter)
    [[ -n $value && $value != "~"* && " $value " != *" connect "* && " $value " != *" socketcall "* ]] && continue
    if [[ $(property $name IPAddressDeny) != *0.0.0.0/0* ]]; then
      for kind in RestrictAddressFamilies RestrictNetworkInterfaces; do
        [[ -z $(property $name $kind) ]] ||
          fail "${called[$name]} still gets through to any machine that gull reaches. \`$kind=\` is set, but it has no effect on this 32-bit machine."
      done
      fail "${called[$name]} can open a connection to any machine that gull reaches.$(why $name)"
    fi
    for value in $(property $name IPAddressAllow); do
      [[ $value == @(127.*|::1/128) ]] || fail "${called[$name]} may still exchange packets with \`$value\`, which is not only gull itself."
    done
  done

  stage "Each has a memory limit"
  for name in station-api station-collect; do
    value=$(cat "/sys/fs/cgroup$(property $name ControlGroup)/memory.max")
    [[ $value != max ]] ||
      fail "\`$name.service\` has no limit of its own: its \`memory.max\` says \`max\`.$(why $name)"
    ((value <= 200 * 1024 * 1024)) ||
      fail "\`$name.service\` may take $((value / 1048576)) MB. gull has $(free -m | awk '/^Mem/ { print $2 }') MB for everything."
    grep -qs '^[[:space:]]*MemoryMax' $(property $name FragmentPath) $(property $name DropInPaths | tr ' ' '\n' | grep -v '^/run/') ||
      fail "The limit of \`$name.service\` stands only in a file under \`/run\`. At the next start of gull it is gone."
  done

  stage "\`systemd-analyze security\` says OK for both"
  for name in station-api station-collect; do
    value=$(systemd-analyze security --no-pager "$name.service" | sed -n 's/.*exposure level for [^:]*: \([0-9.]* [A-Z]*\).*/\1/p')
    ((10#${value//[!0-9]/} < 50)) ||
      fail "\`$name.service\` has ${value/ /, \`}\`. What it sees is small now. The rest of the list is about the rights it can still get and the system calls it may make."
    note "${called[$name]}: ${value/ /, \`}\`."
  done
}
