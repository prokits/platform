check_line() {
  local answer pids pid eff bnd user bit=$((1 << 10)) file
  stage "The display gets its line"
  wait_for 5 bash -c 'ss -Htln "sport = :17" | grep -q .' || fail "Nobody is waiting for a connection on port 17. The state of \`station-line\` is \`$(unit_state station-line)\`. You find the reason with \`sudo systemctl status station-line\`."
  answer=$(timeout 8 nc -d 127.0.0.1 17)
  [[ $answer == *wind_kn* ]] || fail "Somebody is waiting on port 17, but the answer is not a reading. The answer was: \`${answer:0:80}\`."
  stage "The program does not run as root"
  pids=$(systemctl show -p MainPID --value station-line)
  user=$(systemctl show -p User --value station-line)
  if [[ $pids == 0 ]]; then
    user=$(systemctl show -p User --value 'station-line@*' | grep . | head -n 1)
    [[ -n $user ]] || user=$(systemctl show -p User --value station-line)
  fi
  [[ -n $user && $user != root && $user != 0 ]] || fail "\`station-line\` now runs as root. Then a mistake in this small program would give an attacker the whole computer. Let it run as \`station\` again."
  stage "The program has no other right of root"
  if [[ $pids != 0 ]]; then
    eff=0x$(awk '$1 == "CapEff:" { print $2 }' "/proc/$pids/status")
    bnd=0x$(awk '$1 == "CapBnd:" { print $2 }' "/proc/$pids/status")
    (((eff & ~bit) == 0)) || fail "The program has more rights than it needs: \`$(capsh --decode="${eff#0x}" | cut -d = -f 2-)\`. For the port, \`cap_net_bind_service\` is enough."
    (((bnd & ~bit) == 0)) || fail "The program has only the right that it needs now. But it could still get others, because its bounding set contains more than \`cap_net_bind_service\`. Limit it with \`CapabilityBoundingSet=\`."
  fi
  stage "Nobody else has got a new right"
  file=$(getcap -r /usr/bin /usr/sbin /usr/local 2> /dev/null | grep -v '^/usr/bin/ping ' | head -n 1)
  [[ -z $file ]] || fail "This program has a capability now, and every user of gull can run it: \`$file\`. Remove it with \`sudo setcap -r\` and the name of the file, and give the right only to the service."
  (($(cat /proc/sys/net/ipv4/ip_unprivileged_port_start) == 1024)) || fail "All users of gull may now use low ports, because the setting \`net.ipv4.ip_unprivileged_port_start\` was changed. Set it to 1024 again, and give the right only to the service."
  stage "The service starts again after a restart of gull"
  systemctl is-enabled -q station-line 2> /dev/null || systemctl is-enabled -q station-line.socket 2> /dev/null || fail "\`station-line\` is running, but it is not enabled. After the next restart of gull, the display would stay dark."
}
