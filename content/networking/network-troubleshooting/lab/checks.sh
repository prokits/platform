# gull is asked first, then desk. Each is asked as the learner has left it, and once more after its network has started anew
# from its files: what was repaired in the kernel's memory only is gone then. The task says beforehand that this happens.
# Nothing is restarted before the first answers are right, so a check that fails there leaves everything as it was.

# When nginx first failed to get the address that gull does not have: "14:00:07", or the hour and the minute.
answer_first() {
  local time
  time=$(journalctl -u nginx -b -o short --no-pager | awk '/10\.20\.0\.20:80 failed \(99/ { print $3; exit }')
  printf '%s\n' "${time:-never, on this start of gull}" "${time%:*}"
}

# Set to "After the restart, " for the second round.
WHEN=

# The addresses of eth0, without the prefix length: "10.20.0.2 and 10.20.0.20".
addresses() { ip -4 -o address show dev eth0 | awk '{ sub(/\/.*/, "", $4); print $4 }' | paste -sd ' ' | sed 's/ / and /g'; }

# The value of a word in the part for eth0 of /etc/network/interfaces: `gateway`, `address`.
in_interfaces() { sed 's/#.*//' /etc/network/interfaces | awk -v word="$1" '$1 == "iface" { mine = $2 == "eth0" } mine && $1 == word { print $2; exit }'; }

# Does somebody on the network answer for this address?
neighbour() { ping -c 1 -w 2 "$1" > /dev/null 2>&1; ip neigh show "$1" | grep -q lladdr; }

names_from() { dig +time=1 +tries=1 "@$1" SOA station.internal > /dev/null 2>&1; }

# The line of /etc/hosts for a name, as "10.20.0.2 gull".
in_hosts() { awk -v name="$1" '{ sub(/#.*/, ""); for (i = 2; i <= NF; i++) if (tolower($i) == name) { print $1, $i; exit } }' /etc/hosts; }

# Why programs on this computer do not find an address for a name. $2 is the right address.
name_fault() {
  local name=$1 right=$2 got line server begun=$SECONDS
  got=$(as "$L" timeout 8 getent ahostsv4 "$name" | awk '$2 == "STREAM" { print $1; exit }')
  server=$(awk '$1 == "nameserver" { print $2; exit }' /etc/resolv.conf 2> /dev/null)
  if [[ $got == "$right" ]]; then
    ((SECONDS - begun > 3)) && ! names_from "$server" || return 0
    echo "it takes $((SECONDS - begun)) seconds to find \`$name\`. Programs ask $server first, and no name server answers there."
    return 1
  fi
  line=$(in_hosts "$name")
  [[ -z $got || -z $line ]] || { echo "\`$name\` leads to $got, by a line in \`/etc/hosts\`. In DNS it is $right."; return 1; }
  [[ -z $got ]] || { echo "\`$name\` leads to $got, and not to $right."; return 1; }
  [[ -n $server ]] || { echo "programs find no address for \`$name\`. \`/etc/resolv.conf\` names no name server."; return 1; }
  names_from "$server" || { echo "programs find no address for \`$name\`. By \`/etc/resolv.conf\` they ask $server, and no name server answers there."; return 1; }
  echo "programs find no address for \`$name\`, though the name server at $server answers."
  return 1
}

