# gull says what it sees, and all stages are on desk. The logins of this check go over connections of their own, so the
# learner's tunnel is used for one question and otherwise left alone.
check_tunnel() {
  local path

  # Who listens where on port 8080: "0.0.0.0 station-api". And the newest reading, to compare with what desk gets.
  tell API "$(ss -Htlnp 'sport = 8080' | sed -nE 's/^LISTEN +[0-9]+ +[0-9]+ +(.*):8080 .*\(\("([^"]*)".*/\1 \2/p')"
  tell NEWEST "$(curl -s -m 5 http://127.0.0.1:8080/latest)"
  tell STATE "$(systemctl is-active station-api)"
  tell PRIVATE "$(find "$HOME_L" -maxdepth 2 -type f -size -20k -exec grep -ls -e '-----BEGIN .*PRIVATE KEY-----' {} + | head -n 1)"
  tell ROUTES "$(cat /proc/sys/net/ipv4/ip_forward)"
}

# on: desk

# What ssh would do for a name: `setting mast hostname`.
setting() { as "$L" ssh -G "$1" 2> /dev/null | awk -v what="$2" '$1 == what { sub(/^[^ ]+ /, ""); print }'; }

# The names that have an entry in learner's config, without patterns.
entries() { awk 'tolower($1) == "host" { for (i = 2; i <= NF; i++) if ($i !~ /[*?!]/) print $i }' "$HOME_L/.ssh/config" 2> /dev/null; }

# Does a name lead to gull?
is_gull() { [[ $(as "$L" getent ahostsv4 "$(setting "$1" hostname)" | awk 'NR == 1 { print $1 }') == 10.20.0.2 ]]; }

check_tunnel() {
  local config=$HOME_L/.ssh/config value name who pid open wide found='' other=''

  stage "desk: \`~/.ssh/config\` knows a way to mast"
  [[ -s $config ]] || fail "learner on desk has no \`~/.ssh/config\`."
  value=$(as "$L" ssh -T -G gull 2>&1 > /dev/null | head -n 1)
  [[ -z $value ]] || fail "\`ssh\` on desk refuses its settings: \`$value\`."
  # The only computer with a way to mast is gull, and it does not pass packets on.
  value=$(ip -4 route get 10.30.0.2 2> /dev/null | sed -nE 's/.* via ([0-9.]+) .*/\1/p')
  [[ $value == 10.20.0.1 ]] ||
    fail "desk has a route of its own to 10.30.0.2 now, by way of ${value:-its network card}$([[ $ROUTES == 1 ]] && echo ", and gull passes packets on. So everybody on the network can get to mast"). The way there is to be a login on gull."
  value=$(as "$L" ssh -G no-such-name 2> /dev/null | sed 's/no-such-name/mast/g')
  if [[ $(as "$L" ssh -G mast 2> /dev/null) == "$value" ]]; then
    fail "\`~/.ssh/config\` says nothing about \`mast\`. It has entries for \`$(entries | xargs)\`."
  fi
  if [[ $(setting mast proxyjump) == '' && $(setting mast proxycommand) == '' && $(setting mast hostname) != 127.* && $(setting mast hostname) != localhost ]]; then
    fail "The entry for \`mast\` does not say that the way leads through gull. desk itself has no way there."
  fi

  stage "desk: \`ssh mast\` logs in on mast"
  key_opens || fail "Your key has a passphrase, and no agent of yours holds it. So \`ssh mast\` asks for it, and nobody can answer in this check."
  value=$(log_in mast hostname 2>&1)
  case $(tail -n 1 <<< "$value" | tr -d '\r') in
    mast) ;;
    gull | desk) fail "\`ssh mast\` logs in on \`$(tail -n 1 <<< "$value")\`, and not on mast." ;;
    *)
      case $value in
        *"Host key verification failed"*) fail "desk does not know mast's host key under the name \`$(setting mast hostname)\` yet. \`ssh\` wants to ask about it, and in this check nobody answers." ;;
        *"mast: Permission denied"* | *"10.30.0.2: Permission denied"*) fail "The way through gull is right, but mast does not let you in as \`$(setting mast user)\` with this key. It takes the keys that gull takes." ;;
        *"open failed"* | *"forwarding request failed"*) fail "You get as far as gull, and gull finds nobody at \`$(setting mast hostname)\`, port $(setting mast port)." ;;
        *) fail "\`ssh mast\` does not get there. It says: \`$(grep -v '^Connection closed by UNKNOWN' <<< "$value" | tail -n 1)\`" ;;
      esac ;;
  esac

  stage "desk: 127.0.0.1:8080 leads to gull's API"
  # The entry with this tunnel, or another one that opens a port: "gull-api 8080 [desk]:8080".
  while read -r name; do
    value=$(setting "$name" localforward | grep -E '^(\[?(127\.0\.0\.1|localhost|::1)\]?:)?8080 ' | head -n 1)
    if [[ $value =~ \ \[?(127\.0\.0\.1|localhost)\]?:8080$ ]] && is_gull "$name"; then found=$name; break; fi
    [[ -n $other ]] || other=$(setting "$name" localforward | head -n 1 | tr -d '[]' | sed "s/^/$name /")
  done < <(entries)
  open=$(ss -Htlnp 'sport = 8080' | sed -nE 's/^LISTEN +[0-9]+ +[0-9]+ +(.*):8080 .*\(\("([^"]*)",pid=([0-9]+).*/\1 \2 \3/p')
  wide=$(awk '$1 !~ /^127\.|^\[::1\]/ { print $1 ":8080"; exit }' <<< "$API")
  if [[ -z $open ]]; then
    [[ -z $wide ]] || fail "On desk nobody listens on port 8080. In place of a tunnel, port 8080 on gull is open to the whole network, at \`$wide\`."
    fail "On desk nobody listens on port 8080. No tunnel is open there. A shared connection closes ten minutes after its last use, and takes its tunnels with it."
  fi
  read -r value who pid <<< "$(sort <<< "$open" | head -n 1)"
  [[ $who == ssh ]] ||
    fail "On desk \`$who\` listens on port 8080, and not \`ssh\`. \`$(tr '\0' ' ' < "/proc/$pid/cmdline" | cut -c 1-80 | sed 's/ $//')\` is no tunnel: what it passes on crosses the network in clear text."
  value=$(as "$L" curl -sS -m 8 http://127.0.0.1:8080/latest 2>&1)
  if [[ $value == curl:* ]]; then
    [[ $STATE == active ]] || fail "The tunnel is open, but on gull \`station-api.service\` is \`$STATE\`. Nobody can answer there."
    fail "On desk \`ssh\` has opened port 8080, but at the other end of the tunnel nobody answers.${other:+ In the entry \`${other%% *}\` it goes on to \`${other##* }\`, as seen from the computer at that end.} curl says: \`$value\`"
  fi
  if [[ $value != *'"wind_'* || $(jq -r .time <<< "$value" 2> /dev/null) < $(jq -r .time <<< "$NEWEST" 2> /dev/null) ]]; then
    fail "desk gets an answer from port 8080, but it is not gull's newest reading: \`$(head -n 1 <<< "$value" | cut -c 1-80)\`"
  fi

  stage "desk: \`~/.ssh/config\` describes this tunnel"
  if [[ -z $found ]]; then
    [[ -z $other ]] || fail "\`~/.ssh/config\` has a \`LocalForward\`, but it does not lead to gull's API. In the entry \`${other%% *}\` it says \`${other#* }\`."
    fail "The tunnel is open, but no entry in \`~/.ssh/config\` has a \`LocalForward\`. Tomorrow you would have to remember the numbers."
  fi

  stage "gull: the API is still closed to the network"
  [[ -z $wide ]] || fail "On gull port 8080 is open to the whole network, at \`$wide\`. The tunnel does not need that: gull connects to 127.0.0.1 itself."
  ! as "$L" curl -s -o /dev/null -m 3 http://gull:8080/latest || fail "desk gets an answer from \`http://gull:8080/latest\`, without a tunnel."

  stage "gull: your private key is not there"
  [[ -z $PRIVATE ]] || fail "On gull there is a private key in \`$PRIVATE\`. root on gull can copy it, and get to mast with it. The way through gull needs no key there."
}
