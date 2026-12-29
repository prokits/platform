# on: gull
_started() {
  stage "Server $1 has been broken and not repaired by the script"
  [[ -e /var/lib/course/broken/started-$1 ]] || fail "You have not started this case yet, or the script has repaired it for you. Start it with \`sudo ~/broken $1\`."
}

check_server1() {
  local others time age i
  _started 1
  stage "Only the collector reads from the sensor"
  others=$(fuser /dev/ttyS1 2> /dev/null | tr -s ' ' '\n' | grep -vx "$(main_pid station-collect)" | grep -c '[0-9]')
  (( others == 0 )) || fail "The collector is not the only program that reads from \`/dev/ttyS1\`. As long as this is true, the answers of the sensor go to the wrong program."
  stage "The API gives out new readings"
  for i in {1..14}; do
    time=$(curl -s -m 3 http://127.0.0.1:8080/latest | sed -n 's/.*"time":"\([^"]*\)".*/\1/p')
    age=$(( $(date +%s) - $(date -d "${time:-1970-01-01}" +%s) ))
    (( age <= 15 )) && break
    sleep 1
  done
  (( age <= 15 )) || fail "The newest reading of the API is \`${time:-not there}\`, and it is $(date +%T) now. The collector asks the sensor every ten seconds."
  tell "The newest reading is $age seconds old."
}

check_server2() {
  _started 2
  stage "The firewall still protects gull"
  nft list chain inet filter input 2> /dev/null | grep -q 'policy drop' || fail "The firewall is off, or it lets everything in. The page may work now, but gull is not protected any more."
  probe tcp 22 silent "A computer that nobody knows, 10.20.0.66, can reach port 22 of gull now. Before, only desk could do this."
  stage "gull can talk to itself"
  curl -s -m 3 -o /dev/null http://127.0.0.1:8080/latest || fail "On gull itself, \`curl http://127.0.0.1:8080/latest\` still gets no answer."
  stage "This is still true after a restart"
  nft list chain inet filter input | grep -q 'iif.*"\?lo"\?.*accept' && ! grep -qE '^[^#]*\biif(name)? "?lo"? .*accept' /etc/nftables.conf && fail "The rule is only in the kernel. After the next start, gull reads \`/etc/nftables.conf\` again, and there is no rule for the interface \`lo\` in this file."
  nft -c -f /etc/nftables.conf 2> /dev/null || fail "\`/etc/nftables.conf\` contains a mistake. The command \`sudo nft -c -f /etc/nftables.conf\` shows you the line."
}

check_server3() {
  local name start took
  _started 3
  stage "Names are found quickly"
  for name in gull desk gw.station.internal; do
    start=$(date +%s%3N)
    timeout 12 getent hosts "$name" > /dev/null || fail "gull does not find the name \`$name\` any more."
    took=$(( $(date +%s%3N) - start ))
    (( took < 700 )) || fail "\`getent hosts $name\` still needs $((took / 1000)).$((took % 1000 / 100)) seconds. Whom does gull ask, and who does not answer?"
  done
  tell "Three names were found without waiting."
}

# on: desk
check_server2() {
  stage "The page works from desk"
  as "$L" curl -q -s -f -m 5 https://gull.station.internal/api/latest | grep -q '"wind_kn"' || fail "From desk, \`https://gull.station.internal/api/latest\` still does not show a reading within five seconds."
}
