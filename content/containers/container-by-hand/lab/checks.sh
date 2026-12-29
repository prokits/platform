# The API that runs in a box: the process station-api whose list of processes is not the one of gull.
_api() {
  local pid home
  home=$(readlink /proc/1/ns/pid)
  for pid in $(pgrep -x station-api); do
    [[ $(readlink "/proc/$pid/ns/pid") != "$home" ]] && { echo "$pid"; return; }
  done
}
_answers() { curl -s -m 5 http://172.20.0.2:8080/latest; }

check_files() {
  local said
  stage "The directory /srv/box is there"
  [[ -x /srv/box/bin/busybox && -e /srv/box/usr/local/bin/station-api ]] || fail "\`/srv/box\` is not complete. Run \`sudo ~/box/build\`."
  stage "The program starts in it"
  said=$(chroot /srv/box /usr/local/bin/station-api --check 2>&1)
  [[ $said != *"No such file"* ]] || fail "The program does not start: \`${said##*: }\`. The program itself is there, but at least one of its two libraries is missing in \`/srv/box/lib\`."
  [[ $said == *OK* ]] || fail "The program starts, but it is not happy with its settings: \`$said\`."
  stage "The script build creates everything"
  grep -vE '^[[:space:]]*#' "$HOME_L/box/build" | grep -q 'libc\.so\.6' || fail "The libraries are in \`/srv/box\`, but the script \`~/box/build\` does not copy them. Add the command to the script, so that you can build the box again at any time."
}

check_service() {
  local pid said show
  _v() { sed -n "s/^$1=//p" <<< "$show"; }
  stage "The service box is running, also after a restart of gull"
  [[ $(unit_state box) == active ]] || fail "The service \`box\` is not running. Its state is \`$(unit_state box)\`. Look at the last lines of \`sudo journalctl -u box\`."
  systemctl is-enabled -q box 2> /dev/null || fail "The service \`box\` is running, but it would not start after a restart of gull. The command \`systemctl enable\` changes this."
  stage "The API sees only the files of the box"
  for _ in 1 2 3 4 5; do pid=$(_api); [[ -n $pid ]] && break; sleep 1; done
  [[ -n $pid ]] || fail "The service is running, but there is no \`station-api\` in a box. The line \`ExecStart\` of \`box.service\` should start \`unshare\`, and then \`enter\`."
  [[ ! -e /proc/$pid/root/home && ! -e /proc/$pid/root/old ]] || fail "The API in the box can still see the files of gull."
  stage "The API in the box answers"
  said=$(_answers)
  if [[ $said != *wind_kn* ]]; then
    if grep -q '^api_listen *= *127\.' "/proc/$pid/root/etc/station/station.conf"; then fail "Nobody answers at \`172.20.0.2:8080\`. The API in the box still listens on \`127.0.0.1\`, and this is the box itself. Change \`api_listen\` in the script \`~/box/build\`, build the box again, and start the service."; fi
    fail "There is no reading from \`http://172.20.0.2:8080/latest\`. The answer is: \`${said:-nothing}\`."
  fi
  stage "The service has limits"
  show=$(systemctl show box -p MemoryMax,TasksMax,CPUQuotaPerSecUSec)
  [[ $(_v MemoryMax) == 16777216 ]] || fail "The limit for the memory is \`$(_v MemoryMax)\`, but it should be 16 MB. Write \`MemoryMax=16M\` into the section \`[Service]\` of \`box.service\`, and then run \`sudo systemctl daemon-reload\`."
  [[ $(_v TasksMax) == 20 ]] || fail "The limit for the number of processes is \`$(_v TasksMax)\`, but it should be 20. The setting is \`TasksMax\`."
  [[ $(_v CPUQuotaPerSecUSec) == 200ms ]] || fail "The limit for the processor is \`$(_v CPUQuotaPerSecUSec)\`, but it should be 20%, which is 200ms for each second. The setting is \`CPUQuota\`."
}

check_safe() {
  local pid said caps
  stage "The box starts again"
  [[ $(unit_state box) == active ]] || fail "The service \`box\` is not running. Its state is \`$(unit_state box)\`. Start it, and look at the last lines of \`sudo journalctl -u box\` if it does not work."
  timeout 25 systemctl restart box 2> /dev/null || fail "The service \`box\` does not start again within 25 seconds. Look at the last lines of \`sudo journalctl -u box\`."
  for _ in 1 2 3 4 5 6; do said=$(_answers); [[ $said == *wind_kn* ]] && break; sleep 1; done
  [[ $said == *wind_kn* ]] || fail "After the restart, the API in the box does not answer. Look at the last lines of \`sudo journalctl -u box\`."
  pid=$(_api)
  stage "The API does not run as root"
  [[ $(stat -c %U "/proc/$pid") == station ]] || fail "The API in the box runs as \`$(stat -c %U "/proc/$pid")\`, but it should run as \`station\`. Change the line in \`~/box/init\` that starts the program, build the box again, and start the service."
  caps=$(awk '/^CapEff:/ { print $2 }' "/proc/$pid/status")
  [[ $caps =~ ^0+$ ]] || fail "The API still has capabilities of root: \`$caps\`."
  stage "Nobody in the box can get more rights"
  [[ $(awk '/^NoNewPrivs:/ { print $2 }' "/proc/$pid/status") == 1 ]] || fail "A program in the box could still get more rights, for example with a file that has the setuid bit. The setting \`NoNewPrivileges=yes\` in \`box.service\` prevents this."
  stage "Root in the box cannot reach the disk"
  said=$(sh -c 'echo $$ > /sys/fs/cgroup/system.slice/box.service/cgroup.procs; exec nsenter -t "$1" -a /bin/mknod /tmp/course-disk b 8 0' sh "$pid" 2>&1)
  rm -f /srv/box/tmp/course-disk
  [[ $said == *"not permitted"* ]] || fail "We have tried the trick with \`mknod\` as root in your box, and it still works. The setting \`DevicePolicy=closed\` in \`box.service\` prevents it."
}
