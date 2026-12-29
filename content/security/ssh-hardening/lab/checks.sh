# gull comes first, and there the settings are tried in a copy: an sshd of the check's own, with gull's files, in a small network
# beside gull's. A key made for this minute opens every account there, so the copy shows who the settings let in and whom they
# turn away. Nobody's authorized_keys is touched, and the copy counts no failures, so that desk is not shut out by the check.
# After that the sshd that really runs is asked, and at the end desk logs in.

# The file whose value won on the starting machine. It has the same name after the learner has removed or changed it.
answer_overruled() {
  local line path
  line=$(sshd -ddd -T 2>&1 | tr -d '\r' | grep -iE ':[0-9]+ setting PasswordAuthentication yes' | head -n 1)
  path=$(sed -nE 's/^debug3: ([^ ]+):[0-9]+ setting .*/\1/p' <<< "$line")
  path=${path:-/etc/ssh/sshd_config.d/10-image.conf}
  printf '%s\n' "${path##*/}" "$path" "${path#/etc/ssh/}"
}

COPY=/run/check-ssh
SETTINGS=(/etc/ssh/sshd_config /etc/ssh/sshd_config.d)

# "course-in" is gull, and "course-out" everybody else.
inside() { ip netns exec course-in "$@"; }
outside() { ip netns exec course-out "$@"; }
away() {
  { ip netns pids course-in; ip netns pids course-out; } 2> /dev/null | xargs -r kill
  ip netns del course-in; ip netns del course-out; ip link del course0
  rm -rf $COPY
} 2> /dev/null
build() {
  install -d -m 755 $COPY
  ip netns add course-in && ip netns add course-out && ip link add course0 type veth peer name eth0 netns course-out || return 1
  ip link set course0 netns course-in name eth0
  ip -n course-in addr add 10.20.0.2/24 dev eth0
  ip -n course-in link set lo up
  ip -n course-in link set eth0 up
  for address in 3 66; do ip -n course-out addr add 10.20.0.$address/24 dev eth0; done
  ip -n course-out link set eth0 up
  # A session in the copy is no session on gull, so systemd need not hear of it.
  cp -a /etc/pam.d $COPY/pam.d && sed -i '/pam_systemd/d' $COPY/pam.d/common-session
  ssh-keygen -q -t ed25519 -N '' -C check -f $COPY/key && install -m 644 $COPY/key.pub $COPY/keys
}

# copy PORT [OPTIONS]: start an sshd in there. Without -f it reads gull's own files.
copy() {
  local port=$1; shift
  inside unshare --mount bash -c 'mount --bind "$1/pam.d" /etc/pam.d && shift && exec /usr/sbin/sshd "$@"' - $COPY -D -e -p "$port" \
    -o ListenAddress=10.20.0.2 -o PidFile=none -o PerSourcePenalties=no -o AuthorizedKeysFile=$COPY/keys "$@" > "$COPY/log.$port" 2>&1 < /dev/null &
  for _ in {1..40}; do outside nc -z -w 1 10.20.0.2 "$port" 2> /dev/null && return 0; sleep 0.1; done
  return 1
}

# knock USER [ADDRESS] [PORT]: log in to a copy with the check's key. What the client hears is in $heard, what sshd would take in
# $takes, and why it turned the account away in $why.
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

ticks() { sed 's/.*/`&`/' | paste -sd , | sed 's/,/, /g'; }

# Why are passwords still allowed? sshd says itself which lines it has gone by.
blame() {
  local word=$1 lines yes no path
  lines=$(sshd -ddd -T 2>&1 | tr -d '\r' | sed -nE "s/^debug3: ([^ ]+):([0-9]+) setting $word (yes|no)$/\1 \2 \3/Ip")
  yes=$(head -n 1 <<< "$lines")
  if [[ $yes == *' yes' ]]; then
    read -r path line _ <<< "$yes"
    no=$(grep -m 1 ' no$' <<< "$lines")
    if [[ -n $no ]]; then
      echo " The file \`${path##*/}\` contains the value yes in line $line. The server reads it before \`$(cut -d ' ' -f 1 <<< "$no" | sed 's|.*/||')\`, which contains the value no, and it uses the first value. Give your file a name that comes first, for example \`00-station.conf\`."
      return
    fi
    echo " The file \`${path##*/}\` contains the value yes in line $line."
  fi
  # A `no` that sshd has passed over, because of a Match above it or because it does not read the file.
  while IFS=: read -r path line _; do
    if [[ $path != *.conf && $path != */sshd_config ]]; then
      echo " Your setting is in the file \`$path\`, but the server only reads files whose names end with \`.conf\`. Rename the file."
      return
    fi
    no=$(head -n "$line" "$path" | grep -iE '^[[:space:]]*match[[:space:]]' | tail -n 1 | xargs)
    [[ -z $no || ${no,,} == 'match all' ]] || { echo " In \`${path##*/}\`, your setting is below the line \`$no\`, so it only counts for this case. Move it above this line."; return; }
  done < <(grep -rniE "^[[:space:]]*$word[[:space:]=]+no\b" "${SETTINGS[@]}" 2> /dev/null)
}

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

