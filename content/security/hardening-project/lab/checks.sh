# The auditor. It consists of five checks that can be called separately: the people and programs that need gull (station), the
# network, the logins, the rights, and the evidence. The checks accept every correct solution that the four lessons before
# this project accept, and many of their questions are taken from those lessons.
#
# A check should report everything that is open, and not only the first problem. So each question runs in a subshell (`look`),
# and `fail` ends only this subshell. Problems that follow from another problem are not reported again.
#
# The checks really do four things on the machines: they restart the collector once as amara, they reload the firewall once if
# the kernel already has the rules of the file, they try to log in from desk once with the password that was guessed on
# 3 January, and they send packets from 10.20.0.66. Everything else is tested in copies.

# on: desk
look() { ( fail() { printf '\001F%s\n' "$*"; exit 1; }; "$@" ) }

station_ping() {
  stage "From desk, gull answers a ping"
  as "$L" ping -c 2 -i 0.3 -W 3 10.20.0.2 > /dev/null || fail "desk sent a ping to gull and got no answer. People use \`ping\` to find out whether the server is running, so gull should answer it."
}

station_page() {
  local value at
  stage "From desk, the weather page shows new readings over HTTPS"
  # Whether desk trusts the certificate is another question.
  value=$(as "$L" curl -q -sSk -m 8 https://gull.station.internal/ 2>&1)
  [[ $value == *'Weather station'* ]] || fail "desk asked for the page \`https://gull.station.internal/\` and did not get the weather page. The answer was: \`$(head -n 1 <<< "$value" | cut -c 1-100)\`"
  value=$(as "$L" curl -q -sSk -m 8 https://gull.station.internal/api/latest 2>&1)
  [[ $value == *'"wind'* ]] || fail "The page itself loads, but it has no readings to show. The address \`https://gull.station.internal/api/latest\` should return the newest reading, and it returned: \`$(head -n 1 <<< "$value" | cut -c 1-100)\`"
  at=$(grep -oE '20[0-9]{2}-[0-9-]+T[0-9:]+Z' <<< "$value" | head -n 1)
  (($(date +%s) - $(date -d "${at:-1970-01-01}" +%s) < 120)) || fail "The page shows an old reading. The newest one is from ${at:-long ago}, but the collector should store a new reading every ten seconds."
}

station_login() {
  local out said
  stage "From desk, you can log in to gull with your key"
  key_opens || fail "Your key is protected by a passphrase, and the auditor cannot type a passphrase. Load the key into your SSH agent on desk, and then start the audit again. The agent forgets the key when you reload the page."
  out=$(log_in gull 'echo "$(id -un) on $(hostname)"' 2>&1)
  [[ $out != *"$L on gull"* ]] || return 0
  said=$(grep -v '^kex_exchange_identification' <<< "$out" | tail -n 1 | tr -d '\r')
  [[ $out != *'Connection reset'* && $out != *'Connection closed by'* && $out != *kex_exchange* ]] ||
    fail "gull closes the connection from desk before the login begins. The SSH server does this for 15 to 20 seconds when there were several failed logins from the same address. Wait a moment, and then start the audit again."
  [[ $out != *'timed out'* ]] || fail "desk tried to connect to port 22 on gull and got no answer. An SSH session that is already open can continue to work, but you cannot open a new one."
  [[ $out != *refused* ]] || fail "desk tried to connect to port 22 on gull, and gull refused the connection."
  fail "gull does not accept your key any more. The \`ssh\` command on desk says: \`$said\`"
}

check_station() {
  look station_ping
  look station_page
  look station_login
}

# This part only collects an answer. The part on gull reports it.
check_logins() {
  local out said=refused
  out=$(as "$L" env SSH_AUTH_SOCK= timeout 20 sshpass -p sunshine1 ssh -F /dev/null -o PubkeyAuthentication=no -o StrictHostKeyChecking=no \
    -o UserKnownHostsFile=/dev/null -o NumberOfPasswordPrompts=1 -o ConnectTimeout=5 pat@10.20.0.2 'echo is in' 2>&1 < /dev/null | tr -d '\r')
  [[ $out != *'is in'* ]] || said=in
  tell PASSWORD "$said"
}

# on: gull
look() { ( fail() { printf '\001F%s\n' "$*"; exit 1; }; "$@" ) }
ticks() { sed 's/.*/`&`/' | paste -sd , | sed 's/,/, /g'; }

# The two unknown keys. The first was left by the attacker, and the second is older.
FOREIGN='AAAAC3NzaC1lZDI1NTE5AAAAICvW894Oi4n1jRloKEIJAB9ZxwH1jnZJCfOdaUe0+DiF'
OLD='AAAAC3NzaC1lZDI1NTE5AAAAIC79D97EkTsBMQG3SWPzPtk4yHP28EsE4wTDEKEzqdvy'
STARTED=/var/lib/course/hardening-project

# The date on which root's key file was last changed. If the learner has deleted the file already, it is the date from setup.sh.
# The first line is the form that `stat` prints, and the others are other ways to write the same date.
answer_old_key() {
  local at form
  at=$(stat -c %Y /root/.ssh/authorized_keys 2> /dev/null || date -u -d 2025-03-17 +%s)
  for form in %F '%-d %B %Y' '%-d %b %Y' '%d %B %Y' '%B %-d, %Y' '%B %-d %Y' '%b %-d, %Y' '%b %-d %Y' '%-d/%-m/%Y' '%d/%m/%Y' '%-d.%-m.%Y' '%d.%m.%Y' '%F %T'; do
    date -u -d "@$at" "+$form"
  done
}

# When the page is reloaded, gull starts again from its saved state and only the home directories are kept. The auditor says so,
# because a learner may wonder why everything is open again.
put_back() {
  [[ -z $(find "$HOME_L/hardening" -type f ! -newer $STARTED -print -quit 2> /dev/null) ]] ||
    note "The page was reloaded, so gull started again from its saved state at $(date -r $STARTED +%R). Your earlier changes in directories such as \`/etc\` are gone, but the files in your home directories are still there. If you wrote your changes into \`~/hardening/apply.sh\` on gull, you can run that script now."
}

# ---- What sudo allows (as in lesson 14.5) ----

# An account's rules as sudo reads them, one command to a line: file, user, options and command, with the character 037 between.
rules_of() {
  sudo -ll -U "$1" 2> /dev/null | awk -v OFS='\037' '
    /^Sudoers entry:/ { file = $3; user = "root"; options = ""; inside = 0 }
    /^    RunAsUsers:/ { user = $2 }
    /^    Options:/ { options = $0; sub(/^ *Options: /, "", options) }
    /^    Commands:/ { inside = 1; next }
    inside && /^\t/ { print file, user, options, substr($0, 2) }'
}

# The same in five lists. `!COMMAND` takes something away from a wider rule, and that one is looked at.
read_rules() {
  local where who with rule
  file=() user=() options=() command=() is=()
  while IFS=$'\037' read -r where who with rule; do
    [[ $rule != !* ]] || continue
    rule=$(sed -E 's/\\([,:=\\])/\1/g' <<< "$rule")
    file+=("$where") user+=("$who") options+=("$with") command+=("$rule") is+=("$(kind "$rule" "$who")")
  done < <(rules_of "$1")
}

# may ACCOUNT COMMAND...: would sudo start this, without a password? Nothing is started. "as=USER" asks for another user than root.
may() {
  local account=$1 for=(); shift
  [[ $1 != as=* ]] || { for=(-u "${1#as=}"); shift; }
  as "$account" sudo -n "${for[@]}" -l -- "$@" > /dev/null 2>&1
}

# Does somebody besides root have a say in this file? Says who, and where. A directory counts too: who may write there can put
# another file in its place.
not_roots() {
  local path=$1 is
  while [[ -n $path ]]; do
    is=$(stat -Lc '%u %g %U %A' "$path" 2> /dev/null) || { echo "the file \`$path\` does not exist"; return; }
    [[ $is == 0\ * ]] || { echo "\`$path\` belongs to \`$(cut -d ' ' -f 3 <<< "$is")\`"; return; }
    [[ $is != *' '????????w? ]] || { echo "every user on gull can change \`$path\`"; return; }
    # A list of its own (setfacl) shows there as well, whatever the group is.
    [[ $is != *' '?????w* || $is == '0 0 '* && -z $(getfacl -sp "$path" 2> /dev/null) ]] || { echo "other users than root can change \`$path\`"; return; }
    path=${path%/*}
  done
}

ours() { [[ $1 == station-collect || $1 == station-collect.service ]]; }

# What is a command of a rule good for? `restart` or `state` or `log` of the collector, a `script` of the learner's own about it,
# `open` if the rule leaves words to whoever types the command, or `other`.
kind() {
  local command=$1 user=$2 words word path verb='' about='' skip=''
  read -ra words <<< "$command"
  path=${words[0]}
  [[ $command != ALL && $command != *'*'* && ${words[1]} != ^* && $path != ^* && $path != sudoedit ]] || { echo open; return; }
  if [[ $user != root && $user != ALL ]]; then
    # The collector belongs to station, so station may end it, and systemd starts it again.
    [[ $user == station && $path -ef /usr/bin/pkill && " ${words[*]:1} " == *\ station-collect\ * ]] && echo restart || echo other
    return
  fi
  if [[ $path -ef /usr/bin/systemctl ]]; then
    ((${#words[@]} > 1)) || { echo open; return; }
    for word in "${words[@]:1}"; do
      [[ -z $skip ]] || { skip=; continue; }
      case $word in
        --no-pager | -l | --full | --no-block | --wait | -q | --quiet | --plain | --value | --no-legend | --lines=* | --output=* | --property=* | -[nop]?*) ;;
        -[nop] | --lines | --output | --property) skip=1 ;;
        -*) echo other; return ;;
        *)
          if [[ -z $verb ]]; then verb=$word
          elif ours "$word"; then about=1
          else echo other; return
          fi ;;
      esac
    done
    [[ -n $about ]] || { echo other; return; }
    case $verb in
      restart | try-restart | reload-or-restart | try-reload-or-restart) echo restart ;;
      start | status | show | cat | is-active | is-failed | is-enabled | list-dependencies | reset-failed) echo state ;;
      *) echo other ;;
    esac
  elif [[ $path -ef /usr/bin/journalctl ]]; then
    ((${#words[@]} > 1)) || { echo open; return; }
    for word in "${words[@]:1}"; do
      case $skip in
        unit) ours "$word" || { echo other; return; }; about=1 skip=; continue ;;
        any) skip=; continue ;;
      esac
      case $word in
        -[aefqrxl]*u | -u | --unit | -t | --identifier) skip=unit ;;
        -u* | -t* | --unit=* | --identifier=* | _SYSTEMD_UNIT=*)
          word=${word#*=} word=${word#-[ut]}
          ours "$word" || { echo other; return; }
          about=1 ;;
        -[nopgSU] | --lines | --output | --priority | --grep | --since | --until) skip=any ;;
        -[nopgSU]?* | --lines=* | --output=* | --priority=* | --grep=* | --since=* | --until=* | --boot=*) ;;
        --no-pager | --follow | --reverse | --pager-end | --catalog | --quiet | --all | --full | --no-full | --no-hostname | --utc | --boot | --no-tail | -[aefqrxlb] | -[aefqrxl][aefqrxl]) ;;
        *) echo other; return ;;
      esac
    done
    [[ -n $about ]] && echo log || echo other
  elif [[ $(head -c 2 "$path" 2> /dev/null) == '#!' ]] && grep -q station-collect "$path"; then
    # If the rule names no arguments, any may be given, and then the script must not look at them.
    if ((${#words[@]} == 1)) && grep -qE '\$([1-9@*]|\{[1-9@*])|getopts|shift' "$path"; then echo open; else echo script; fi
  else
    echo other
  fi
}

# ---- The people and programs that need gull ----

station_runs() {
  local units=(station-collect.service station-api.service nginx.service ssh.service cron.service station-archive.timer) i state
  stage "The services of the weather station are running and start together with gull"
  mapfile -t state < <(systemctl is-active "${units[@]}")
  for i in "${!units[@]}"; do [[ ${state[i]} == active ]] || fail "The unit \`${units[i]}\` should be running, but \`systemctl\` says that it is \`${state[i]}\`."; done
  mapfile -t state < <(systemctl is-enabled "${units[@]}" 2> /dev/null)
  for i in "${!units[@]}"; do [[ ${state[i]} == enabled ]] || fail "The unit \`${units[i]}\` is running now, but \`systemctl\` says that it is \`${state[i]}\`. This means that it will not start when gull is restarted."; done
  [[ -x /usr/local/sbin/station-backup ]] && grep -qsE '^[^#]*station-backup' /etc/cron.d/* ||
    fail "The nightly backup of the readings at 03:00 will not run any more, because its cron job in \`/etc/cron.d\` or its script \`/usr/local/sbin/station-backup\` is missing."
}

station_asks() {
  stage "gull gets answers to its own requests, and its programs can reach each other"
  if ! curl -q -s -m 4 -o /dev/null http://outside.test/; then
    [[ -n $(dig +time=2 +tries=1 +short outside.test 2> /dev/null | grep -v '^;') ]] ||
      fail "gull asked the name server for the address of \`outside.test\` and got no answer. The answer to a request is a packet that comes in, so the firewall has to accept it."
    fail "gull can look up the address of \`outside.test\`, but it cannot load a page from there."
  fi
  [[ $(curl -q -s -m 3 http://127.0.0.1:8080/health) == ok* ]] ||
    fail "On gull, the address \`http://127.0.0.1:8080/\` does not answer. The web server nginx gets every reading for the page from this address."
}

station_amara() {
  local file user options command is i line way='' log='' path words ran out code before lines=()
  stage "amara can restart the collector and read its log without a password"
  id amara > /dev/null 2>&1 || fail "The account \`amara\` does not exist on gull any more."
  read_rules amara
  for i in "${!command[@]}"; do
    case ${is[i]} in
      restart) [[ ${user[i]} == @(root|ALL) ]] && lines+=("${command[i]}") || lines+=("as=${user[i]} ${command[i]}") ;;
      script)
        path=${command[i]%% *}
        [[ -z $(not_roots "$path") ]] && grep -qE 'restart|kill' "$path" && lines+=("${command[i]% \"\"}") ;;
    esac
  done
  lines+=("systemctl restart station-collect.service" "systemctl restart station-collect")
  for line in "${lines[@]}"; do
    read -ra words <<< "$line"
    may amara "${words[@]}" && way=$line && break
  done
  if [[ -z $way ]]; then
    for i in "${!command[@]}"; do
      [[ ${is[i]} != @(restart|open) || ${options[i]} == *!authenticate* ]] || fail "There is a rule for \`${command[i]}\`, but \`sudo\` asks amara for a password before it runs the command. amara has no password on gull, so the rule does not help."
    done
    fail "The \`sudo\` command does not allow amara to run \`systemctl restart station-collect.service\`. If the collector stops working while you are away, nobody can start it again."
  fi
  before=$(systemctl show -p InvocationID --value station-collect.service)
  read -ra words <<< "$way"
  ran=${way#as=* }
  if [[ ${words[0]} == as=* ]]; then words=(-u "${words[0]#as=}" -- "${words[@]:1}"); else words=(-- "${words[@]}"); fi
  out=$(timeout -k 2 12 runuser -u amara -- sudo -n "${words[@]}" 2>&1 < /dev/null)
  code=$?
  ((code == 0)) || fail "The auditor ran \`$ran\` as amara, and the command failed with exit status $code. It said: \`$(tail -n 1 <<< "$out" | cut -c 1-160)\`"
  for ((i = 16; i > 0; i--)); do
    [[ $(unit_state station-collect.service) == active && $(systemctl show -p InvocationID --value station-collect.service) != "$before" ]] && break
    sleep 0.5
  done
  ((i > 0)) || fail "The auditor ran \`$ran\` as amara, but this did not restart the collector. The service is now \`$(unit_state station-collect.service)\`."

  [[ -z $(as amara journalctl -q -u station-collect.service -n 1 --no-pager 2> /dev/null) ]] || return 0
  for i in "${!command[@]}"; do
    [[ ${is[i]} == @(log|state|script) && ${user[i]} == @(root|ALL) ]] || continue
    line=${command[i]% \"\"}
    [[ ${is[i]} != script ]] || { [[ -z $(not_roots "${line%% *}") ]] && grep -qE 'journalctl|status' "${line%% *}"; } || continue
    read -ra words <<< "$line"
    may amara "${words[@]}" || continue
    # A line that follows the log does not come to an end, so it is not started here.
    [[ ${is[i]} != log || ! " $line " =~ \ (-[a-z]*f[a-z]*|--follow)\  ]] || return 0
    out=$(timeout -k 2 6 runuser -u amara -- sudo -n -- "${words[@]}" 2> /dev/null < /dev/null | grep -cE 'station-collect(\[|: )')
    ((out == 0)) || return 0
  done
  for line in "-u station-collect.service --no-pager" "-u station-collect.service" "--no-pager -u station-collect.service" "-u station-collect"; do
    may amara journalctl $line && return 0
  done
  fail "amara can restart the collector, but amara cannot read its log. Without the log, amara cannot find out why the collector stopped."
}

station_people() {
  stage "Every user still has their account and their groups"
  sudo -l -U "$L" 2> /dev/null | grep -qE '\) ALL$' || fail "Your own account cannot become root with \`sudo\` any more. The account \`learner\` is now in these groups: $(id -nG "$L" | tr ' ' '\n' | ticks)."
  id station > /dev/null 2>&1 || fail "The account \`station\` does not exist any more, but the collector and the API run under this account."
  for account in amara tomas; do
    id "$account" > /dev/null 2>&1 || fail "The account \`$account\` does not exist on gull any more."
    as "$account" test -w /srv/team || fail "The user \`$account\` cannot write to the shared directory \`/srv/team\` any more. The account is now in these groups: $(id -nG "$account" | tr ' ' '\n' | ticks)."
  done
}

check_station() {
  local findings=0
  look station_runs || findings=1
  look station_asks || findings=1
  look station_amara || findings=1
  look station_people || findings=1
  ((findings == 0)) || put_back
}

# ---- The network (as in lesson 14.3) ----

NET=/run/check-net
TABLE=/etc/nftables.conf

# The rules in the kernel, in nft's own words and without what they have counted. Two tables are not the learner's.
rules() { nft -s list ruleset | awk '/^table / { own = /^table inet (course_trace|try) / } !own'; }
only() { grep -vxF -- "$2" <<< "$1" | grep -vE '^[[:space:]]*(\}|$)' | head -n 1 | sed 's/^[[:space:]]*//'; }

# "course-in" is gull, and "course-out" everybody else.
inside() { ip netns exec course-in "$@"; }
outside() { ip netns exec course-out "$@"; }
away() {
  { ip netns pids course-in; ip netns pids course-out; } 2> /dev/null | xargs -r kill
  ip netns del course-in; ip netns del course-out; ip link del course0
  rm -rf $NET $COPY
} 2> /dev/null
build() {
  local address
  ip netns add course-in && ip netns add course-out && ip link add course0 type veth peer name eth0 netns course-out || return 1
  ip link set course0 netns course-in name eth0
  ip -n course-in addr add 10.20.0.2/24 dev eth0
  for address in 3 66 77; do ip -n course-out addr add 10.20.0.$address/24 dev eth0; done
  ip -n course-in addr add fd00::2/64 dev eth0 nodad
  ip -n course-out addr add fd00::66/64 dev eth0 nodad
  ip -n course-in link set lo up
  ip -n course-in link set eth0 up
  ip -n course-out link set eth0 up
}
# What a sender hears there: answered, refused or silent.
hears() {
  case $(outside nc -zv -w 1 "$@" 2>&1) in
    *succeeded*) echo answered ;;
    *refused* | *"No route"* | *unreachable*) echo refused ;;
    *) echo silent ;;
  esac
}
# Ask five questions at once, because silence takes a second each time. The answers are files in $NET/$1.
ask_all() {
  local dir=$NET/$1 name
  mkdir -p "$dir"
  hears -s 10.20.0.66 10.20.0.2 22 > "$dir/ssh" &
  hears -s 10.20.0.66 10.20.0.2 9100 > "$dir/old" &
  hears -s 10.20.0.77 10.20.0.2 9200 > "$dir/door" &
  hears -s 10.20.0.77 10.20.0.2 22 > "$dir/other" &
  hears fd00::2 22 > "$dir/six" &
  for _ in {1..40}; do
    sleep 0.1
    for name in ssh old door other six; do [[ -s $dir/$name ]] || continue 2; done
    break
  done
}
heard() { cat "$NET/$1/$2" 2> /dev/null; }

net_listeners() {
  local at who pid name account port found=()
  stage "Only the SSH server and the web server accept connections from the network"
  while read -r at who; do
    port=${at##*:} name=$(sed -nE 's/^users:\(\("([^"]*)".*/\1/p' <<< "$who") pid=$(grep -oE 'pid=[0-9]+' <<< "$who" | head -n 1)
    account=$(ps -o user= -p "${pid#pid=}" 2> /dev/null)
    found+=("The program \`${name:-unknown}\` listens on \`$at\`, and it runs under the account \`${account:-unknown}\`.")
  done < <(ss -Htulnp | awk '$5 !~ /^(127\.|\[::1\]|\[::ffff:127\.)/ && !($1 == "tcp" && $5 ~ /:(22|80|443)$/) { print $5, $7 }')
  ((${#found[@]} == 0)) || fail "${found[*]} None of the people and services that need gull use this port."
  ! grep -hsE '^[^#]*(http\.server|9100)' /var/spool/cron/crontabs/* | grep -qvE '127\.0\.0\.|localhost|::1' ||
    fail "No program listens on port 9100 at the moment. But the job that started the program still exists, so the program will come back when gull is restarted."
}

net_file() {
  local error value
  stage "The rules in \`$TABLE\` block everything that they do not allow"
  [[ -e $TABLE ]] || fail "The file \`$TABLE\` does not exist$([[ -L $TABLE ]] && echo ". It is a link to \`$(readlink "$TABLE")\`, and that file is missing")."
  error=$(nft -c -f $TABLE 2>&1 | head -n 1 | cut -c 1-160)
  [[ -z $error ]] || fail "The \`nft\` command cannot read the file. It says: \`$error\`"
  # At the start of gull there is no network yet either, when the file is loaded.
  inside nft flush ruleset
  error=$(inside nft -f $TABLE 2>&1 | head -n 1 | cut -c 1-160)
  [[ -z $error ]] || fail "The file works now, but it will not work when gull starts. At that moment there is no network yet, so gull cannot look up names. The \`nft\` command says: \`$error\`"
  inside nft -s list ruleset > $NET/once
  inside nft -f $TABLE
  inside nft -s list ruleset > $NET/wanted
  grep -qE '^[^#]*\b(accept|drop|reject|jump|goto|include)\b' "$TABLE" ||
    fail "This is still the file that Debian installs. It contains three empty chains and no rules, so it does not block anything."
  cmp -s $NET/once $NET/wanted ||
    fail "When the file is loaded a second time, every rule exists twice, because nothing in the file removes the old rules first. So if you delete a rule from the file later, the old rule stays active until gull is restarted."
  ask_all file
  [[ $(heard file ssh) != answered ]] || fail "These rules allow the computer 10.20.0.66 to connect to the SSH server on port 22, so it can continue to guess passwords. The auditor tested this in a copy of gull's network."
  [[ $(heard file door) != answered ]] ||
    fail "These rules allow connections to ports that no rule mentions. The auditor tested this with port 9200 in a copy of gull's network. If somebody starts a new program on gull tomorrow, the whole network can reach it."
  [[ $(heard file old) != answered ]] || fail "These rules allow the whole network to connect to port 9100. The auditor tested this in a copy of gull's network."
  [[ $(heard file other) != answered ]] ||
    fail "These rules block the computer 10.20.0.66 on port 22, but they allow every other computer. The auditor tested this with the address 10.20.0.77 in a copy of gull's network. An attacker can use another address."
  [[ $(heard file six) != answered ]] ||
    fail "These rules check IPv4 packets only. The SSH server also accepts connections over IPv6, and nothing blocks those. The auditor tested this in a copy of gull's network."
}

net_force() {
  local loaded wanted state value a b
  stage "The firewall is active, and it starts together with gull"
  loaded=$(rules) state=$(systemctl is-enabled nftables 2> /dev/null)
  if [[ $state != enabled ]]; then
    [[ -n $loaded ]] || fail "The kernel has no firewall rules at the moment. The service that loads them, \`nftables.service\`, is \`$state\`, so there will be no rules after a restart either."
    fail "The kernel has firewall rules now, but they will be gone after a restart of gull, because \`nftables.service\` is \`$state\`."
  fi
  [[ -n $loaded ]] || fail "The service \`nftables.service\` is enabled, but the kernel has no firewall rules at the moment. Until the rules are loaded, gull is not protected."
  # Without a file that can be loaded there is nothing to compare.
  [[ -s $NET/wanted ]] || return 0
  wanted=$(cat $NET/wanted)
  if [[ $loaded != "$wanted" ]]; then
    a=$(only "$loaded" "$wanted") b=$(only "$wanted" "$loaded")
    [[ -n $a$b ]] || fail "The kernel has the same rules as the file \`$TABLE\`, but some of them exist twice or are in a different order."
    fail "The rules in the kernel are not the same as the rules in \`$TABLE\`.${a:+ The line \`$a\` exists only in the kernel.}${b:+ The line \`$b\` exists only in the file.} After a restart, gull uses the file."
  fi
  # A timer that still waits to take them away.
  while read -r value; do
    [[ -n $value ]] && systemctl show -p ExecStart --value "${value%.timer}.service" | grep -qE '\bnft\b.*\bflush\b' || continue
    fail "The rules are correct, but the timer \`$value\` is still running. When its time is over, it will remove all the rules."
  done < <(systemctl list-units --type=timer --state=active --plain --no-legend | cut -d ' ' -f 1)
  # Now the service itself loads the file. It has fewer rights than a shell, so it may fail where `nft` works.
  { echo 'flush ruleset'; nft list ruleset; } > $NET/before
  systemctl reload-or-restart nftables 2> /dev/null
  state=$?
  loaded=$(rules)
  [[ $loaded == "$wanted" ]] || nft -f $NET/before
  if ((state != 0)); then
    value=$(readlink -f "$TABLE") a=''
    [[ $value != /home/* && $value != /root/* ]] || a=" The file is a link to \`$value\`, and this service is not allowed to read home directories."
    fail "The auditor asked \`nftables.service\` to load the file again, and the service failed.$a The rules that were active before are still active."
  fi
  [[ $loaded == "$wanted" ]] || fail "The service \`nftables.service\` loaded other rules than the ones in \`$TABLE\`. The auditor has restored the rules that were active before."
}

check_network() {
  local findings=0 ports='' ssh old
  away
  trap away EXIT
  mkdir -p $NET
  build || { stage "The auditor can test the rules in a copy of the network"; fail "The auditor could not create the copy. This is not your mistake. Start the audit again."; }
  for port in 22 9100 9200; do inside socat TCP6-LISTEN:$port,ipv6only=0,reuseaddr,fork /dev/null > /dev/null 2>&1 < /dev/null & done
  for _ in {1..30}; do (($(inside ss -Htln | wc -l) == 3)) && break; sleep 0.1; done
  # First with the rules that gull has at this moment, whatever the file says.
  rules > $NET/kernel
  inside nft -f $NET/kernel
  ask_all now

  look net_listeners || findings=1
  look net_file || findings=1
  look net_force || findings=1

  ssh=$(heard now ssh) old=$(heard now old)
  [[ $ssh != answered ]] || ports="port 22"
  [[ $old != answered || -z $(ss -Htln 'sport = 9100' | awk '$4 !~ /^(127\.|\[::1\])/') ]] || ports+="${ports:+ and }port 9100"
  if [[ -n $ports ]]; then
    stage "The computer 10.20.0.66 can reach the web page and nothing else"
    printf '\001F%s\n' "At the moment, the computer 10.20.0.66 can connect to $ports on gull. The auditor tested this in a copy of gull's network. The attacker used this address on 3 January."
    findings=1
  elif ((findings == 0)); then
    # What is left to do for real: packets of the stranger. With `reject` in the rules they hear a refusal, and otherwise nothing.
    stage "The computer 10.20.0.66 can reach the web page and nothing else"
    probe tcp 443 answered "The auditor sent a packet from 10.20.0.66 to port 443 on gull and got no answer. The weather page is public, so every computer should be able to reach it."
    probe tcp 80 answered "The auditor sent a packet from 10.20.0.66 to port 80 on gull and got no answer. Port 80 has to stay open, because gull uses it to send visitors on to the HTTPS address."
    probe tcp 22 "${ssh:-silent}" "The auditor sent a packet from 10.20.0.66 to port 22 on gull. The packet should have been blocked, but gull answered it."
    probe tcp 9100 "${old:-silent}" "The auditor sent a packet from 10.20.0.66 to port 9100 on gull. The packet should have been blocked, but gull answered it."
  fi
  ((findings == 0)) || put_back
}

# ---- The logins (as in lesson 14.4) ----

COPY=/run/check-ssh
SETTINGS=(/etc/ssh/sshd_config /etc/ssh/sshd_config.d)

# copy PORT [OPTIONS]: start an sshd in the small network. Without -f it reads gull's own files. A key made for this minute
# opens every account there, and the copy counts no failures.
copy() {
  local port=$1; shift
  inside unshare --mount bash -c 'mount --bind "$1/pam.d" /etc/pam.d && shift && exec /usr/sbin/sshd "$@"' - $COPY -D -e -p "$port" \
    -o ListenAddress=10.20.0.2 -o PidFile=none -o PerSourcePenalties=no -o AuthorizedKeysFile=$COPY/keys "$@" > "$COPY/log.$port" 2>&1 < /dev/null &
  for _ in {1..40}; do outside nc -z -w 1 10.20.0.2 "$port" 2> /dev/null && return 0; sleep 0.1; done
  return 1
}
# knock USER [ADDRESS] [PORT]: log in to a copy with the key. What the client hears is in $heard, what sshd would take in $takes,
# and why it turned the account away in $why.
knock() {
  local user=$1 from=${2:-10.20.0.3} port=${3:-22} before
  before=$(wc -l < "$COPY/log.$port")
  heard=$(outside timeout 12 ssh -v -F /dev/null -i $COPY/key -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=no \
    -o UserKnownHostsFile=/dev/null -o KexAlgorithms=+curve25519-sha256 -b "$from" -p "$port" "$user@10.20.0.2" 'echo is in' 2>&1 < /dev/null | tr -d '\r')
  takes=$(sed -nE 's/^debug1: Authentications that can continue: //p' <<< "$heard" | head -n 1)
  why=$(tail -n "+$((before + 1))" "$COPY/log.$port" | tr -d '\r' | sed -nE 's/^User .* from [^ ]+ not allowed because //p' | head -n 1)
}
# With the key accepted, somebody has got past the settings, whatever their account or their shell says after that.
got_past() { [[ -z $why && ($heard == *'is in'* || $heard == *'Authenticated to'* || $heard == *'has expired'*) ]]; }
# One line of what `sshd -T` prints: `of allowgroups`. A list has a line for each entry.
of() { sed -nE "s/^$1 //p" <<< "$settings"; }
# Is this account on the list, by its own name or by one of its groups? In a list * and ? mean what they mean to the shell.
named() {
  local pattern group
  while read -r pattern; do [[ -n $pattern && $1 == ${pattern%%@*} ]] && return 0; done < <(of allowusers)
  for group in $(id -nG "$1"); do
    while read -r pattern; do [[ -n $pattern && $group == $pattern ]] && return 0; done < <(of allowgroups)
  done
  return 1
}
# try USER NAME [ADDRESS]: note whether the account is asked for a password, and whether the settings let it past.
try() {
  knock "$1" "${@:3}"
  [[ $takes != *password* && $takes != *keyboard* ]] || { asked+=("$2"); doors+=("$takes"); }
  ! got_past || listed+=("$2")
}

ssh_settings() {
  stage "The SSH server can read its settings"
  sshd -T > /dev/null 2>&1 || fail "There is a mistake in the settings of the SSH server. The server that is running now continues to work with its old settings, but it could not start again. The command \`sshd -t\` says: \`$(sshd -t 2>&1 | head -n 1 | tr -d '\r' | cut -c 1-200)\`"
}

ssh_password() {
  local first=''
  stage "The SSH server never asks for a password"
  [[ $PASSWORD != in ]] || first="The auditor tried the password that was guessed on 3 January, and it could log in from desk as pat. "
  if ((${#asked[@]})); then
    [[ ${doors[0]} == *password* ]] || fail "${first}The SSH server has switched off the login method \`password\`, but it still offers the method \`keyboard-interactive\`. This second method asks for the same password."
    ((${#asked[@]} == tried)) || fail "${first}The SSH server still accepts passwords in some cases: $(printf '%s\n' "${asked[@]}" | ticks)."
    grep -rqiE '^[[:space:]]*passwordauthentication[[:space:]=]+no\b' "${SETTINGS[@]}" &&
      fail "${first}The SSH server still accepts passwords. One of its settings files says \`PasswordAuthentication no\`, but the server uses a different value."
    fail "${first}The SSH server accepts passwords, so everybody who can reach it can try to guess one."
  fi
  [[ -z $first ]] || fail "$first"
}

ssh_list() {
  local user who=()
  stage "Only your account can log in with a key"
  if ((mine == 0)); then
    [[ -n $mine_why ]] || fail "Your own account cannot log in with a key any more. An SSH session that is already open continues to work, but you cannot open a new one from desk."
    fail "With these settings, your own account cannot log in any more. An SSH session that is already open continues to work, but you cannot open a new one from desk. The SSH server gives this reason: $mine_why."
  fi
  [[ -z $stranger ]] ||
    fail "The settings do not say which accounts are allowed to log in. So every account that has a key in its \`authorized_keys\` file can log in.$( ((${#listed[@]})) && echo " Besides your own account, this is possible for $(printf '%s\n' "${listed[@]}" | ticks).") The auditor tested this with a copy of the SSH server."
  ((${#listed[@]} == 0)) || fail "The settings also allow these accounts to log in: $(printf '%s\n' "${listed[@]}" | ticks). The auditor tested this with a copy of the SSH server."
}

ssh_pat() {
  local end value denied
  stage "pat's account itself is closed, and not only its SSH login"
  id pat > /dev/null 2>&1 || return 0
  : > $COPY/empty
  copy 2222 -f $COPY/empty -o UsePAM=yes -o PasswordAuthentication=no -o KbdInteractiveAuthentication=no ||
    fail "The auditor could not start its copy of the SSH server. This is not your mistake. Start the audit again."
  knock pat 10.20.0.3 2222
  # What the settings say about pat by name does not depend on who is on the list.
  denied=$(grep -xE 'denyusers pat|denygroups pat' <<< "$settings")
  got_past && [[ $heard != *'has expired'* ]] && ! [[ -n $denied && $(passwd -S pat | cut -d ' ' -f 2) == L ]] || return 0
  end=$(getent shadow pat | cut -d : -f 8)
  [[ -z $end ]] || fail "pat's account will expire on $(date -u -d "@$((end * 86400))" '+%-d %B %Y'), but until that day it is still open."
  value="The password of pat's account is locked, but the account itself is still open."
  [[ $(passwd -S pat | cut -d ' ' -f 2) == L ]] || value="pat's account is still open, and the password that was guessed still works for the command \`su\`."
  [[ $heard != *'not available'* ]] || fail "$value Somebody with a key does not get a shell, but can still build a tunnel through gull. pat's cron jobs could also still run."
  fail "$value If the settings of the SSH server change one day, a key would open this account again. The auditor tested this with a copy of the SSH server."
}

ssh_keys() {
  local account home path pattern line found=() own=()
  stage "No account accepts an unknown key"
  while IFS=: read -r account _ _ _ _ home _; do
    for pattern in $(of authorizedkeysfile || true) .ssh/authorized_keys .ssh/authorized_keys2; do
      path=${pattern//%h/$home} path=${path//%u/$account}
      [[ $path == /* ]] || path=$home/$path
      [[ -f $path && " ${own[*]} " != *" $path "* ]] || continue
      own+=("$path")
      while read -r line; do
        # Whose keys are in the learner's own file is for the learner to know, but for those that belong to nobody here.
        [[ $account != "$L" || $line == *"$FOREIGN"* || $line == *"$OLD"* || $line == *' practice@desk' ]] || continue
        if [[ $account == @(amara|tomas) && $line != *"$FOREIGN"* && $line != *"$OLD"* ]]; then note "The account \`$account\` has a key in the file \`$path\`. The auditor does not know this key. Please check with \`$account\` that it belongs to them."; continue; fi
        found+=("The account \`$account\` accepts a key with the comment \`$(awk '{ print $NF }' <<< "$line" | cut -c 1-40)\`.")
      done < <(grep -E '^[^#]*(ssh|ecdsa|sk)-[a-z0-9@.-]+ AAAA' "$path")
    done
  done < /etc/passwd
  ((${#found[@]} == 0)) || fail "${found[*]} Nobody in the table of people who need gull uses such a key. A person who has the private half of the key can log in without a password."
}

ssh_running() {
  local value path line user said
  stage "The running SSH server uses the current settings"
  value=$(systemctl is-active ssh)
  [[ $value == active ]] || fail "The SSH server is not running: \`ssh.service\` is \`$value\`. Nobody can log in over the network."
  # sshd writes its number anew each time it reads them. Has a file changed since?
  path=$(for path in "${SETTINGS[@]}" /etc/ssh/sshd_config.d/*.conf; do
    [[ -e $path ]] && awk -v a="$(stat -Lc %.Z "$path")" -v b="$(stat -c %.Y /run/sshd.pid)" 'BEGIN { exit !(a > b) }' && echo "$path"
  done | tail -n 1)
  [[ -n $path ]] || return 0
  # Perhaps nothing that matters. So it is asked, as somebody who is not on the list.
  user=$(grep -vx root <<< "$people" | head -n 1) line=$(date +%s) value=''
  said=$(ssh -v -F /dev/null -o BatchMode=yes -o PubkeyAuthentication=no -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null "${user:-root}@10.20.0.2" true 2>&1 < /dev/null |
    sed -nE 's/^debug1: Authentications that can continue: //p' | head -n 1)
  [[ ${#asked[@]} != 0 || ($said != *password* && $said != *keyboard*) ]] || value="accepts passwords"
  [[ -n $stranger ]] || journalctl -q -u ssh --since "@$line" -g "^User ${user:-root} from .* not allowed because" -o cat | grep -q . || value+="${value:+ and }does not know which accounts are allowed to log in"
  [[ -z $value ]] || fail "The settings files were changed after the SSH server read them. The running server read them at $(date -d "@$(stat -c %Y /run/sshd.pid)" +%T), so it still $value."
}

check_logins() {
  local settings people user group value heard takes why mine mine_why stranger='' findings=0 tried=2
  local listed=() asked=() doors=()
  away
  trap away EXIT
  install -d -m 755 $COPY
  # A session in the copy is no session on gull, so systemd need not hear of it.
  { build && cp -a /etc/pam.d $COPY/pam.d && sed -i '/pam_systemd/d' $COPY/pam.d/common-session &&
    ssh-keygen -q -t ed25519 -N '' -C check -f $COPY/key && install -m 644 $COPY/key.pub $COPY/keys; } ||
    { stage "The auditor can test the logins in a copy of the SSH server"; fail "The auditor could not create the copy. This is not your mistake. Start the audit again."; }

  if look ssh_settings; then
    settings=$(sshd -T 2> /dev/null)
    copy 22 || { stage "The auditor can test the logins in a copy of the SSH server"; fail "The auditor could not start the copy. This is not your mistake. Start the audit again."; }
    # You first. Then an account that no setting names, as if it had been made tomorrow, and from the stranger's address.
    try "$L" "$L"
    mine=${#listed[@]} mine_why=$why listed=()
    try backup "every account, from 10.20.0.66" 10.20.0.66
    ((${#listed[@]} == 0)) || stranger=yes listed=()
    # Everybody else who could be meant. Without exceptions in the settings only those have to be tried whom the list names.
    value=$(grep -rhiE '^[[:space:]]*match[[:space:]]' "${SETTINGS[@]}" 2> /dev/null | head -n 1)
    people=$({
      awk -F: '$3 == 0 || $3 >= 1000 && $3 < 60000 { print $1 }' /etc/passwd
      while read -r group; do getent group "$group" | cut -d : -f 4 | tr , '\n'; done < <(of allowgroups)
      of allowusers | sed 's/@.*//' | grep -xFf <(cut -d : -f 1 /etc/passwd)
    } | grep -vx "$L" | awk 'NF && !seen[$0]++' | head -n 8)
    for user in $people; do
      [[ -n $value ]] || named "$user" || { [[ -n $stranger ]] && listed+=("$user"); continue; }
      tried=$((tried + 1))
      try "$user" "$user"
    done
    look ssh_password || findings=1
    look ssh_list || findings=1
  else
    findings=1
  fi
  look ssh_pat || findings=1
  look ssh_keys || findings=1
  [[ -z $settings ]] || look ssh_running || findings=1

  if ! id pat > /dev/null 2>&1; then
    value=$(find /home /srv /var/spool /var/mail /var/tmp /tmp -xdev -nouser -prune 2> /dev/null | head -n 5)
    [[ -z $value ]] || note "You deleted pat's account, but some of its files are still there: $(ticks <<< "$value"). They now belong to a user number without a name. If a new account gets this number later, these files will belong to the new account."
  elif value=$(pgrep -u pat -f 'sshd-session' | head -n 1) && [[ -n $value ]]; then
    note "pat still has an open session on gull (process $value). Closing an account does not end the sessions that are already open."
  fi
  ((findings == 0)) || put_back
}

# ---- The rights (as in lesson 14.5) ----

sudo_reads() {
  local line where i reason
  stage "The \`sudo\` command can read all of its rules"
  line=$(visudo -c 2>&1 | grep -m 1 -E '^/[^ ]+:[0-9]+:[0-9]+: ')
  [[ -n $line ]] || return 0
  IFS=: read -r where i _ reason <<< "$line"
  fail "There is a mistake in line $i of the file \`$where\`, so \`sudo\` ignores what is written there. The message is:$reason."
}

# Reading a file in /var/log, named in full, gives nothing else away. A pager is more than reading.
harmless() {
  local words word files=0
  read -ra words <<< "$1"
  [[ $1 != *['*?[']* && $1 != *..* && ${#words[@]} -gt 1 ]] || return 1
  case ${words[0]} in
    /usr/bin/cat | /usr/bin/zcat | /usr/bin/tail | /usr/bin/head | /bin/cat | /bin/zcat)
      for word in "${words[@]:1}"; do
        case $word in /var/log/*) files=1 ;; -* | [0-9]*) ;; *) return 1 ;; esac
      done
      ((files == 1)) ;;
    /usr/bin/journalctl | /bin/journalctl) [[ $1 == *--no-pager* && $1 != *@(--vacuum|--rotate|--cursor-file|--flush|--sync|--relinquish|--setup)* ]] ;;
    *) return 1 ;;
  esac
}

# What can this account do as root that nobody meant it to? Says the first such thing, and nothing if there is none.
too_much() {
  local account=$1 file user options command is i rule reason hit line word words
  read_rules "$account"
  ((${#command[@]})) || return 0
  for i in "${!command[@]}"; do
    [[ ${command[i]} != ALL ]] || { echo "The user \`$account\` can run every command as root."; return; }
  done
  # Asked in one go, because every sudo takes a tenth of a second. Nothing of this is run.
  if [[ " ${is[*]} " =~ \ (restart|state|log)\  ]]; then
    hit=$(as "$account" bash -c 'while IFS="|" read -r line why; do sudo -n -l -- $line > /dev/null 2>&1 && echo "$line|$why" && break; done' <<'LINES'
systemctl edit station-collect.service|This opens an editor that runs as root.
systemctl stop station-collect.service|After this command there are no new readings until somebody starts the collector again.
systemctl restart station-collect.service ssh.service|So the rule also allows a second service after the collector.
systemctl status station-collect.service ssh.service|So the rule also shows the log of a second service.
systemctl status --no-pager station-collect.service ssh.service|So the rule also shows the log of a second service.
journalctl -u station-collect.service --no-pager --cursor-file=/etc/nologin|With this option the command writes to a file as root.
journalctl -u station-collect.service --cursor-file=/etc/nologin|With this option the command writes to a file as root.
journalctl -u station-collect.service -u ssh.service|So the rule also shows the log of a second service.
LINES
    )
    [[ -z $hit ]] || { echo "The user \`$account\` can also run \`${hit%%|*}\` as root. ${hit#*|}"; return; }
  fi
  for i in "${!command[@]}"; do
    rule=${command[i]} word=${rule%% *}
    [[ ${options[i]} != *setenv* || ${options[i]} == *!setenv* ]] || { echo "The rule \`$rule\` allows \`$account\` to set environment variables for a command that runs as root."; return; }
    [[ ${is[i]} != @(restart|state|log) ]] || continue
    ! harmless "$rule" || continue
    reason=$([[ $word == /* ]] && not_roots "$word")
    [[ -z $reason ]] || { echo "The user \`$account\` can run \`$rule\` as root, but $reason."; return; }
    [[ ${is[i]} != script ]] || continue
    case ${word##*/} in
      less | more | most | man | vi | vim | view | nano | ed | emacs) echo "The user \`$account\` can start the program \`${word##*/}\` as root. Inside \`${word##*/}\` it is possible to open any other file and to start a shell, and this shell also runs as root." ;;
      *) if [[ ${is[i]} == open ]]; then echo "The user \`$account\` can run \`$rule\` as root. This rule does not name the exact arguments, so \`$account\` can choose them."
        else echo "The user \`$account\` can run \`$rule\` as \`${user[i]/ALL/root}\`. The table of people who need gull does not mention this."; fi ;;
    esac
    return
  done
}

sudo_rules() {
  local account said found=()
  stage "Nobody except you can become root with \`sudo\`"
  for account in $({ awk -F: '$3 >= 1000 && $3 < 60000 { print $1 }' /etc/passwd; echo station; cat /etc/sudoers.d/* 2> /dev/null | grep -oE '^[a-z_][a-z0-9_-]*' | grep -xFf <(cut -d : -f 1 /etc/passwd); } |
    grep -vxE "$L|root" | awk '!seen[$0]++'); do
    said=$(too_much "$account")
    [[ -z $said ]] || found+=("$said")
  done
  ((${#found[@]} == 0)) || fail "${found[*]}"
}

# The files that root's own services and jobs start, one to a line: path, and what starts it. Debian's units start Debian's
# files, and those are looked at with all the others.
root_starts() {
  local unit text word
  for unit in /etc/systemd/system/*.service; do
    [[ -f $unit && ! -L $unit && $unit != */course-agent.service ]] || continue
    text=$(cat "$unit" "$unit".d/*.conf 2> /dev/null)
    [[ -z $(grep -E '^(User=.|DynamicUser=(yes|true|1))' <<< "$text" | grep -vx 'User=root') ]] || continue
    for word in $(sed -nE 's/^Exec[A-Za-z]*=[-@:+!]*//p' <<< "$text"); do echo "$word ${unit##*/}"; done
  done
  for word in $(awk '$1 !~ /^#/ && ($6 == "root" || $2 == "root") { $1 = ""; print }' /etc/crontab /etc/cron.d/* 2> /dev/null); do echo "$word cron"; done
  for word in $(grep -hv '^#' /var/spool/cron/crontabs/root 2> /dev/null); do echo "$word cron"; done
  for word in /etc/cron.{hourly,daily,weekly,monthly}/*; do echo "$word cron"; done
}

root_files() {
  local path by reason found=()
  stage "Only root can change the programs that root runs"
  while read -r path by; do
    [[ $path == /* && -f $path ]] || continue
    reason=$(not_roots "$path")
    [[ -z $reason ]] || found+=("$([[ $by == cron ]] && echo "A cron job" || echo "The service \`$by\`") runs the program \`$path\` as root, but ${reason//"\`$path\`"/this file}. This means that another user can decide what root does.")
  done < <(root_starts | sort -u)
  ((${#found[@]} == 0)) || fail "${found[*]}"
  path=$(grep -E '^w ' "$1" | cut -d ' ' -f 4- | head -n 3)
  [[ -z $path ]] || fail "Every user on gull can change these files or directories: $(ticks <<< "$path")."
  path=$(grep -E '^o ' "$1" | cut -d ' ' -f 4- | head -n 3)
  [[ -z $path ]] || fail "These files are programs or settings of the system, but they do not belong to root: $(ticks <<< "$path")."
}

# With the set-user-ID or set-group-ID bit, as Debian installs them on gull.
BITS="/usr/sbin/unix_chkpwd /usr/lib/dbus-1.0/dbus-daemon-launch-helper /usr/lib/openssh/ssh-keysign /usr/bin/chage /usr/bin/chfn /usr/bin/chsh /usr/bin/crontab
  /usr/bin/expiry /usr/bin/gpasswd /usr/bin/mount /usr/bin/newgrp /usr/bin/passwd /usr/bin/ssh-agent /usr/bin/su /usr/bin/sudo /usr/bin/umount"
bits() {
  local path package found=()
  stage "No program has a set-user-ID bit that Debian did not set"
  while read -r _ _ _ path; do
    [[ " ${BITS//$'\n'/ } " != *" $path "* ]] || continue
    package=$(dpkg -S "$path" 2> /dev/null | head -n 1)
    # One that came with a package after this list was made has its bit since it was installed.
    [[ -n $package && ! $path -nt /var/lib/dpkg/info/${package%%[,:]*}.list && $(dpkg -s "${package%%[,:]*}" > /dev/null 2>&1 && find "$path" -newerct "$(date -r $STARTED '+%F %T')") == "" ]] ||
      found+=("The program \`$path\` always runs with the rights of its owner \`$(stat -c %U "$path")\`, no matter who starts it. $([[ -n $package ]] && echo "Debian does not install the program with this bit" || echo "The file does not belong to any Debian package").")
  done < <(grep -E '^s ' "$1")
  ((${#found[@]} == 0)) || fail "${found[*]}"
}

accounts() {
  local out
  stage "Service accounts cannot log in, and only root has the user number 0"
  out=$(awk -F: '$3 == 0 && $1 != "root" { print $1; exit }' /etc/passwd)
  [[ -z $out ]] || fail "The account \`$out\` has the user number 0. For the kernel this account is root, even though it has another name."
  out=$(awk -F: '($3 > 0 && $3 < 1000 || $3 > 60000) && $7 !~ /\/(nologin|false)$/ && $1 != "sync" { print $1 "|" ($7 ? $7 : "/bin/sh"); exit }' /etc/passwd)
  [[ -z $out ]] || fail "The account \`${out%|*}\` belongs to a service, but it has the login shell \`${out#*|}\`. Nobody should be able to log in with this account."
  out=$(awk -F: '$2 == "" { print $1; exit }' /etc/shadow)
  [[ -z $out ]] || fail "The account \`$out\` has an empty password."
}

check_rights() {
  local findings=0 list
  list=$(mktemp)
  trap 'rm -f "$list"' EXIT
  look sudo_reads || findings=1
  look sudo_rules || findings=1
  # Once through the whole disk: s for the bits, w for what everybody may write, o for programs and settings of somebody else's.
  find / /tmp /dev/shm /srv/archive -xdev \( -type f -perm /6000 -printf 's %u %m %p\n' \) , \
    \( -type f -perm -002 -printf 'w %u %m %p\n' \) , \( -type d -perm -002 ! -perm -1000 -printf 'w %u %m %p\n' \) , \
    \( \( -path '/usr/*' -o -path '/etc/*' \) ! -user root ! -type l -printf 'o %u %m %p\n' \) > "$list" 2> /dev/null
  look root_files "$list" || findings=1
  look bits "$list" || findings=1
  look accounts || findings=1
  ((findings == 0)) || put_back
}

# ---- The evidence (as in lesson 14.2) ----

evidence_journal() {
  stage "The journal on gull still contains the first attempts of the attacker"
  # gull was running all through December. If the journal has no line from before the 27th, its beginning has been deleted.
  [[ -n $(journalctl --until 2026-12-27 --no-pager -q -n 1) ]] ||
    fail "The oldest entry in the journal on gull is now from $(date -u -d "@$(journalctl --no-pager -q -o short-unix | awk '{ print int($1); exit }')" '+%-d %B %Y'). The entries from December were deleted, and they were the original of your evidence. If you reload the page, gull starts again with the complete journal."
}

check_evidence() {
  local lines address gone='' left=''
  look evidence_journal
  # "1798949568.123456 gull sshd-session[1325]: Accepted password for ..."
  lines=$(journalctl -u ssh --until 2027-01-05 --no-pager -q -o short-unix)
  address=$(sed -nE 's/.*: Accepted .* from ([0-9.]+) port .*/\1/p' <<< "$lines" | head -n 1)
  tell ADDRESS "$address"
  tell LOGINS "$(sed -nE 's/^.*: Accepted .* port ([0-9]+).*/\1/p' <<< "$lines")"
  tell FAILED "$(sed -nE "s/^.*: Failed password for .* from $address port ([0-9]+).*/\1/p" <<< "$lines" | sort -u)"
  # Which of the five things have changed since the beginning? The learner's report has to mention those.
  grep -qsF "$OLD" /root/.ssh/authorized_keys && left+=' old' || gone+=' old'
  grep -qsF "$FOREIGN" /home/pat/.ssh/authorized_keys && left+=' foreign' || gone+=' foreign'
  [[ -n $(ss -Htln 'sport = 9100') ]] || gone+=' port'
  sudo -ll -U tomas 2> /dev/null | grep -q '/less ' || gone+=' tomas'
  [[ $(mode /usr/local/bin/disk-report 2> /dev/null) == 777 ]] || gone+=' script'
  tell GONE "$gone"
  tell LEFT "$left"
  tell ON_GULL "$(find "$HOME_L/incident" "$HOME_L/hardening.md" -maxdepth 0 2> /dev/null | sed 's|.*/||' | paste -sd ' ')"
}

# on: desk
FOREIGN='AAAAC3NzaC1lZDI1NTE5AAAAICvW894Oi4n1jRloKEIJAB9ZxwH1jnZJCfOdaUe0+DiF'
OLD='AAAAC3NzaC1lZDI1NTE5AAAAIC79D97EkTsBMQG3SWPzPtk4yHP28EsE4wTDEKEzqdvy'
ACCOUNT_FILE=$HOME_L/hardening.md

# Everything that the learner has saved on desk, one file after the other and unpacked. The files of the shell and of ssh are
# left out.
contents() {
  local file
  while IFS= read -r -d '' file; do
    case $(head -c 4 "$file" | od -An -tx1 | tr -d ' \n') in
      1f8b*) gzip -dc "$file" ;;
      fd377a58) xz -dc "$file" ;;
      *) cat "$file" ;;
    esac
    echo
  done < <(find "$HOME_L" -xdev \( -name .ssh -o -name .cache -o -name .local -o -name '.bash*' \) -prune -o -type f -size -40M -print0) 2> /dev/null
}

evidence_log() {
  local port missing=0 found total
  stage "desk has a copy of the SSH journal from 27 December to 4 January"
  for port in $LOGINS; do grep -qaE "Accepted [a-z]+ for [^ ]+ from $ADDRESS port $port " "$1" || missing=$((missing + 1)); done
  total=$(wc -w <<< "$FAILED")
  found=$(grep -aoE "Failed password for .* from $ADDRESS port [0-9]+" "$1" | grep -oE '[0-9]+$' | sort -u | grep -cxFf <(tr ' ' '\n' <<< "$FAILED"))
  if ((missing > 0 && found == 0)); then
    [[ " $ON_GULL " != *' incident '* ]] || fail "There is a directory \`incident\` on gull, but there is no copy of the journal on desk. The attacker was logged in to gull, so evidence that is only stored there can be changed or deleted."
    fail "There is no copy of the journal on desk yet. The attacker was logged in to gull, so evidence that is only stored there can be changed or deleted."
  fi
  ((missing == 0)) || fail "The copy on desk contains failed logins, but it does not contain both of the successful logins of the attacker, on 3 and on 4 January."
  ((found == total)) || fail "The copy on desk contains the successful logins, but some of the failed logins are missing. gull has failed logins from $total connections, and $((total - found)) of them are not in your copy."
}

evidence_keys() {
  local blob name missing=() lost=''
  stage "desk has a copy of both unknown keys"
  for name in foreign old; do
    [[ $name == foreign ]] && blob=$FOREIGN || blob=$OLD
    if grep -qaF "$blob" "$1"; then
      grep -aF "$blob" "$1" | grep -qE 'root@localhost|backup@old-server' || note "One of the keys on desk has no comment. The comment is the last word of the line on gull. It is part of the evidence too, so copy the whole line."
      continue
    fi
    [[ $name == foreign ]] && missing+=("the key from pat's account") || missing+=("the key from root's account")
    [[ " $GONE " != *" $name "* ]] || lost=" The key was already deleted on gull, so there is no copy left. If you reload the page, gull starts again with the key in its place."
  done
  ((${#missing[@]} == 0)) || fail "There is no copy on desk of $(printf '%s, ' "${missing[@]}" | sed 's/, $//; s/, / and of /').$lost"
}

account_areas() {
  local area pattern missing=()
  stage "The report \`~/hardening.md\` on desk covers the network, the logins and the rights"
  if [[ ! -s $ACCOUNT_FILE ]]; then
    [[ " $ON_GULL " != *' hardening.md '* ]] || fail "There is a file \`hardening.md\` on gull, but it should be in your home directory on desk. If gull breaks down, a report on gull is lost too."
    fail "The file \`~/hardening.md\` on desk does not exist yet, or it is empty."
  fi
  for area in 'network|firewall|nftables|\bports?\b' 'log-?ins?\b|ssh|password' 'rights|sudo|root'; do
    grep -qiE "$area" "$ACCOUNT_FILE" || case $area in network*) missing+=("the network") ;; log*) missing+=("the logins") ;; *) missing+=("the rights") ;; esac
  done
  ((${#missing[@]} == 0)) || fail "The report does not say anything about $(printf '%s, ' "${missing[@]}" | sed 's/, $//; s/\(.*\), /\1 and /')."
}

account_changes() {
  local thing pattern name words missing=() short=()
  stage "The report names every change and gives a reason"
  for thing in $GONE; do
    case $thing in
      port) pattern='9100|http\.server|python' name="the program on port 9100" ;;
      foreign) pattern='root@localhost|\bpat\b' name="the key in pat's account" ;;
      old) pattern='old-server|backup@' name="the key \`backup@old-server\`" ;;
      tomas) pattern='\bless\b|tomas.*(sudo|rule|log)|(sudo|rule).*tomas' name="the rule for tomas" ;;
      script) pattern='disk-report' name="\`disk-report\`" ;;
    esac
    # The line and the one after it, because some people write the reason below.
    words=$(grep -iE -A 1 "$pattern" "$ACCOUNT_FILE" | wc -w)
    if ((words == 0)); then missing+=("$name"); elif ((words < 6)); then short+=("$name"); fi
  done
  ((${#missing[@]} == 0)) || fail "You have changed something on gull that the report does not mention: $(printf '%s, ' "${missing[@]}" | sed 's/, $//; s/\(.*\), /\1 and /')."
  ((${#short[@]} == 0)) || fail "The report mentions $(printf '%s, ' "${short[@]}" | sed 's/, $//; s/\(.*\), /\1 and /'), but it does not say why you made the change. The next administrator can see on gull what was changed, but the reason is written only in your report."
}

check_evidence() {
  local all
  all=$(mktemp) && trap 'rm -f "$all"' EXIT
  contents > "$all"
  look evidence_log "$all"
  look evidence_keys "$all"
  look account_areas
  [[ ! -s $ACCOUNT_FILE ]] || look account_changes
  true
}
