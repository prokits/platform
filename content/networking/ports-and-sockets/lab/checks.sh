# gull is looked at first: who listens where, what nginx gives out, and what its files say. Then desk asks as a visitor does.

# The ports of gull that desk can connect to: all that a program listens on, but not at 127.0.0.1 or for IPv6 only.
answer_reachable() {
  ss -Htln | awk '{ print $4 }' | grep -vE '^(127\.|\[)' | sed 's/.*://' | sort -un
}

# Every listening socket with its port, its address, its program and one of the program's processes: "80 127.0.0.1 nginx 516".
listeners() {
  ss -Htlnp |
    sed -nE 's/^LISTEN +[0-9]+ +[0-9]+ +(.*):([0-9]+) +[^ ]+ *(users:\(\("([^"]*)",pid=([0-9]+).*)?$/\2 \1 \4 \5/p'
}

# Those of them that a packet for 10.20.0.2 gets to. `*` stands for IPv4 and IPv6 together.
open_ones() { awk '$2 ~ /^(0\.0\.0\.0|\*|10\.20\.0\.2)(%|$)/ { found = 1; print } END { exit !found }'; }

# What the files of nginx have after `listen` for port 80, one to a line. "80" alone stands for every address.
listens() {
  grep -oE '\blisten[[:space:]]+[^;]+;' | sed -E 's/^listen[[:space:]]+//; s/;$//' |
    awk '$1 == "80" || $1 ~ /:80$/ || $1 !~ /[:]|^[0-9]+$|^unix/'
}
wide() { grep -E '^(80|(\*|0\.0\.0\.0|10\.20\.0\.2)(:80)?)([[:space:]]|$)|^\[::\]:80 .*ipv6only=off'; }

# The unit that a process belongs to, if it is one that starts with gull.
unit_of() {
  local unit
  unit=$(sed -nE 's|^0::/system\.slice/(.*/)?([^/]+\.service)$|\2|p' "/proc/$1/cgroup" 2> /dev/null)
  [[ -n $unit && $(systemctl is-enabled "$unit" 2> /dev/null) == enabled ]] && echo "$unit"
}

