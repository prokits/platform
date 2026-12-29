check_disk() {
  local unit pid flags limits before reads times middle
  systemctl daemon-reload
  stage "Both services are running"
  for unit in gauge-log tide-search; do
    [[ $(unit_state $unit) == active ]] || fail "The service \`$unit\` is not running. Both services should continue to work. Start it with \`sudo systemctl start $unit\`."
  done
  stage "Each line is still written to the disk immediately"
  pid=$(main_pid gauge-log)
  flags=$(for f in /proc/"$pid"/fd/*; do [[ $(readlink "$f") == /srv/gauge/levels.csv ]] && sed -n 's/^flags:[[:space:]]*//p' "/proc/$pid/fdinfo/${f##*/}"; done | head -1)
  [[ -n $flags ]] || fail "The service \`gauge-log\` does not write to \`/srv/gauge/levels.csv\` any more. You do not have to change this service."
  (( 8#$flags & 8#10000 )) || fail "The program \`gauge-log\` does not wait for the disk any more. It is faster now, but the last lines are lost if the power fails. Undo this change, and slow down the search instead."
  [[ -z $(systemctl show -P IOWriteIOPSMax gauge-log)$(systemctl show -P IOReadIOPSMax gauge-log)$(systemctl show -P IOWriteBandwidthMax gauge-log) ]] || fail "The service \`gauge-log\` has a limit now. It is the service that should be fast. Remove its limit, and give one to \`tide-search\`."
  stage "The search has a limit for the old disk"
  limits=$(systemctl show -P IOReadIOPSMax tide-search; systemctl show -P IOReadBandwidthMax tide-search)
  if [[ -z ${limits//[[:space:]]/} ]]; then
    [[ $(systemctl show -P IOSchedulingClass tide-search) == idle || $(ionice -p "$(pgrep -o -x seek)") == idle ]] && fail "The search has the class \`idle\` now. This helps a little, but one line still needs about 0.25 seconds. The search needs a limit, \`IOReadIOPSMax\`."
    fail "The service \`tide-search\` has no limit for reading. The setting is called \`IOReadIOPSMax\`. Its value consists of the name of the disk and a number."
  fi
  grep -q '43:0 ' /sys/fs/cgroup/system.slice/tide-search.service/io.max || fail "The search has a limit, but not for the old disk. The setting is: \`${limits//$'\n'/}\`. The name of the old disk is \`/dev/nbd0\`."
  stage "The limit is still there after a restart"
  grep -qsE '^IORead(IOPS|Bandwidth)Max=.' /etc/systemd/system.control/tide-search.service.d/*.conf /etc/systemd/system/tide-search.service /etc/systemd/system/tide-search.service.d/*.conf || fail "The limit is only saved in \`/run\`, and this directory is empty after a restart. Use \`systemctl set-property\` without the option \`--runtime\`."
  stage "A line of the water level is on the disk within 0.15 seconds"
  _reads() { sed -n 's/^43:0 .*rios=\([0-9]*\).*/\1/p' /sys/fs/cgroup/system.slice/tide-search.service/io.stat; }
  before=$(_reads)
  sleep 7
  reads=$(( ($(_reads) - before) / 7 ))
  times=$(journalctl -u gauge-log -n 5 -o cat | sed -n 's/^line written in \(.*\) s$/\1/p' | sort -n)
  middle=$(sed -n 3p <<< "$times")
  awk -v t="${middle:-9}" 'BEGIN { exit !(t < 0.15) }' || fail "We have looked at the last five lines of \`gauge-log\`. The middle one needed $middle seconds, and the search does $reads reads per second. Try a lower limit."
  tell "The last five lines needed ${times//$'\n'/, } seconds."
  stage "The search continues"
  (( reads >= 1 )) || fail "The search does not read anything any more. It may be slow, but it should not stop."
  tell "The search does $reads reads per second."
}
