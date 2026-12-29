# gull only tells what it sees, and all stages are on desk. The logins of this check use connections of their own, so the
# learner's tunnel is only used for one question and is not changed.
check_tunnel() {
  local path

  # Which program listens on port 8080, and on which address: "0.0.0.0 station-api". And the newest reading, to compare it
  # with the answer that desk gets.
  tell API "$(ss -Htlnp 'sport = 8080' | sed -nE 's/^LISTEN +[0-9]+ +[0-9]+ +(.*):8080 .*\(\("([^"]*)".*/\1 \2/p')"
  tell NEWEST "$(curl -s -m 5 http://127.0.0.1:8080/latest)"
  tell STATE "$(systemctl is-active station-api)"
  tell PRIVATE "$(find "$HOME_L" -maxdepth 2 -type f -size -20k -exec grep -ls -e '-----BEGIN .*PRIVATE KEY-----' {} + | head -n 1)"
  tell ROUTES "$(cat /proc/sys/net/ipv4/ip_forward)"
}

# on: desk

# The value that ssh uses for a name: `setting mast hostname`.
setting() { as "$L" ssh -G "$1" 2> /dev/null | awk -v what="$2" '$1 == what { sub(/^[^ ]+ /, ""); print }'; }

# The names that have an entry in learner's config, without patterns.
entries() { awk 'tolower($1) == "host" { for (i = 2; i <= NF; i++) if ($i !~ /[*?!]/) print $i }' "$HOME_L/.ssh/config" 2> /dev/null; }

# Does a name lead to gull?
is_gull() { [[ $(as "$L" getent ahostsv4 "$(setting "$1" hostname)" | awk 'NR == 1 { print $1 }') == 10.20.0.2 ]]; }

check_tunnel() {
  local config=$HOME_L/.ssh/config value name who pid open wide found='' other=''

  stage "desk: \`~/.ssh/config\` contains an entry for mast"
  [[ -s $config ]] || fail "On desk, the file \`~/.ssh/config\` does not exist, or it is empty. Write the two entries into it."
  value=$(as "$L" ssh -T -G gull 2>&1 > /dev/null | head -n 1)
  [[ -z $value ]] || fail "\`ssh\` on desk cannot read its settings. It says: \`$value\`. Correct this line in \`~/.ssh/config\`."
  # The only computer with a way to mast is gull, and it does not pass packets on.
  value=$(ip -4 route get 10.30.0.2 2> /dev/null | sed -nE 's/.* via ([0-9.]+) .*/\1/p')
  [[ $value == 10.20.0.1 ]] ||
    fail "desk now has its own route to 10.30.0.2, through ${value:-its network card}.$([[ $ROUTES == 1 ]] && echo " gull works as a router, so every computer in the network can reach mast.") This is not necessary. Remove the route, and use gull as a jump host with \`ProxyJump\`."
  value=$(as "$L" ssh -G no-such-name 2> /dev/null | sed 's/no-such-name/mast/g')
  if [[ $(as "$L" ssh -G mast 2> /dev/null) == "$value" ]]; then
    fail "On desk, \`~/.ssh/config\` does not contain an entry for \`mast\` yet. It has entries for these names: \`$(entries | xargs)\`. Write an entry that begins with \`Host mast\`."
  fi
  if [[ $(setting mast proxyjump) == '' && $(setting mast proxycommand) == '' && $(setting mast hostname) != 127.* && $(setting mast hostname) != localhost ]]; then
    fail "The entry for \`mast\` does not say that \`ssh\` should go through gull. desk cannot reach mast directly. Add a line that begins with \`ProxyJump\`."
  fi

  stage "desk: \`ssh mast\` logs in to mast"
  key_opens || fail "Your key has a passphrase, and there is no agent that has this key. So \`ssh mast\` asks for the passphrase, and this check cannot type it. Start an agent on desk with \`eval \$(ssh-agent)\`, and add your key with \`ssh-add\`."
  value=$(log_in mast hostname 2>&1)
  case $(tail -n 1 <<< "$value" | tr -d '\r') in
    mast) ;;
    gull | desk) fail "\`ssh mast\` logs in to \`$(tail -n 1 <<< "$value")\`, and not to mast. Check the entry for \`mast\` in \`~/.ssh/config\`. It only needs the line with \`ProxyJump\`." ;;
    *)
      case $value in
        *"Host key verification failed"*) fail "desk does not have a host key for the name \`$(setting mast hostname)\` yet, so \`ssh\` still asks about it. Run \`ssh mast\` once on desk, and answer the question with the fingerprint of mast." ;;
        *"mast: Permission denied"* | *"10.30.0.2: Permission denied"*) fail "\`ssh\` gets through gull to mast, but mast does not accept your key for the user \`$(setting mast user)\`. mast accepts the same keys as gull, and only for the user \`learner\`. Check \`User\` and \`IdentityFile\` in \`~/.ssh/config\`." ;;
        *"open failed"* | *"forwarding request failed"*) fail "The login to gull works, but gull cannot connect to \`$(setting mast hostname)\`, port $(setting mast port). Check the entry for \`mast\`: gull knows this computer under the name \`mast\`, and its SSH server uses port 22." ;;
        *) fail "\`ssh mast\` does not work. It says: \`$(grep -v '^Connection closed by UNKNOWN' <<< "$value" | tail -n 1)\`" ;;
      esac ;;
  esac

  stage "desk: the tunnel to the API of gull is open"
  # The entry with this tunnel, or another one that opens a port: "gull-api 8080 [desk]:8080".
  while read -r name; do
    value=$(setting "$name" localforward | grep -E '^(\[?(127\.0\.0\.1|localhost|::1)\]?:)?8080 ' | head -n 1)
    if [[ $value =~ \ \[?(127\.0\.0\.1|localhost)\]?:8080$ ]] && is_gull "$name"; then found=$name; break; fi
    [[ -n $other ]] || other=$(setting "$name" localforward | head -n 1 | tr -d '[]' | sed "s/^/$name /")
  done < <(entries)
  open=$(ss -Htlnp 'sport = 8080' | sed -nE 's/^LISTEN +[0-9]+ +[0-9]+ +(.*):8080 .*\(\("([^"]*)",pid=([0-9]+).*/\1 \2 \3/p')
  wide=$(awk '$1 !~ /^127\.|^\[::1\]/ { print $1 ":8080"; exit }' <<< "$API")
  if [[ -z $open ]]; then
    [[ -z $wide ]] || fail "On desk, no program listens on port 8080. Instead of opening a tunnel, you have opened the API on gull to the whole network, on \`$wide\`. Change the API back to 127.0.0.1, and open a tunnel with \`ssh\` on desk."
    fail "On desk, no program listens on port 8080, so the tunnel is not open. An entry in \`~/.ssh/config\` does not open it by itself. Run \`ssh -fN\` with the name of your entry. (If the tunnel was open before, its connection may have ended after ten minutes without use.)"
  fi
  read -r value who pid <<< "$(sort <<< "$open" | head -n 1)"
  [[ $who == ssh ]] ||
    fail "On desk, the program \`$who\` listens on port 8080, and not \`ssh\`. The command \`$(tr '\0' ' ' < "/proc/$pid/cmdline" | cut -c 1-80 | sed 's/ $//')\` sends the data through the network without encryption. End this program, and open a tunnel with \`ssh\`."
  value=$(as "$L" curl -sS -m 8 http://127.0.0.1:8080/latest 2>&1)
  if [[ $value == curl:* ]]; then
    [[ $STATE == active ]] || fail "The tunnel is open, but the API on gull is not running: \`station-api.service\` is \`$STATE\`. Start it on gull with \`sudo systemctl start station-api\`."
    fail "On desk, \`ssh\` has opened port 8080, but nobody answers at the destination of the tunnel.${other:+ In the entry \`${other%% *}\`, the destination is \`${other##* }\`. gull connects to this address, so it has to be right on gull: the API only listens on 127.0.0.1.} \`curl\` says: \`$value\`"
  fi
  if [[ $value != *'"wind_'* || $(jq -r .time <<< "$value" 2> /dev/null) < $(jq -r .time <<< "$NEWEST" 2> /dev/null) ]]; then
    fail "Port 8080 on desk answers, but the answer is not the newest reading of gull. The tunnel probably leads to another service. The answer begins with: \`$(head -n 1 <<< "$value" | cut -c 1-80)\`"
  fi

  stage "desk: \`~/.ssh/config\` describes this tunnel"
  if [[ -z $found ]]; then
    [[ -z $other ]] || fail "The tunnel is open, but the line \`LocalForward\` in \`~/.ssh/config\` describes another one. In the entry \`${other%% *}\`, it says \`${other#* }\`. For the API, it should say \`8080 127.0.0.1:8080\`."
    fail "The tunnel is open, but it is not saved in \`~/.ssh/config\` yet. Write an entry with a line that begins with \`LocalForward\`, so that you do not have to remember the command."
  fi

  stage "gull: the network cannot reach the API"
  [[ -z $wide ]] || fail "On gull, the API is open to the whole network, on \`$wide\`. The tunnel does not need this, because gull itself connects to 127.0.0.1. Change \`api_listen\` in \`/etc/station/station.conf\` back to \`127.0.0.1:8080\`, and restart \`station-api\`."
  ! as "$L" curl -s -o /dev/null -m 3 http://gull:8080/latest || fail "desk can open \`http://gull:8080/latest\` without a tunnel. So another program on gull passes these requests on to the API. Find it on gull with \`sudo ss -tlnp\`, and end it."

  stage "gull: there is no private key"
  [[ -z $PRIVATE ]] || fail "There is a private key on gull, in \`$PRIVATE\`. root on gull can copy it and log in to mast with it. Delete this file. \`ssh -J\` and \`ProxyJump\` do not need a key on gull."
}
