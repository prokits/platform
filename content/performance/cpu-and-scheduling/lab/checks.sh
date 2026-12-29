check_shares() {
  local unit weight quota used0 used1 wall share
  _show() { systemctl show -P "$2" "$1"; }
  _used() { sed -n 's/^usage_usec //p' "/sys/fs/cgroup/system.slice/$1.service/cpu.stat" 2> /dev/null; }
  _saved() { grep -qs "^$2=" /etc/systemd/system.control/"$1".service.d/*.conf /etc/systemd/system/"$1".service /etc/systemd/system/"$1".service.d/*.conf; }
  systemctl daemon-reload
  stage "Both programs are running"
  for unit in forecast thumbs; do
    [[ $(unit_state $unit) == active ]] || fail "The service \`$unit\` is not running. Both programs should continue to work. Start it with \`sudo systemctl start $unit\`."
  done
  stage "The forecast has a low weight"
  weight=$(_show forecast CPUWeight)
  [[ $(_show forecast CPUQuotaPerSecUSec) == infinity ]] || fail "The service \`forecast\` has a limit, so it cannot use the time that nobody else wants. Remove the limit with \`sudo systemctl set-property forecast CPUQuota=\`, and use a weight."
  if [[ $weight == '[not set]' || $weight == 18446744073709551615 ]]; then
    [[ $(cat /sys/fs/cgroup/system.slice/forecast.service/cpu.weight) == 100 ]] || fail "The weight of the group is changed, but systemd does not know about it. After the next start of the service, it would be 100 again. Use \`systemctl set-property\`."
    [[ $(ps -o ni= -C forecast) -gt 0 || $(_show forecast Nice) -gt 0 ]] && fail "The nice value of the forecast is changed, but this has no effect between two services. You need the weight of the service, \`CPUWeight\`."
    fail "The service \`forecast\` has the normal weight, which is 100. Give it a lower one with the setting \`CPUWeight\`."
  fi
  [[ $weight == idle ]] || (( weight <= 20 )) || fail "The weight of \`forecast\` is $weight. It should be 20 or lower, so that the other services get nearly all of the time when they need it."
  stage "The pictures get no more than a fifth of the processor"
  quota=$(_show thumbs CPUQuotaPerSecUSec)
  [[ $quota != infinity ]] || fail "The service \`thumbs\` has no limit for the processor. The setting is called \`CPUQuota\`."
  [[ $quota == 1[5-9]?ms || $quota == 200ms ]] || fail "The limit of \`thumbs\` is $quota for each second. A fifth of the processor is 200ms, which you write as \`CPUQuota=20%\`."
  stage "Both settings are still there after a restart"
  _saved forecast CPUWeight || fail "The weight of \`forecast\` is only saved in \`/run\`, and this directory is empty after a restart. Use \`systemctl set-property\` without the option \`--runtime\`."
  _saved thumbs CPUQuota || fail "The limit of \`thumbs\` is only saved in \`/run\`, and this directory is empty after a restart. Use \`systemctl set-property\` without the option \`--runtime\`."
  stage "Another service gets the processor when it needs it"
  systemctl reset-failed course-load 2> /dev/null
  systemd-run -q --unit=course-load -p RuntimeMaxSec=8 sh -c 'while :; do :; done'
  sleep 0.5
  used0=$(_used course-load); wall=$(date +%s%3N)
  sleep 3
  used1=$(_used course-load); wall=$(( $(date +%s%3N) - wall ))
  systemctl stop course-load 2> /dev/null; systemctl reset-failed course-load 2> /dev/null
  share=$(( (used1 - used0) / 10 / wall ))
  (( share >= 60 )) || fail "We have started a third service for three seconds. It got only $share% of the processor."
  tell "We have started a third service for three seconds. It got $share% of the processor."
  stage "The forecast uses the time that is left"
  used0=$(_used forecast); wall=$(date +%s%3N)
  sleep 2
  used1=$(_used forecast); wall=$(( $(date +%s%3N) - wall ))
  share=$(( (used1 - used0) / 10 / wall ))
  (( share >= 50 )) || fail "Nobody else wanted the processor, but the forecast got only $share% of it."
  tell "Without this service, the forecast gets $share%."
}