# Try an account in the copy, and put it down if it is asked for a password, or if the settings let it past.
try() {
  knock "$1" "${@:3}"
  [[ $takes != *password* && $takes != *keyboard* ]] || { asked+=("$2"); doors+=("$takes"); }
  ! got_past || listed+=("$2")
}

check_hardening() {
  local settings error people user group value line path heard takes why match someone='' mine learner_why learner_takes
  local listed=() asked=() doors=()

  stage "gull: the settings of the SSH server are correct"
  if ! settings=$(sshd -T 2> /dev/null); then
    error=$(sshd -t 2>&1 | head -n 1 | tr -d '\r' | cut -c 1-200)
    fail "There is a mistake in the settings of the SSH server. \`sudo sshd -t\` says: \`$error\`$([[ $(systemctl is-active ssh) == active ]] && echo " The server is still running with its old settings, but it could not start again.")"
  fi

  away
  trap away EXIT
  { build && copy 22; } || fail "The check could not start a copy of the SSH server to test your settings. $(grep -m 1 -iE 'error|bad|cannot' $COPY/log.22 2> /dev/null | cut -c 1-160)"

  # You first. Then an account that no setting names, as if it had been made tomorrow, and from the stranger's address.
  try "$L" "$L"
  mine=${#listed[@]} learner_why=$why learner_takes=$takes listed=()
  try backup "everybody who connects from 10.20.0.66" 10.20.0.66
  ((${#listed[@]} == 0)) || someone=yes listed=()

  # Everybody else who could be meant: people, and the members of the groups. Without exceptions in the settings only those have
  # to be tried whom the list names. The others have been turned away with the account before.
  match=$(grep -rhiE '^[[:space:]]*match[[:space:]]' "${SETTINGS[@]}" 2> /dev/null | head -n 1)
  people=$({
    awk -F: '$3 == 0 || $3 >= 1000 && $3 < 60000 { print $1 }' /etc/passwd
    while read -r group; do getent group "$group" | cut -d : -f 4 | tr , '\n'; done < <(of allowgroups)
    of allowusers | sed 's/@.*//' | grep -xFf <(cut -d : -f 1 /etc/passwd)
  } | grep -vx "$L" | awk 'NF && !seen[$0]++' | head -n 8)
  for user in $people; do
    if [[ -n $someone$match ]] || named "$user"; then try "$user" "$user"; fi
  done

  stage "gull: nobody can log in with a password"
  if ((${#asked[@]})); then
    if [[ ${doors[0]} != *password* ]]; then
      fail "The server does not accept \`password\` any more, but it still accepts \`keyboard-interactive\`, which asks for the same password. Add the line \`KbdInteractiveAuthentication no\`.$(blame KbdInteractiveAuthentication)"
    fi
    if [[ -n $match ]] && ((${#asked[@]} < 2 + $(wc -w <<< "$people"))); then
      fail "The server still accepts a password from $(printf '%s\n' "${asked[@]}" | ticks | sed -E 's/`(everybody[^`]*)`/\1/'). The reason is a \`Match\` block in the settings. Remove it."
    fi
    value=$(blame PasswordAuthentication)
    fail "The server still accepts passwords.${value:- The line \`PasswordAuthentication no\` is missing in the settings.}"
  fi

  stage "gull: only your account is allowed to log in"
  if ((mine == 0)); then
    case $learner_why in
      *AllowGroups)
        value=$(while read -r group; do getent group "$group" > /dev/null || echo "$group"; done < <(of allowgroups) | head -n 1)
        [[ -z $value || $value == *[*?]* ]] ||
          fail "Your settings only allow the members of the group \`$value\`, but this group does not exist. So nobody can log in from desk any more, not even you. You do not notice this in a session that is already open. Create the group, or correct its name."
        fail "Your settings only allow the members of $(of allowgroups | ticks), but your account \`learner\` is not a member. So gull will refuse your next login from desk. You do not notice this in a session that is already open. Run \`sudo usermod -aG $(of allowgroups | head -n 1) learner\`." ;;
      *AllowUsers) fail "\`AllowUsers\` contains $(of allowusers | ticks), but not your account \`learner\`. So gull will refuse your next login from desk." ;;
      ?*) fail "gull will refuse your next login from desk. The server says: not allowed because $learner_why." ;;
      *) fail "gull will refuse your next login from desk, because it does not accept keys. It only accepts: \`$learner_takes\`. Check the setting \`PubkeyAuthentication\`." ;;
    esac
  fi
  id -nG "$L" | grep -qw sudo ||
    fail "You are allowed to log in, but your account is not in the group \`sudo\` any more. The option \`-a\` was probably missing in your \`usermod\` command. Your groups are now $(id -nG "$L" | tr ' ' '\n' | ticks). So nobody could become root in a new session. Run \`sudo usermod -aG sudo learner\` in the session that you still have open."
  if [[ -n $someone ]]; then
    if ((${#listed[@]} == 0)); then
      fail "Your settings contain a list of accounts that are forbidden, so every other account is allowed. If somebody creates a new account tomorrow, it can log in immediately. The check has tested this in a copy of the server. Use \`AllowGroups ssh-users\` instead."
    fi
    fail "Your settings do not say who is allowed to log in. If somebody adds a key to one of the accounts $(printf '%s\n' "${listed[@]}" | ticks), this account can log in too. The check has tested this in a copy of the server. Add the line \`AllowGroups ssh-users\`."
  fi
  for user in "${listed[@]}"; do
    [[ $user != root ]] || fail "root can still log in with a key. The check has tested this in a copy of the server. Add the line \`PermitRootLogin no\`."
    value=$(id -nG "$user" | tr ' ' '\n' | grep -m 1 -xFf <(of allowgroups))
    value=${value:+, because it is a member of the group \`$value\`}
    [[ $user != pat ]] || fail "Your settings also allow the account \`pat\`${value:-, because they contain its name}. The account is not needed any more, so remove it from the list."
    fail "Your settings also allow the account \`$user\`${value:-, because they contain its name}. At the moment, only \`learner\` should be allowed."
  done

  stage "gull: the account pat is closed"
  if id pat > /dev/null 2>&1; then
    : > $COPY/empty
    copy 2222 -f $COPY/empty -o UsePAM=yes -o PasswordAuthentication=no -o KbdInteractiveAuthentication=no ||
      fail "The check could not start a copy of the SSH server to test the account pat. Try again."
    knock pat 10.20.0.3 2222
    # What the settings say about pat by name does not depend on who is on the list.
    value=$(grep -xE 'denyusers pat|denygroups pat' <<< "$settings")
    if got_past && [[ $heard != *'has expired'* ]] && ! [[ -n $value && $(passwd -S pat | cut -d ' ' -f 2) == L ]]; then
      line=$(getent shadow pat | cut -d : -f 8)
      [[ -z $line ]] || fail "The account \`pat\` only expires on $(date -u -d "@$((line * 86400))" '+%-d %B %Y'), so it still works until then. Run \`sudo chage -E 0 pat\` to close it now."
      value="The password of \`pat\` is locked, but"
      [[ $(passwd -S pat | cut -d ' ' -f 2) == L ]] || value="The account \`pat\` still has a password that works with \`su\`, and"
      if [[ $heard == *'not available'* ]]; then
        fail "$value somebody with a key can still use a tunnel through gull, although they do not get a shell. The cron jobs of \`pat\` also continue. At the moment, only the list in your SSH settings stops them. Run \`sudo chage -E 0 pat\` to close the whole account."
      fi
      fail "$value a login with a key is still possible. At the moment, only the list in your SSH settings stops it. Run \`sudo chage -E 0 pat\` to close the whole account."
    fi
  fi

  stage "gull: the running SSH server uses your settings"
  value=$(systemctl is-active ssh)
  [[ $value == active ]] || fail "The SSH server is not running (\`$value\`), so nobody can log in through the network. Start it with \`sudo systemctl start ssh\`."
  # sshd writes its number anew each time it reads them. Has a file changed since?
  path=$(for path in "${SETTINGS[@]}" /etc/ssh/sshd_config.d/*.conf; do
    [[ -e $path ]] && awk -v a="$(stat -Lc %.Z "$path")" -v b="$(stat -c %.Y /run/sshd.pid)" 'BEGIN { exit !(a > b) }' && echo "$path"
  done | tail -n 1)
  if [[ -n $path ]]; then
    # Perhaps nothing that matters. So it is asked, as somebody who is not on the list.
    user=$(grep -vx root <<< "$people" | head -n 1)
    line=$(date +%s)
    heard=$(ssh -v -F /dev/null -o BatchMode=yes -o PubkeyAuthentication=no -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null "${user:-root}@10.20.0.2" true 2>&1 < /dev/null |
      sed -nE 's/^debug1: Authentications that can continue: //p' | head -n 1)
    value=
    [[ $heard != *password* && $heard != *keyboard* ]] || value="accepts passwords"
    journalctl -q -u ssh --since "@$line" -g "^User ${user:-root} from .* not allowed because" -o cat | grep -q . || value+="${value:+ and }does not know who is allowed to log in"
    [[ -z $value ]] ||
      fail "Your files are correct, but the running SSH server has not read them yet. It read its settings at $(date -d "@$(stat -c %Y /run/sshd.pid)" +%T), and you changed \`${path##*/}\` at $(date -d "@$(stat -Lc %Z "$path")" +%T). So it still $value. Run \`sudo systemctl reload ssh\`."
  fi

  # For the end.
  value=$(of permitrootlogin)
  [[ $value == no ]] || note "At the moment, only your list stops a login as root, because \`PermitRootLogin\` has the value \`$value\`. Add the line \`PermitRootLogin no\`, so that root stays locked out if somebody changes the list."
  if ! id pat > /dev/null 2>&1; then
    value=$(find /home /srv /var/spool /var/mail /var/tmp /tmp -xdev -nouser -prune 2> /dev/null | head -n 5)
    [[ -z $value ]] || note "You have deleted the account pat, but these files are still there: $(ticks <<< "$value"). They now belong to a number, and the next new account may get the same number."
  elif value=$(pgrep -u pat -f 'sshd-session' | head -n 1) && [[ -n $value ]]; then
    note "The account pat still has an open session, with the process $value. It does not end when you close the account. You can end it with \`sudo kill $value\`."
  fi
}

# on: desk
check_hardening() {
  local out said

  # Hung up before the login: too many failures from desk in a short time.
  stage "desk: you can log in with your key"
  key_opens || fail "Your key has a passphrase, and the check cannot type it. Run \`eval \$(ssh-agent)\` and \`ssh-add\` on desk, and then check again. You have to do this again after each reload of the page."
  out=$(log_in gull 'echo "$(id -un) on $(hostname)"' 2>&1)
  if [[ $out != *"$L on gull"* ]]; then
    said=$(grep -v '^kex_exchange_identification' <<< "$out" | tail -n 1 | tr -d '\r')
    [[ $out != *'Connection reset'* && $out != *'Connection closed by'* && $out != *kex_exchange* ]] ||
      fail "gull has closed the connection before the login. After several failed logins, it blocks the address of desk for 15 to 20 seconds. Wait for a moment, and check again."
    [[ $out != *'timed out'* ]] || fail "desk cannot reach port 22 of gull, because gull does not answer. This is a problem of the firewall, and not of the SSH server."
    [[ $out != *'has expired'* ]] || fail "Your own account on gull has expired. The message is: \`$said\` Run \`sudo chage -E -1 learner\` on gull."
    fail "gull does not accept your key. The message is: \`$said\` On gull, \`sudo journalctl -u ssh -n 5\` shows the reason."
  fi

  stage "desk: the old password of pat does not work any more"
  # The login of that night once more, from desk.
  out=$(as "$L" env SSH_AUTH_SOCK= timeout 20 sshpass -p sunshine1 ssh -F /dev/null -o PubkeyAuthentication=no -o StrictHostKeyChecking=no \
    -o UserKnownHostsFile=/dev/null -o NumberOfPasswordPrompts=1 -o ConnectTimeout=8 pat@10.20.0.2 'echo is in' 2>&1 < /dev/null | tr -d '\r')
  [[ $out != *'is in'* ]] || fail "The check has logged in as \`pat\` from desk, with the password that the attacker guessed on 3 January."
  said=$(grep -o -m 1 'Permission denied (.*)' <<< "$out")
  [[ $said != *password* && $said != *keyboard* && $out != *'has expired'* ]] ||
    fail "gull still accepts passwords.${said:+ The message is: \`$said\`}"
}
