# gull is asked first, then desk. Each is asked as the learner has left it, and once more after its network has started anew
# from its files: what was repaired in the kernel's memory only is gone then. The task says beforehand that this happens.
# Nothing is restarted before the first answers are right, so a check that fails there leaves everything as it was.

# When nginx first failed to get the address that gull does not have: "14:00:07", or the hour and the minute.
answer_first() {
  local time
  time=$(journalctl -u nginx -b -o short --no-pager | awk '/10\.20\.0\.20:80 failed \(99/ { print $3; exit }')
  printf '%s\n' "${time:-never since the last start of gull}" "${time%:*}"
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
    echo "it took $((SECONDS - begun)) seconds to find the address of \`$name\`. Programs ask the name server $server first, but nobody answers at this address. Look at the first line with \`nameserver\` in \`/etc/resolv.conf\`."
    return 1
  fi
  line=$(in_hosts "$name")
  [[ -z $got || -z $line ]] || { echo "the name \`$name\` leads to $got, because there is a line for it in \`/etc/hosts\`. But the right address, which is stored in DNS, is $right. Delete this line."; return 1; }
  [[ -z $got ]] || { echo "the name \`$name\` leads to $got, but it should lead to $right."; return 1; }
  [[ -n $server ]] || { echo "programs do not find an address for \`$name\`, because there is no line with \`nameserver\` in \`/etc/resolv.conf\`. It should be \`nameserver 10.20.0.1\`."; return 1; }
  names_from "$server" || { echo "programs do not find an address for \`$name\`. The file \`/etc/resolv.conf\` says that they should ask the name server $server, but no name server answers at this address."; return 1; }
  echo "programs do not find an address for \`$name\`, although the name server $server answers."
  return 1
}

