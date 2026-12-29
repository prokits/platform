# gull is looked at first: the listener, the file, the service, and whether the kernel has what the file says. Then the file's
# rules are tried in a small network of its own, beside gull's, where the check can knock from any address and over IPv6. Only
# if gull has these very rules already does nftables.service load them once more, so nobody is locked out who was not before.
# After that real packets come: four from the stranger, and desk's.

# The unit of the program at port 9100, with its ending and without. When it has been switched off, what it was called.
answer_forgotten() {
  local pid unit
  pid=$(ss -Htlnp 'sport = 9100' | grep -oE 'pid=[0-9]+' | head -n 1 | cut -d = -f 2)
  [[ -z $pid ]] || unit=$(ps -o unit= -p "$pid")
  unit=${unit:-metrics-test.service}
  echo "$unit"
  echo "${unit%.service}"
}

# The rules in the kernel, in nft's own words and without what they have counted. Two tables are not the learner's: the page
# uses one to follow a packet, and lesson 11.3 has another.
rules() { nft -s list ruleset | awk '/^table / { own = /^table inet (course_trace|try) / } !own'; }

# The first line that is in $1 and not in $2.
only() { grep -vxF -- "$2" <<< "$1" | grep -vE '^[[:space:]]*(\}|$)' | head -n 1 | sed 's/^[[:space:]]*//'; }

# "course-in" is gull with the rules of the file, and "course-out" everybody else.
inside() { ip netns exec course-in "$@"; }
outside() { ip netns exec course-out "$@"; }
away() {
  { ip netns pids course-in; ip netns pids course-out; } 2> /dev/null | xargs -r kill
  ip netns del course-in; ip netns del course-out; ip link del course0
} 2> /dev/null
build() {
  local address port
  ip netns add course-in && ip netns add course-out && ip link add course0 type veth peer name eth0 netns course-out || return 1
  ip link set course0 netns course-in name eth0
  ip -n course-in addr add 10.20.0.2/24 dev eth0
  ip -n course-in addr add fd00::2/64 dev eth0 nodad
  for address in 66 77; do ip -n course-out addr add 10.20.0.$address/24 dev eth0; done
  ip -n course-out addr add fd00::66/64 dev eth0 nodad
  ip -n course-in link set lo up
  ip -n course-in link set eth0 up
  ip -n course-out link set eth0 up
  for port in 22 9100 9200; do inside socat TCP6-LISTEN:$port,ipv6only=0,reuseaddr,fork /dev/null > /dev/null 2>&1 < /dev/null & done
}
# What a sender hears there: answered, refused or silent.
knock() {
  case $(outside nc -zv -w 1 "$@" 2>&1) in
    *succeeded*) echo answered ;;
    *refused* | *"No route"* | *unreachable*) echo refused ;;
    *) echo silent ;;
  esac
}