# http://outside.test/ from this computer, as learner. If it does not open, the first thing that is wrong on the way.
outside() {
  local me=$1 got via file
  got=$(as "$L" curl -sS -m 6 http://outside.test/ 2>&1) && [[ $got == Hello* ]] && return
  file=$(in_interfaces gateway)
  via=$(ip route get 192.0.2.10 2>&1)
  if [[ $via != *" dev "* ]]; then
    [[ -z $(ip -4 -o address show dev eth0) ]] && fail "${WHEN}$me has no IPv4 address on \`eth0\`."
    fail "${WHEN}$me has no route to 192.0.2.10. Its routing table has no line for addresses outside its own network$([[ -n $file ]] || echo ", and \`/etc/network/interfaces\` names no \`gateway\`")."
  fi
  via=$(sed -nE 's/.* via ([0-9.]+) .*/\1/p' <<< "$via" | head -n 1)
  [[ -n $via ]] || fail "${WHEN}$me takes 192.0.2.10 for a neighbour. No route leads to it by the router."
  if ! neighbour "$via"; then
    got="${WHEN}$me sends packets for 192.0.2.10 to $via, and nobody on the network has that address."
    [[ -z $WHEN ]] || fail "$got This is what \`/etc/network/interfaces\` says. The right route was in the kernel's memory only."
    [[ $file == "$via" || -z $file ]] || fail "$got \`/etc/network/interfaces\` names $file. The kernel has not heard of that yet."
    fail "$got"
  fi
  got=$(name_fault outside.test 192.0.2.10) || fail "On $me, $got"
  [[ $via == 10.20.0.1 ]] || fail "${WHEN}$me sends packets for 192.0.2.10 to $via. That computer is there, and does not pass them on."
  got=$(as "$L" curl -sS -m 6 http://outside.test/ 2>&1)
  fail "${WHEN}$me does not get the page: \`${got%%$'\n'*}\`"
}

# Port 80 at 10.20.0.2, on gull. If the station's page is not there, what is.
page_on_gull() {
  local all who fault state value
  curl -skL -m 5 --connect-to ::10.20.0.2: http://gull/ | cmp -s - /var/www/station/index.html && return
  value=$(addresses)
  [[ " $value " == *' 10.20.0.2 '* ]] ||
    fail "${WHEN}gull has the address ${value:-of no network} on \`eth0\`, and no longer 10.20.0.2. That is where DNS sends whoever asks for \`gull\`."
  state=$(systemctl is-active nginx)
  if [[ $state != active ]]; then
    fault=$(nginx -t 2>&1 | sed -nE 's/^.*\[emerg\] ([0-9]+#[0-9]+: )?//p' | head -n 1)
    [[ -n $fault ]] || fail "${WHEN}\`nginx.service\` on gull is \`$state\`, so nobody listens on port 80. It has not been started since its file was put right."
    fail "${WHEN}\`nginx.service\` on gull is \`$state\`, so nobody listens on port 80. It cannot start with its files: \`$fault\`"
  fi
  all=$(ss -Htlnp 'sport = 80' | awk '{ print $4 }' | sort -u | paste -sd ' ' | sed 's/ /` and `/g')
  who=$(ss -Htln 'sport = 80' | awk '$4 ~ /^(0\.0\.0\.0|\*|10\.20\.0\.2):80$/')
  [[ -n $all ]] || fail "${WHEN}nginx runs on gull, and nobody listens on port 80."
  [[ -n $who ]] || fail "${WHEN}nginx listens on \`$all\` only. \`gull\` leads to 10.20.0.2, and port 80 is closed there."
  value=$(curl -sk -m 5 http://10.20.0.2/ | sed -n 's|.*<title>\(.*\)</title>.*|\1|p' | head -n 1)
  fail "${WHEN}somebody answers on port 80 of gull, and it is not the station's page${value:+, but “$value”}."
}

# Start the network from its files, and say so if that fails. The terminals do not notice.
network_anew() {
  local out
  out=$(timeout 12 systemctl restart networking 2>&1) && return
  out=$(journalctl -u networking -b -o cat -n 20 --no-pager | grep -iE 'error|ifup:|cannot|failed to' | grep -v 'systemd\|exited' | head -n 1)
  fail "networking on $1 does not start with \`/etc/network/interfaces\` as it is now${out:+: \`$out\`}"
}

check_reports() {
  tell SAME "$(declare -f addresses in_interfaces neighbour names_from in_hosts name_fault outside network_anew)"

  stage "gull: \`http://outside.test/\` opens"
  outside gull
  stage "gull: the station's page is open to other computers"
  page_on_gull

  stage "gull: both are still so after a restart of networking and nginx"
  network_anew gull
  timeout 10 systemctl restart nginx 2> /dev/null
  WHEN='After the restart, '
  page_on_gull
  outside gull
}

# on: desk
check_reports() {
  local name right line got server
  eval "$SAME"
  # What desk gets from http://gull/, or the reason why it gets nothing.
  page() {
    got=$(as "$L" curl -sSkL -m 8 http://gull/ 2>&1) && [[ $got == *'Weather station gull'* ]] ||
      fail "${WHEN}desk does not get the station's page: \`${got%%$'\n'*}\`"
  }

  stage "desk: names come from DNS"
  while read -r name right; do
    line=$(in_hosts "$name")
    if [[ -n $line ]]; then
      server=$(awk '$1 == "nameserver" { print $2; exit }' /etc/resolv.conf)
      names_from "${server:-10.20.0.1}" ||
        fail "desk has \`$line\` in \`/etc/hosts\`. That helps with this one name. For all others it asks $server, and no name server answers there."
      fail "desk has \`$line\` in \`/etc/hosts\`. When this address changes, DNS will know, and this line will not."
    fi
    line=$(name_fault "$name" "$right") || fail "On desk, $line"
  done <<< $'gull 10.20.0.2\nwww.station.internal 10.20.0.2\noutside.test 192.0.2.10'

  stage "desk: \`http://gull/\` and \`http://outside.test/\` open"
  page
  outside desk

  stage "desk: both still do after a restart of networking"
  network_anew desk
  WHEN='After the restart, '
  page
  outside desk

  for server in $(awk '$1 == "nameserver" && $2 != "10.20.0.1" { print $2 }' /etc/resolv.conf); do
    names_from "$server" || note "\`/etc/resolv.conf\` on desk still names $server as well, and no name server answers there. Every new name waits for it first."
  done
}