# When the site was last changed, and when nginx last failed to take over its files, in seconds. 0 if it never did.
changed() { stat -Lc %Z /etc/nginx/sites-enabled/* /etc/nginx/nginx.conf 2> /dev/null | sort -n | tail -n 1; }
refused() {
  local last
  last=$(grep -F '[emerg]' /var/log/nginx/error.log 2> /dev/null | tail -n 1 | cut -d' ' -f1,2)
  [[ -n $last ]] && date -d "${last//\//-}" +%s || echo 0
}

# The station's page, asked for as desk does it, but at any port.
page() { curl -skL -m 3 --connect-to ::10.20.0.2: "http://gull:$1/"; }

check_open() {
  local all here open others config fault state port who pid title value
  all=$(listeners)
  config=$(nginx -T 2> /dev/null | sed 's/#.*//')
  # Without the time and the process in front.
  fault=$(nginx -t 2>&1 | sed -nE 's/^.*\[emerg\] ([0-9]+#[0-9]+: )?//p' | head -n 1)
  here=$(grep '^80 ' <<< "$all")
  open=$(open_ones <<< "$all")
  # Other doors that could lead to the page or to the API. Not SSH, and not the learner's own nc.
  others=$(awk '$1 != 22 && $1 != 80 && $3 != "nc"' <<< "$open")

  stage "gull: port 80 is open to other computers"
  if [[ $'\n'$open != *$'\n80 '* ]]; then
    state=$(systemctl is-active nginx)
    [[ $state == active ]] ||
      fail "On gull, nginx is not running: \`nginx.service\` is \`$state\`.${fault:+ There is a mistake in its files, because \`nginx -t\` says: \`$fault\`. Repair this first.} Start nginx with \`sudo systemctl restart nginx\`."
    # Is the page on offer at another port?
    while read -r port _ who pid; do
      [[ -n $port ]] && page "$port" | cmp -s - /var/www/station/index.html || continue
      fail "On gull, \`$who\` offers the page on port $port. But \`http://gull/\` uses port 80, and there, other computers still cannot connect. Change the line with \`listen\` in the file of the site instead.$([[ $who == nginx || -n $(unit_of "$pid") ]] || echo " Somebody has started \`$who\` in a terminal, so the page would also disappear when this terminal is closed.")"
    done <<< "$others"
    value=$(awk '{ print $2 ":80" }' <<< "$here" | sort -u | paste -sd ' ' | sed 's/ /` and `/g')
    if listens <<< "$config" | wide > /dev/null; then
      if (($(refused) >= $(changed))); then
        fail "On gull, the file of the site contains \`listen $(listens <<< "$config" | wide | head -n 1);\`, but nginx still listens only on \`$value\`. nginx has tried to use the new file, but this failed, so it has kept its old settings. The reason is at the end of the file \`/var/log/nginx/error.log\`."
      fi
      fail "On gull, the file of the site contains \`listen $(listens <<< "$config" | wide | head -n 1);\`, but nginx still listens only on \`$value\`. It has not read the file since you changed it. Run \`sudo systemctl restart nginx\`."
    fi
    [[ -z $fault ]] || fail "On gull, nginx still listens only on \`$value\`, because it cannot use the new file. \`nginx -t\` says: \`$fault\`"
    [[ $here != *'[::]'* ]] ||
      fail "On gull, nginx listens on \`$value\`. But \`[::]\` stands for the IPv6 addresses only, and desk uses the IPv4 address 10.20.0.2. Write \`listen 80;\` into the file of the site."
    [[ -n $here ]] || fail "On gull, no program is listening on port 80. The file of the site, \`/etc/nginx/sites-available/station\`, needs the line \`listen 80;\`, and the site has to be enabled in \`/etc/nginx/sites-enabled\`."
    fail "On gull, nginx only listens on \`$value\`, so other computers cannot connect. desk sends its packets to 10.20.0.2. Change the line with \`listen\` in \`/etc/nginx/sites-available/station\`, and restart nginx."
  fi

  stage "gull: nginx offers the page of the station on this port"
  read -r _ value who pid <<< "$(grep -m 1 '^80 ' <<< "$open")"
  if [[ $who != nginx ]]; then
    state=$(unit_of "$pid")
    [[ -n $state ]] ||
      fail "On gull, the program \`$who\` listens on \`$value:80\`, and not nginx. It is the process $pid, and it was started by hand. When it ends, the page disappears. End this process, and let nginx listen on this address itself."
    note "On \`$value:80\`, the program \`$who\` from the service \`$state\` is listening, and it passes the requests on. This works, but nginx could listen there itself."
  fi
  if ! page 80 | cmp -s - /var/www/station/index.html; then
    title=$(page 80 | sed -n 's|.*<title>\(.*\)</title>.*|\1|p' | head -n 1)
    [[ ! -e /etc/nginx/sites-enabled/default || $title != *nginx* ]] ||
      fail "Other computers can connect to gull now, but they get another page with the title “$title”. This page belongs to the site \`default\`, which is enabled again. Remove \`/etc/nginx/sites-enabled/default\`, and restart nginx."
    fail "Other computers can connect to gull now, but they do not get the page of the station. They get $([[ -n $title ]] && echo "a page with the title “$title”" || echo "an answer without a title") instead."
  fi

  stage "gull: this still works after a restart of nginx"
  [[ -z $fault ]] || fail "On gull, nginx is still running with the settings that it has read earlier. But there is a mistake in its files now, so it could not start again. \`nginx -t\` says: \`$fault\`"
  value=$(systemctl is-enabled nginx 2> /dev/null)
  [[ $value == enabled ]] || fail "On gull, \`nginx.service\` is \`$value\`, so nginx does not start together with gull. Run \`sudo systemctl enable nginx\`."
  if [[ $who == nginx ]] && ! listens <<< "$config" | wide > /dev/null && grep -qE '\blisten\b' <<< "$config"; then
    value=$(listens <<< "$config" | head -n 1)
    fail "On gull, other computers can connect to port 80 at the moment. But the files of nginx now contain $([[ -n $value ]] && echo "\`listen $value;\`" || echo "no line for port 80"), so this ends when nginx is restarted. Write \`listen 80;\` into the file of the site."
  fi

  stage "gull: the API only listens on 127.0.0.1"
  while read -r port value who pid; do
    [[ $port == 8080 ]] || continue
    [[ $who == station-api ]] || fail "On gull, \`$who\` listens on \`$value:8080\` and passes the requests on to the API. So every computer in the network can reach the API. End this program."
    fail "On gull, \`station-api\` listens on \`$value:8080\`, so other computers can reach it too. Set the address in \`/etc/station/station.conf\` back to 127.0.0.1, and restart \`station-api\`."
  done <<< "$open"
  while read -r port _ who pid; do
    [[ -n $port ]] && curl -s -m 2 "http://10.20.0.2:$port/latest" | grep -q '"wind' || continue
    fail "On gull, \`$who\` listens on port $port and passes the answers of the API to every computer in the network. End this program."
  done <<< "$others"
  grep -q '^8080 127\.0\.0\.1 ' <<< "$all" ||
    fail "On gull, no program is listening on 127.0.0.1:8080. \`station-api.service\` is \`$(systemctl is-active station-api)\`. Start it with \`sudo systemctl restart station-api\`."

  tell PAGE "$(sha /var/www/station/index.html)"
}

# on: desk
check_open() {
  local value code got
  stage "desk: the name \`gull\` leads to gull"
  value=$(as "$L" getent ahostsv4 gull | awk '$2 == "STREAM" { print $1; exit }')
  [[ -n $value ]] || fail "desk cannot find an address for the name \`gull\`. Look at \`/etc/resolv.conf\` and \`/etc/hosts\` on desk."
  [[ $value == 10.20.0.2 ]] || fail "On desk, the name \`gull\` leads to $value. But gull has the address 10.20.0.2. Look at \`/etc/hosts\` on desk."

  stage "desk: \`http://gull/\` opens the page of the station"
  got=$(mktemp)
  value=$(as "$L" curl -sSkL -m 8 http://gull/ 2>&1 > "$got")
  code=$?
  value=${value%%$'\n'*}
  if ((code == 28)); then
    fail "desk gets no answer from port 80 of gull. nginx is listening there, so a firewall is probably throwing the packets away. Look at the rules on gull with \`sudo nft list ruleset\`."
  elif ((code != 0)); then
    fail "On desk, the page does not open. \`curl\` says: \`$value\`"
  fi
  value=$(sha "$got")
  rm -f "$got"
  [[ $value == "$PAGE" ]] || fail "On desk, \`http://gull/\` opens a page, but it is not the page from \`/var/www/station\` on gull."

  stage "desk: other computers cannot reach the API"
  ! as "$L" curl -s -o /dev/null -m 3 http://gull:8080/latest || fail "desk gets an answer from the API at \`http://gull:8080/latest\`. The API should only be reachable for programs on gull."
}