# Which of the addresses in these rules let 10.20.0.66 in: "10.20.0.0/24".
trusting() {
  local word net bits
  for word in $(grep -oE '([0-9]+\.){3}[0-9]+(/[0-9]+|-([0-9]+\.){3}[0-9]+)?' <<< "$1" | sort -u); do
    if [[ $word == *-* ]]; then
      net=${word%-*} bits=${word#*-}
      [[ ${net%.*} == 10.20.0 && ${bits%.*} == 10.20.0 ]] && ((${net##*.} <= 66 && ${bits##*.} >= 66)) && echo "$word"
    else
      bits=32 net=${word%/*}
      [[ $word != */* ]] || bits=${word#*/}
      local IFS=.
      local -a n=($net)
      IFS=$' \t\n'
      ((bits == 0 || ((n[0] << 24 | n[1] << 16 | n[2] << 8 | n[3]) >> (32 - bits)) == ((10 << 24 | 20 << 16 | 66) >> (32 - bits)))) && echo "$word"
    fi
  done
  true
}

check_firewall() {
  local file=/etc/nftables.conf value who state error wanted loaded once a b ssh door six from=''

  stage "gull: the service on port 9100 is switched off"
  value=$(ss -Htlnp 'sport = 9100' | awk '$4 !~ /^(127\.|\[::1\])/' | head -n 1)
  who=$(answer_forgotten | head -n 1)
  state=$(systemctl is-enabled "$who" 2> /dev/null)
  if [[ -n $value ]]; then
    [[ $state == enabled ]] || fail "The service \`$who\` does not start with gull any more, but it is still running now, and it listens on port 9100. Stop it with \`sudo systemctl stop $who\`."
    fail "A program still listens on port 9100. It belongs to the service \`$who\`, which nobody needs. Switch it off with \`sudo systemctl disable --now $who\`. (After a reload of the page, it is running again.)"
  fi
  [[ $state != enabled ]] || fail "The service \`$who\` is not running at the moment, but it is still enabled. So it starts again together with gull. Run \`sudo systemctl disable $who\`."

  stage "gull: \`$file\` contains your rules"
  [[ -e $file ]] || fail "The file \`$file\` does not exist.$([[ -L $file ]] && echo " It is a link to \`$(readlink "$file")\`, and there is no such file.") Copy your file with \`sudo cp firewall.nft $file\`."
  value=$(grep -nE '^[^#]*____' "$file" | head -n 1 | cut -d : -f 1)
  [[ -z $value ]] || fail "In \`$file\`, there is still a gap in line $value. Fill it in, and copy the file again."
  error=$(nft -c -f "$file" 2>&1 | head -n 1 | cut -c 1-160)
  [[ -z $error ]] || fail "There is a mistake in \`$file\`. \`nft\` says: \`$error\`"
  if ! grep -qE '^[^#]*\b(accept|drop|reject|jump|goto|include)\b' "$file"; then
    value="\`$file\` is still the original file from Debian, and it does not contain any rules. Copy your file with \`sudo cp firewall.nft $file\`."
    [[ -z $(rules | grep -E '\b(accept|drop|reject)\b' | grep -v 'policy accept') ]] || value+=" gull uses your rules at the moment, but without this file, they are gone after the next start."
    fail "$value"
  fi
  away
  trap away EXIT
  build || fail "The check could not create a small network to test the rules. Try again."
  # At the start of gull there is no network yet either, when the file is loaded.
  error=$(inside nft -f "$file" 2>&1 | head -n 1 | cut -c 1-160)
  [[ -z $error ]] || fail "You can load the file now, but gull cannot load it when it starts. At this moment, the network is not ready yet, so gull cannot look up any names. Use the address 10.20.0.3 instead of a name. \`nft\` says: \`$error\`"
  once=$(inside nft -s list ruleset)
  inside nft -f "$file"
  wanted=$(inside nft -s list ruleset)
  [[ $once == "$wanted" ]] ||
    fail "If you load the file a second time, all rules exist twice, because the old rules are not deleted first. Then a rule that you remove from the file still works until gull starts again. Add the line \`flush ruleset\` at the top of the file."

  stage "gull: \`nftables.service\` is enabled"
  value=$(systemctl is-enabled nftables 2> /dev/null)
  [[ $value == enabled ]] || fail "\`nftables.service\` is \`$value\`, so gull has no rules after the next start. Run \`sudo systemctl enable nftables\`."

  stage "gull: the kernel uses the rules from the file"
  loaded=$(rules)
  if [[ -z $loaded ]]; then
    # Has a timer of the learner's taken them back?
    value=$(journalctl _PID=1 -g 'Started .*nft flush ruleset' -n 1 -o short-unix --no-pager -q | cut -d . -f 1)
    [[ -z $value ]] || value=" A timer deleted all rules at $(date -d "@$value" +%T)."
    fail "Your file is correct, but the kernel does not use any rules at the moment, so every port is open.$value Load the file with \`sudo systemctl reload-or-restart nftables\`."
  fi
  if [[ $loaded != "$wanted" ]]; then
    a=$(only "$loaded" "$wanted") b=$(only "$wanted" "$loaded")
    [[ -n $a$b ]] || fail "The kernel has the same rules as \`$file\`, but some of them exist twice, or their order is different. Load the file again with \`sudo systemctl reload-or-restart nftables\`."
    fail "The kernel does not use the same rules as \`$file\`.${a:+ This line is only in the kernel: \`$a\`.}${b:+ This line is only in the file: \`$b\`.} After the next start, gull uses the file. Correct the file if necessary, and load it with \`sudo systemctl reload-or-restart nftables\`."
  fi
  # A timer that still waits to take them away.
  while read -r value; do
    [[ -n $value ]] && systemctl show -p ExecStart --value "${value%.timer}.service" | grep -qE '\bnft\b.*\bflush\b' || continue
    fail "The rules are correct, but the timer \`$value\` is still running, and it will delete them. Stop it with \`sudo systemctl stop $value\`."
  done < <(systemctl list-units --type=timer --state=active --plain --no-legend | cut -d ' ' -f 1)

  stage "gull: the service can load the file"
  { echo 'flush ruleset'; nft list ruleset; } > /run/check-rules
  systemctl reload-or-restart nftables 2> /dev/null
  state=$?
  loaded=$(rules)
  [[ $loaded == "$wanted" ]] || nft -f /run/check-rules
  rm -f /run/check-rules
  if ((state != 0)); then
    error=$(journalctl -u nftables -n 12 -o cat --no-pager -q | grep -i error | tail -n 1 | sed 's/^internal:[0-9:-]* //' | cut -c 1-160)
    value=$(readlink -f "$file")
    [[ $value != /home/* && $value != /root/* ]] || error+=" The file is a link to \`$value\`, but this service is not allowed to read home directories (\`ProtectHome=true\`). Copy the file instead."
    fail "\`nftables.service\` cannot load the file: \`${error/ The file is/\` The file is}$([[ $error == *'The file is'* ]] || echo '`')"
  fi
  [[ $loaded == "$wanted" ]] || fail "\`nftables.service\` does not load the rules from \`$file\`. Look at the service with \`systemctl cat nftables\`. The check has restored the rules that you had before."

  stage "gull: it receives answers, and its programs reach each other"
  if ! curl -q -s -m 4 -o /dev/null http://outside.test/; then
    [[ -n $(dig +time=2 +tries=1 +short outside.test 2> /dev/null | grep -v '^;') ]] ||
      fail "gull has asked the DNS server for the name \`outside.test\`, but the firewall has blocked the answer. Answers are incoming packets too. Rule 1 has to accept packets of existing connections, and it has to be above all rules that drop packets."
    fail "gull finds the address of \`outside.test\`, but it does not receive a page from there. The firewall accepts the answers of the DNS server, but not the other answers. Check rule 1."
  fi
  if [[ $(curl -q -s -m 3 http://127.0.0.1:8080/health) != ok* ]]; then
    value=$(systemctl is-active station-api)
    [[ $value == active ]] || fail "The service \`station-api\` is \`$value\`, so the page has no data. This is not a problem of the firewall. Start the service with \`sudo systemctl start station-api\`."
    fail "On gull, nginx cannot reach the API at \`http://127.0.0.1:8080/\`, because the firewall blocks these packets. They do not leave gull, but they pass the hook \`input\` too. Rule 2 has to accept packets on the interface \`lo\`."
  fi

  # Four questions at once, because silence takes a second each time.
  a=$(mktemp -d)
  knock -s 10.20.0.66 10.20.0.2 22 > "$a/ssh" &
  knock -s 10.20.0.66 10.20.0.2 9100 > "$a/old" &
  knock -s 10.20.0.77 10.20.0.2 9200 > "$a/door" &
  knock -s 10.20.0.77 10.20.0.2 22 > "$a/other" &
  knock fd00::2 22 > "$a/six" &
  sleep 0.1
  for value in {1..30}; do [[ -s $a/ssh && -s $a/old && -s $a/door && -s $a/other && -s $a/six ]] && break; sleep 0.1; done
  ssh=$(cat "$a/ssh") value=$(cat "$a/old") door=$(cat "$a/door") b=$(cat "$a/other") six=$(cat "$a/six")
  rm -rf "$a"

  stage "gull: all other ports are blocked"
  [[ $door != answered ]] ||
    fail "If somebody starts a program on port 9200 tomorrow, everybody can reach it. The check has tested this with a copy of your rules. A packet without a rule should be dropped, so the policy of the chain \`input\` has to be \`drop\`."
  [[ $b != answered || $ssh == answered ]] ||
    fail "Your rules block 10.20.0.66 on port 22, but not another computer with the address 10.20.0.77. The check has tested this with a copy of your rules. Do not forbid one address. Only accept SSH from the computers in the list \`trusted\`."

  stage "gull: the rules also work for IPv6"
  [[ $six != answered || $ssh == answered || -z $(ss -H6tln 'sport = 22') ]] ||
    fail "Your rules only work for IPv4. The SSH server also listens for IPv6 (\`[::]:22\`), and there is no rule for these packets. The check has tested this with a copy of your rules. Use \`table inet\` instead of \`table ip\`, because \`inet\` stands for both."

  # What the stranger is to hear: with \`reject\` in the rules it is a refusal, and otherwise nothing.
  stage "10.20.0.66: it can reach the page, but not SSH"
  [[ $ssh != answered ]] || ssh=silent
  [[ $value != answered ]] || value=silent
  if from=$(trusting "$wanted" | head -n 1) && [[ -n $from ]]; then
    from=" Your rules accept \`$from\`, and 10.20.0.66 is part of this range. The list should only contain 10.20.0.3."
  else
    from=" The rule for port 22 does not check the sender. It needs \`ip saddr @trusted\`."
  fi
  probe tcp 443 answered "gull did not answer a packet from 10.20.0.66 to port 443. But the page should be open for everybody. Check rule 6."
  probe tcp 80 answered "gull did not answer a packet from 10.20.0.66 to port 80. Visitors with an old link need this port, because nginx sends them to HTTPS from there. Check rule 6."
  probe tcp 22 "$ssh" "gull answered a packet from 10.20.0.66 to port 22, so the attacker can still guess passwords.$from"
  probe tcp 9100 "$value" "gull did not block a packet from 10.20.0.66 to port 9100."
  tell NAMED "$(grep -oE '\b10\.20\.0\.[0-9]+(/[0-9]+)?' <<< "$wanted" | sort -u | paste -sd ' ' | sed 's/ /`, `/g')"
}

# on: desk
check_firewall() {
  local value

  stage "desk: a new SSH connection works"
  # The first line that sshd sends. It takes no key and no password to read it.
  value=$(timeout 8 bash -c 'exec 3<> /dev/tcp/10.20.0.2/22 && head -c 4 <&3' 2> /dev/null)
  if [[ $value != SSH- ]]; then
    value=$(nc -zv -w 2 10.20.0.2 22 2>&1)
    [[ $value != *refused* ]] || fail "desk cannot connect to port 22 of gull, because the connection is refused. Is the SSH server running, and do your rules accept desk?"
    fail "desk cannot open a new SSH connection, because gull does not answer. An old connection may still work.${NAMED:+ Your rules contain the address \`$NAMED\`, but the address of desk is 10.20.0.3.}"
  fi

  stage "desk: ping works, and the page shows a reading"
  as "$L" ping -c 1 -W 3 10.20.0.2 > /dev/null || fail "desk does not get an answer to \`ping gull\`. Rule 3 has to accept \`icmp type echo-request\`."
  # Whether desk trusts the certificate is not the question here.
  value=$(as "$L" curl -q -sSk -m 8 https://gull.station.internal/api/latest 2>&1)
  [[ $value == *'"wind'* ]] || fail "On desk, \`https://gull.station.internal/api/latest\` does not return a reading. The answer is: \`$(head -n 1 <<< "$value" | cut -c 1-100)\`"
}
