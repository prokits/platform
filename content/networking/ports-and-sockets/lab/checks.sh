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
      fail "On gull, \`nginx.service\` is \`$state\`, and nobody else listens on port 80 at 10.20.0.2.${fault:+ \`nginx -t\` finds: \`$fault\`}"
    # Is the page on offer at another port?
    while read -r port _ who pid; do
      [[ -n $port ]] && page "$port" | cmp -s - /var/www/station/index.html || continue
      fail "On gull, \`$who\` gives out the page at port $port. \`http://gull/\` means port 80, and there gull still refuses every other computer.$([[ $who == nginx || -n $(unit_of "$pid") ]] || echo " And \`$who\` was started in a terminal: it ends with it.")"
    done <<< "$others"
    value=$(awk '{ print $2 ":80" }' <<< "$here" | sort -u | paste -sd ' ' | sed 's/ /` and `/g')
    if listens <<< "$config" | wide > /dev/null; then
      if (($(refused) >= $(changed))); then
        fail "On gull, the site file says \`listen $(listens <<< "$config" | wide | head -n 1);\`, and nginx still listens on \`$value\` only. It has tried to take over the file, and has gone on with its old settings. It says why in \`/var/log/nginx/error.log\`."
      fi
      fail "On gull, the site file says \`listen $(listens <<< "$config" | wide | head -n 1);\`, and nginx still listens on \`$value\` only. It has not read the file since you changed it."
    fi
    [[ -z $fault ]] || fail "On gull, nginx still listens on \`$value\` only. It cannot use its files as they are: \`$fault\`"
    [[ $here != *'[::]'* ]] ||
      fail "On gull, nginx listens on \`$value\`. \`[::]\` stands for the addresses of IPv6, and desk comes with IPv4, to 10.20.0.2."
    [[ -n $here ]] || fail "On gull, nobody listens on port 80, at any address."
    fail "On gull, port 80 is open at \`$value\` and nowhere else. A packet from desk is addressed to 10.20.0.2."
  fi

  stage "gull: nginx gives out the station's page there"
  read -r _ value who pid <<< "$(grep -m 1 '^80 ' <<< "$open")"
  if [[ $who != nginx ]]; then
    state=$(unit_of "$pid")
    [[ -n $state ]] ||
      fail "On gull, \`$who\` listens on \`$value:80\`, and not nginx. It is process $pid, no service has started it, and when it ends the page is gone."
    note "On \`$value:80\` it is \`$who\` that listens, from the service \`$state\`, and passes on what comes. nginx could do this itself."
  fi
  if ! page 80 | cmp -s - /var/www/station/index.html; then
    title=$(page 80 | sed -n 's|.*<title>\(.*\)</title>.*|\1|p' | head -n 1)
    [[ ! -e /etc/nginx/sites-enabled/default || $title != *nginx* ]] ||
      fail "On gull, whoever comes to 10.20.0.2 gets another page: “$title”. It belongs to the site \`default\`, which is enabled again."
    fail "On gull, whoever comes to 10.20.0.2 does not get the station's page, but $([[ -n $title ]] && echo "“$title”" || echo "an answer without a title")."
  fi

  stage "gull: it stays so when nginx starts again"
  [[ -z $fault ]] || fail "On gull, nginx runs with settings that it read earlier. It could not start with its files as they are now: \`$fault\`"
  value=$(systemctl is-enabled nginx 2> /dev/null)
  [[ $value == enabled ]] || fail "On gull, \`nginx.service\` is \`$value\`. After the next start of gull there is no page."
  if [[ $who == nginx ]] && ! listens <<< "$config" | wide > /dev/null && grep -qE '\blisten\b' <<< "$config"; then
    value=$(listens <<< "$config" | head -n 1)
    fail "On gull, port 80 is open to other computers now, but nginx's files no longer say so. They have $([[ -n $value ]] && echo "\`listen $value;\`" || echo "no line for port 80")."
  fi

  stage "gull: the API listens on 127.0.0.1 alone"
  while read -r port value who pid; do
    [[ $port == 8080 ]] || continue
    [[ $who == station-api ]] || fail "On gull, \`$who\` listens on \`$value:8080\` and passes what comes on to the API. So the API is open to every computer that gets to gull."
    fail "On gull, \`station-api\` listens on \`$value:8080\`, and not on 127.0.0.1 alone."
  done <<< "$open"
  while read -r port _ who pid; do
    [[ -n $port ]] && curl -s -m 2 "http://10.20.0.2:$port/latest" | grep -q '"wind' || continue
    fail "On gull, \`$who\` listens on port $port and gives out the API's answers, to every computer that gets to gull."
  done <<< "$others"
  grep -q '^8080 127\.0\.0\.1 ' <<< "$all" ||
    fail "On gull, nobody listens on 127.0.0.1:8080. \`station-api.service\` is \`$(systemctl is-active station-api)\`."

  tell PAGE "$(sha /var/www/station/index.html)"
}

# on: desk
check_open() {
  local value code got
  stage "desk: the name \`gull\` leads to gull"
  value=$(as "$L" getent ahostsv4 gull | awk '$2 == "STREAM" { print $1; exit }')
  [[ -n $value ]] || fail "desk finds no address for \`gull\`."
  [[ $value == 10.20.0.2 ]] || fail "On desk, \`gull\` leads to $value. gull has 10.20.0.2, and the page is open there."

  stage "desk: \`http://gull/\` opens the station's page"
  got=$(mktemp)
  value=$(as "$L" curl -sSkL -m 8 http://gull/ 2>&1 > "$got")
  code=$?
  value=${value%%$'\n'*}
  if ((code == 28)); then
    fail "desk gets no answer from 10.20.0.2, port 80, and no refusal either. nginx listens there, so something on the way throws the packets away."
  elif ((code != 0)); then
    fail "On desk the page does not open: \`$value\`"
  fi
  value=$(sha "$got")
  rm -f "$got"
  [[ $value == "$PAGE" ]] || fail "On desk, \`http://gull/\` opens, but it is not the page that lies in \`/var/www/station\` on gull."

  stage "desk: the API cannot be reached from here"
  ! as "$L" curl -s -o /dev/null -m 3 http://gull:8080/latest || fail "desk gets an answer from the API at \`http://gull:8080/latest\`."
}
