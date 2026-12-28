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

# The ports from which the last packets came that gull has dropped, the newest first.
answer_knocked() {
  journalctl -k -g 'SRC=10\.20\.0\.66 ' -n 6 -r -o cat --no-pager -q | grep -oE 'SPT=[0-9]+' | cut -d = -f 2 | grep . ||
    echo "No packet from 10.20.0.66 has been dropped yet"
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

  stage "gull: nobody listens on port 9100 any more"
  value=$(ss -Htlnp 'sport = 9100' | awk '$4 !~ /^(127\.|\[::1\])/' | head -n 1)
  who=$(answer_forgotten | head -n 1)
  state=$(systemctl is-enabled "$who" 2> /dev/null)
  if [[ -n $value ]]; then
    [[ $state == enabled ]] || fail "\`$(sed -nE 's/.*\(\("([^"]*)".*/\1/p' <<< "$value")\` still listens on port 9100. \`$who\` no longer starts with gull, but it is running now."
    fail "\`$(sed -nE 's/.*\(\("([^"]*)".*/\1/p' <<< "$value")\` still listens on port 9100. Nobody needs it, and \`$who\` starts it together with gull."
  fi
  [[ $state != enabled ]] || fail "Port 9100 is closed for now. But \`$who\` is still \`enabled\`: at the next start of gull it listens again."

  stage "gull: \`$file\` has your rules, and can be loaded again and again"
  [[ -e $file ]] || fail "There is no \`$file\`$([[ -L $file ]] && echo ": the link leads to \`$(readlink "$file")\`, and that is missing")."
  value=$(grep -nE '^[^#]*____' "$file" | head -n 1 | cut -d : -f 1)
  [[ -z $value ]] || fail "\`$file\` still has a gap, in line $value."
  error=$(nft -c -f "$file" 2>&1 | head -n 1 | cut -c 1-160)
  [[ -z $error ]] || fail "\`nft\` does not take the file: \`$error\`"
  if ! grep -qE '^[^#]*\b(accept|drop|reject|jump|goto|include)\b' "$file"; then
    value="\`$file\` is still the one that Debian brings: it has chains, and not one rule in them."
    [[ -z $(rules | grep -E '\b(accept|drop|reject)\b' | grep -v 'policy accept') ]] || value+=" The rules that gull has at the moment were loaded from elsewhere, and are gone at the next start."
    fail "$value"
  fi
  away
  trap away EXIT
  build || fail "gull could not set up a network to try the rules in. Try again."
  # At the start of gull there is no network yet either, when the file is loaded.
  error=$(inside nft -f "$file" 2>&1 | head -n 1 | cut -c 1-160)
  [[ -z $error ]] || fail "The file can be loaded now, but not when gull starts: there is no network yet at that moment, and so no name server. \`$error\`"
  once=$(inside nft -s list ruleset)
  inside nft -f "$file"
  wanted=$(inside nft -s list ruleset)
  [[ $once == "$wanted" ]] ||
    fail "If the file is loaded a second time, everything is there twice: nothing in it removes what was loaded before. So a rule that you take out of the file stays in force until gull starts again."

  stage "gull: \`nftables.service\` loads the file whenever gull starts"
  value=$(systemctl is-enabled nftables 2> /dev/null)
  [[ $value == enabled ]] || fail "\`nftables.service\` is \`$value\`. After the next start gull has no rules, and everything is open."

  stage "gull: the kernel has what the file says"
  loaded=$(rules)
  if [[ -z $loaded ]]; then
    # Has a timer of the learner's taken them back?
    value=$(journalctl _PID=1 -g 'Started .*nft flush ruleset' -n 1 -o short-unix --no-pager -q | cut -d . -f 1)
    [[ -z $value ]] || value=" The last timer that took all rules away did so at $(date -d "@$value" +%T)."
    fail "The file is good, but the kernel has no rules at all: gull is open.$value"
  fi
  if [[ $loaded != "$wanted" ]]; then
    a=$(only "$loaded" "$wanted") b=$(only "$wanted" "$loaded")
    [[ -n $a$b ]] || fail "The kernel has the same rules as \`$file\`, but not each of them once, or in another order. They were loaded in another way."
    fail "The kernel and \`$file\` do not agree.${a:+ Only the kernel has \`$a\`.}${b:+ Only the file has \`$b\`.} At the next start the file counts."
  fi
  # A timer that still waits to take them away.
  while read -r value; do
    [[ -n $value ]] && systemctl show -p ExecStart --value "${value%.timer}.service" | grep -qE '\bnft\b.*\bflush\b' || continue
    fail "The rules are right, but not for long: \`$value\` is still running, and will take them all away."
  done < <(systemctl list-units --type=timer --state=active --plain --no-legend | cut -d ' ' -f 1)

  stage "gull: when the service loads the file anew, nothing changes"
  { echo 'flush ruleset'; nft list ruleset; } > /run/check-rules
  systemctl reload-or-restart nftables 2> /dev/null
  state=$?
  loaded=$(rules)
  [[ $loaded == "$wanted" ]] || nft -f /run/check-rules
  rm -f /run/check-rules
  if ((state != 0)); then
    error=$(journalctl -u nftables -n 12 -o cat --no-pager -q | grep -i error | tail -n 1 | sed 's/^internal:[0-9:-]* //' | cut -c 1-160)
    value=$(readlink -f "$file")
    [[ $value != /home/* && $value != /root/* ]] || error+=" The file is a link to \`$value\`, and Debian does not let this service look into home directories (\`ProtectHome=true\`)."
    fail "\`nftables.service\` cannot load the file: \`${error/ The file is/\` The file is}$([[ $error == *'The file is'* ]] || echo '`')"
  fi
  [[ $loaded == "$wanted" ]] || fail "\`nftables.service\` has loaded something else than \`$file\`. Your rules from before are back in place."

  stage "gull: it gets answers to what it asks, and its programs reach each other"
  if ! curl -q -s -m 4 -o /dev/null http://outside.test/; then
    [[ -n $(dig +time=2 +tries=1 +short outside.test 2> /dev/null | grep -v '^;') ]] ||
      fail "gull asks the name server for \`outside.test\`, and does not get to hear the answer. It is not only names: whatever answers gull is a packet that comes in."
    fail "gull finds the address of \`outside.test\`, but gets no page from there. The name server's answers come in, and other answers do not."
  fi
  if [[ $(curl -q -s -m 3 http://127.0.0.1:8080/health) != ok* ]]; then
    value=$(systemctl is-active station-api)
    [[ $value == active ]] || fail "\`station-api.service\` is \`$value\`, so the page has no data. That is not the firewall."
    fail "On gull itself \`http://127.0.0.1:8080/\` does not answer. nginx asks the API there, for every reading on the page. These packets never leave gull, but they pass \`input\` too."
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

  stage "gull: a port that no rule mentions is closed"
  [[ $door != answered ]] ||
    fail "Suppose somebody starts a program on port 9200 tomorrow. With these rules everybody can reach it: tried with a copy of them, from 10.20.0.77. Whatever no rule mentions gets in."
  [[ $b != answered || $ssh == answered ]] ||
    fail "10.20.0.66 does not get to port 22, but its neighbour 10.20.0.77 does: tried with a copy of these rules. They name the one who may not, and everybody else may."

  stage "gull: the rules hold for IPv6 too"
  [[ $six != answered || $ssh == answered || -z $(ss -H6tln 'sport = 22') ]] ||
    fail "These rules are for IPv4 only. \`sshd\` listens at \`[::]:22\` as well, and gull has an address of IPv6. Whoever comes that way meets no rule: tried with a copy of them. The network here carries no IPv6, but the next one may."

  # What the stranger is to hear: with \`reject\` in the rules it is a refusal, and otherwise nothing.
  stage "10.20.0.66: the page answers, SSH and port 9100 do not"
  [[ $ssh != answered ]] || ssh=silent
  [[ $value != answered ]] || value=silent
  if from=$(trusting "$wanted" | head -n 1) && [[ -n $from ]]; then
    from=" Your rules let \`$from\` in, and 10.20.0.66 is one of those."
  else
    from=" No rule asks who the sender is."
  fi
  probe tcp 443 answered "A packet from 10.20.0.66 to port 443 of gull got no answer. The page is for everybody."
  probe tcp 80 answered "A packet from 10.20.0.66 to port 80 of gull got no answer. Whoever has the old address is sent on to HTTPS from there."
  probe tcp 22 "$ssh" "A packet from 10.20.0.66 to port 22 of gull was answered. The stranger can go on guessing passwords.$from"
  probe tcp 9100 "$value" "A packet from 10.20.0.66 to port 9100 of gull was not turned away."
  tell NAMED "$(grep -oE '\b10\.20\.0\.[0-9]+(/[0-9]+)?' <<< "$wanted" | sort -u | paste -sd ' ' | sed 's/ /`, `/g')"
}

# on: desk
check_firewall() {
  local value

  stage "desk: SSH lets a new connection in"
  # The first line that sshd sends. It takes no key and no password to read it.
  value=$(timeout 8 bash -c 'exec 3<> /dev/tcp/10.20.0.2/22 && head -c 4 <&3' 2> /dev/null)
  if [[ $value != SSH- ]]; then
    value=$(nc -zv -w 2 10.20.0.2 22 2>&1)
    [[ $value != *refused* ]] || fail "desk is refused at port 22 of gull."
    fail "desk knocks at port 22 of gull and hears nothing. A connection that was open before may go on, but no new one comes about.${NAMED:+ Your rules name \`$NAMED\`. desk has 10.20.0.3.}"
  fi

  stage "desk: ping works, and the page has its reading"
  as "$L" ping -c 1 -W 3 10.20.0.2 > /dev/null || fail "desk pings gull and gets no answer."
  # Whether desk trusts the certificate is not the question here.
  value=$(as "$L" curl -q -sSk -m 8 https://gull.station.internal/api/latest 2>&1)
  [[ $value == *'"wind'* ]] || fail "On desk, \`https://gull.station.internal/api/latest\` gives no reading: \`$(head -n 1 <<< "$value" | cut -c 1-100)\`"
}