# http://outside.test/ from this computer, as learner. If it does not open, the first thing that is wrong on the way.
outside() {
  local me=$1 got via file
  got=$(as "$L" curl -sS -m 6 http://outside.test/ 2>&1) && [[ $got == Hello* ]] && return
  file=$(in_interfaces gateway)
  via=$(ip route get 192.0.2.10 2>&1)
  if [[ $via != *" dev "* ]]; then
    [[ -z $(ip -4 -o address show dev eth0) ]] && fail "${WHEN}$me does not have an IPv4 address on \`eth0\`. Look at the line with \`address\` in \`/etc/network/interfaces\`, and then run \`sudo systemctl restart networking\`."
    fail "${WHEN}$me does not have a route to 192.0.2.10, because there is no default route in its routing table.$([[ -n $file ]] || echo " In \`/etc/network/interfaces\`, there is no line with \`gateway\`. Check whether the word is spelled correctly.")"
  fi
  via=$(sed -nE 's/.* via ([0-9.]+) .*/\1/p' <<< "$via" | head -n 1)
  [[ -n $via ]] || fail "${WHEN}$me tries to reach 192.0.2.10 directly, as if it were in its own network. The packets for this address should go to the router 10.20.0.1. Compare your routes with \`ip route\`."
  if ! neighbour "$via"; then
    got="${WHEN}$me sends its packets for 192.0.2.10 to the router $via, but nobody in the network has this address."
    [[ -z $WHEN ]] || fail "$got This address is in \`/etc/network/interfaces\`. You have changed the route, but only in the memory of the kernel. Change the line with \`gateway\` in the file too."
    [[ $file == "$via" || -z $file ]] || fail "$got The file \`/etc/network/interfaces\` already contains $file, but the kernel does not use it yet. Run \`sudo systemctl restart networking\`."
    fail "$got Look at the line with \`gateway\` in \`/etc/network/interfaces\`."
  fi
  got=$(name_fault outside.test 192.0.2.10) || fail "On $me, $got"
  [[ $via == 10.20.0.1 ]] || fail "${WHEN}$me sends its packets for 192.0.2.10 to $via. This computer exists, but it is not a router, so it does not send the packets on. The router has the address 10.20.0.1."
  got=$(as "$L" curl -sS -m 6 http://outside.test/ 2>&1)
  fail "${WHEN}$me does not get the page \`http://outside.test/\`. \`curl\` says: \`${got%%$'\n'*}\`"
}

# Port 80 at 10.20.0.2, on gull. If the station's page is not there, what is.
page_on_gull() {
  local all who fault state value nobody=Nobody
  [[ -z $WHEN ]] || nobody="${WHEN}nobody"
  curl -skL -m 5 --connect-to ::10.20.0.2: http://gull/ | cmp -s - /var/www/station/index.html && return
  value=$(addresses)
  [[ " $value " == *' 10.20.0.2 '* ]] ||
    fail "${WHEN}gull has ${value:+the address }${value:-no address} on \`eth0\`, but it should still have 10.20.0.2. DNS gives this address to everybody who asks for \`gull\`, so nobody finds it any more. The new address is only for next week."
  state=$(systemctl is-active nginx)
  if [[ $state != active ]]; then
    fault=$(nginx -t 2>&1 | sed -nE 's/^.*\[emerg\] ([0-9]+#[0-9]+: )?//p' | head -n 1)
    [[ -n $fault ]] || fail "$nobody is listening on port 80 of gull, because the service \`nginx\` is not running. Its files are right now, so start it with \`sudo systemctl restart nginx\`."
    fail "$nobody is listening on port 80 of gull, because the service \`nginx\` is not running. It cannot start, and \`sudo nginx -t\` says why: \`$fault\`"
  fi
  all=$(ss -Htlnp 'sport = 80' | awk '{ print $4 }' | sort -u | paste -sd ' ' | sed 's/ /` and `/g')
  who=$(ss -Htln 'sport = 80' | awk '$4 ~ /^(0\.0\.0\.0|\*|10\.20\.0\.2):80$/')
  [[ -n $all ]] || fail "${WHEN}nginx is running on gull, but it does not listen on port 80. Look at the line with \`listen\` in \`/etc/nginx/sites-available/station\`."
  [[ -n $who ]] || fail "${WHEN}nginx only listens on \`$all\`. But the name \`gull\` leads to 10.20.0.2, and nobody is listening on port 80 of this address. Look at the line with \`listen\` in \`/etc/nginx/sites-available/station\`."
  value=$(curl -sk -m 5 http://10.20.0.2/ | sed -n 's|.*<title>\(.*\)</title>.*|\1|p' | head -n 1)
  fail "${WHEN}gull answers on port 80, but it does not send the page of the station.${value:+ It shows a page with the title \"$value\".}"
}

# Start the network from its files, and say so if that fails. The terminals do not notice.
network_anew() {
  local out
  out=$(timeout 12 systemctl restart networking 2>&1) && return
  out=$(journalctl -u networking -b -o cat -n 20 --no-pager | grep -iE 'error|ifup:|cannot|failed to' | grep -v 'systemd\|exited' | head -n 1)
  fail "The service \`networking\` on $1 cannot start, so there is probably a mistake in \`/etc/network/interfaces\`.${out:+ It says: \`$out\`}"
}

check_reports() {
  tell SAME "$(declare -f addresses in_interfaces neighbour names_from in_hosts name_fault outside network_anew)"

  stage "gull: \`http://outside.test/\` opens"
  outside gull
  stage "gull: other computers can open the page of the station"
  page_on_gull

  stage "gull: both still work after a restart of networking and nginx"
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
      fail "${WHEN}desk does not get the page of the station from \`http://gull/\`. \`curl\` says: \`${got%%$'\n'*}\`"
  }

  stage "desk: names are found with DNS"
  while read -r name right; do
    line=$(in_hosts "$name")
    if [[ -n $line ]]; then
      server=$(awk '$1 == "nameserver" { print $2; exit }' /etc/resolv.conf)
      names_from "${server:-10.20.0.1}" ||
        fail "desk has the line \`$line\` in \`/etc/hosts\`. This only helps with this one name. For all other names, desk asks the name server $server, but no name server answers at this address. Delete the line, and correct the address in \`/etc/resolv.conf\`."
      fail "desk has the line \`$line\` in \`/etc/hosts\`. If the address changes one day, it will be changed in DNS, but desk will still use this line. So delete it."
    fi
    line=$(name_fault "$name" "$right") || fail "On desk, $line"
  done <<< $'gull 10.20.0.2\nwww.station.internal 10.20.0.2\noutside.test 192.0.2.10'

  stage "desk: \`http://gull/\` and \`http://outside.test/\` open"
  page
  outside desk

  stage "desk: both still open after a restart of networking"
  network_anew desk
  WHEN='After the restart, '
  page
  outside desk

  for server in $(awk '$1 == "nameserver" && $2 != "10.20.0.1" { print $2 }' /etc/resolv.conf); do
    names_from "$server" || note "There is still a line for the name server $server in \`/etc/resolv.conf\` on desk, but no name server answers at this address. It would be better to delete this line, because programs may wait for it."
  done
}
