check_experiments() {
  local show memory tasks quota now took died
  _v() { sed -n "s/^$1=//p" <<< "$show"; }
  stage "The slice has the three limits"
  systemctl daemon-reload
  show=$(systemctl show experiments.slice -p LoadState,FragmentPath,DropInPaths,MemoryMax,TasksMax,CPUQuotaPerSecUSec)
  [[ -n $(_v FragmentPath)$(_v DropInPaths) ]] || fail "systemd does not find any settings for \`experiments.slice\`. It looks for the file \`/etc/systemd/system/experiments.slice\`. If you have written numbers into \`/sys/fs/cgroup\`, they are gone after a restart."
  memory=$(_v MemoryMax); tasks=$(_v TasksMax); quota=$(_v CPUQuotaPerSecUSec)
  [[ $memory == 67108864 ]] || fail "The limit for the memory is \`${memory/infinity/not set}\`, but it should be 64 MB, which is 67108864 bytes. The setting is called \`MemoryMax\`, and its value is \`64M\`."
  [[ $quota == 300ms ]] || fail "The limit for the processor is \`${quota/infinity/not set}\` for each second, but it should be 300ms, which is 30%. The setting is called \`CPUQuota\`."
  [[ $tasks == 30 ]] || fail "The limit for the number of processes is \`$tasks\`, but it should be 30. The setting is called \`TasksMax\`."
  stage "The limits are still there after a restart"
  [[ "$(_v FragmentPath) $(_v DropInPaths)" == */etc/systemd/* ]] || fail "The settings are only in \`/run\`, and this directory is empty after a restart. Put them into \`/etc/systemd/system\`."
  stage "A program that copies itself is stopped at 30 processes"
  systemctl reset-failed course-bomb course-hog 2> /dev/null
  systemd-run -q --unit=course-bomb --slice=experiments.slice python3 -c '
import os, time
while True:
    try: os.fork()
    except OSError: time.sleep(1)' 2> /dev/null
  sleep 3
  now=$(cat /sys/fs/cgroup/experiments.slice/pids.current 2> /dev/null || echo 0)
  took=$(curl -s -o /dev/null -m 5 -w '%{http_code}' http://127.0.0.1:8080/latest)
  echo 1 > /sys/fs/cgroup/experiments.slice/course-bomb.service/cgroup.kill 2> /dev/null
  systemctl stop course-bomb 2> /dev/null
  (( now >= 10 && now <= 30 )) || fail "We have started a program that copies itself in your slice. After three seconds, the slice had $now processes."
  [[ $took == 200 ]] || fail "While the program was running, the API of the station did not answer within five seconds."
  tell "The program that copies itself had $now processes at most, and the API still answered."
  stage "A program that needs too much memory is ended"
  systemd-run -q --wait --unit=course-hog --slice=experiments.slice sh -c 'head -c 100M /dev/zero | tail > /dev/null' 2> /dev/null && died=no
  systemctl reset-failed course-hog 2> /dev/null
  [[ $died != no ]] || fail "A program in your slice could use 100 MB of memory."
}
