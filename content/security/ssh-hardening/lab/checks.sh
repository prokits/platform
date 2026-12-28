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
      echo " \`${path##*/}\` says yes in line $line, and is read before \`$(cut -d ' ' -f 1 <<< "$no" | sed 's|.*/||')\`, which says no. The first value counts."
      return
    fi
    echo " \`${path##*/}\` says yes, in line $line."
  fi
  # A `no` that sshd has passed over, because of a Match above it or because it does not read the file.
  while IFS=: read -r path line _; do
    if [[ $path != *.conf && $path != */sshd_config ]]; then
      echo " There is a \`no\` in \`$path\`, and \`sshd\` reads only files there whose names end in \`.conf\`."
      return
    fi
    no=$(head -n "$line" "$path" | grep -iE '^[[:space:]]*match[[:space:]]' | tail -n 1 | xargs)
    [[ -z $no || ${no,,} == 'match all' ]] || { echo " The \`no\` in \`${path##*/}\` stands below \`$no\`, and counts for nobody else."; return; }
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

  stage "gull: \`sshd\` can read its settings"
  if ! settings=$(sshd -T 2> /dev/null); then
    error=$(sshd -t 2>&1 | head -n 1 | tr -d '\r' | cut -c 1-200)
    fail "\`sshd\` does not take its settings: \`$error\`$([[ $(systemctl is-active ssh) == active ]] && echo " The one that runs goes on with what it read before. After a restart there would be none.")"
  fi

  away
  trap away EXIT
  { build && copy 22; } || fail "The check could not start a second \`sshd\` to try your settings in. $(grep -m 1 -iE 'error|bad|cannot' $COPY/log.22 2> /dev/null | cut -c 1-160)"

  # You first. Then an account that no setting names, as if it had been made tomorrow, and from the stranger's address.
  try "$L" "$L"
  mine=${#listed[@]} learner_why=$why learner_takes=$takes listed=()
  try backup "whoever comes from 10.20.0.66" 10.20.0.66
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

  stage "gull: with your settings \`sshd\` asks nobody for a password"
  if ((${#asked[@]})); then
    if [[ ${doors[0]} != *password* ]]; then
      fail "\`sshd\` no longer offers \`password\`, but it offers \`keyboard-interactive\`. There PAM asks for the same password.$(blame KbdInteractiveAuthentication)"
    fi
    if [[ -n $match ]] && ((${#asked[@]} < 2 + $(wc -w <<< "$people"))); then
      fail "\`sshd\` still takes a password from $(printf '%s\n' "${asked[@]}" | ticks | sed -E 's/`(whoever[^`]*)`/\1/'). A \`Match\` in its settings makes the exception."
    fi
    value=$(blame PasswordAuthentication)
    fail "\`sshd\` still takes passwords.${value:- Nothing in its settings says no.}"
  fi

  stage "gull: with your settings only you may log in"
  if ((mine == 0)); then
    case $learner_why in
      *AllowGroups)
        value=$(while read -r group; do getent group "$group" > /dev/null || echo "$group"; done < <(of allowgroups) | head -n 1)
        [[ -z $value || $value == *[*?]* ]] ||
          fail "The settings let in the members of \`$value\`, and gull has no such group. From desk nobody gets in any more, you included. A session that is open goes on, and hides it."
        fail "The settings let in the members of $(of allowgroups | ticks), and you are not one of them. At your next login from desk gull turns you away. A session that is open goes on, and hides it." ;;
      *AllowUsers) fail "\`AllowUsers\` names $(of allowusers | ticks), and not you. At your next login from desk gull turns you away." ;;
      ?*) fail "At your next login from desk gull turns you away. \`sshd\` says: not allowed because $learner_why." ;;
      *) fail "At your next login from desk gull turns you away, whatever key you have. \`sshd\` would take: \`$learner_takes\`." ;;
    esac
  fi
  id -nG "$L" | grep -qw sudo ||
    fail "You may log in, but you are no longer in the group \`sudo\`: your groups are now $(id -nG "$L" | tr ' ' '\n' | ticks). In a new session nobody can become root on gull any more."
  if [[ -n $someone ]]; then
    if ((${#listed[@]} == 0)); then
      fail "Your settings say who may not log in, and everybody else may. Whoever gets an account on gull tomorrow is let in at once: tried in a copy, with an account that they do not name."
    fi
    fail "With a key in their \`authorized_keys\`, $(printf '%s\n' "${listed[@]}" | ticks) get past your settings as well: tried in a copy. Nothing in them says who may."
  fi
  for user in "${listed[@]}"; do
    [[ $user != root ]] || fail "root can log in, with a key: tried in a copy of your settings."
    value=$(id -nG "$user" | tr ' ' '\n' | grep -m 1 -xFf <(of allowgroups))
    value=${value:+, as a member of \`$value\`}
    [[ $user != pat ]] || fail "Your settings let \`pat\` in too${value:-, by name}. What becomes of pat's account is another question: on the day when somebody opens it again, pat is back."
    fail "Your settings let \`$user\` in too${value:-, by name}. It is to be you alone."
  done

  stage "gull: pat's account is closed, whatever the settings of \`sshd\` say"
  if id pat > /dev/null 2>&1; then
    : > $COPY/empty
    copy 2222 -f $COPY/empty -o UsePAM=yes -o PasswordAuthentication=no -o KbdInteractiveAuthentication=no ||
      fail "The check could not start a second \`sshd\` to try pat's account. Try again."
    knock pat 10.20.0.3 2222
    # What the settings say about pat by name does not depend on who is on the list.
    value=$(grep -xE 'denyusers pat|denygroups pat' <<< "$settings")
    if got_past && [[ $heard != *'has expired'* ]] && ! [[ -n $value && $(passwd -S pat | cut -d ' ' -f 2) == L ]]; then
      line=$(getent shadow pat | cut -d : -f 8)
      [[ -z $line ]] || fail "pat's account has an end, on $(date -u -d "@$((line * 86400))" '+%-d %B %Y'). Until then it is open."
      value="The password is locked, and"
      [[ $(passwd -S pat | cut -d ' ' -f 2) == L ]] || value="The password still works in \`su\`, and"
      if [[ $heard == *'not available'* ]]; then
        fail "$value whoever has a key gets no shell, but a tunnel through gull all the same. pat's jobs run on, too. Only your list in the settings of \`sshd\` holds a key back now: tried in a copy without it."
      fi
      fail "$value a key still opens the account. Only your list in the settings of \`sshd\` holds it back now: tried in a copy without it."
    fi
  fi

  stage "gull: the \`sshd\` that runs has read these settings"
  value=$(systemctl is-active ssh)
  [[ $value == active ]] || fail "\`ssh.service\` is \`$value\`. Nobody can log in over the network."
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
    [[ $heard != *password* && $heard != *keyboard* ]] || value="takes passwords"
    journalctl -q -u ssh --since "@$line" -g "^User ${user:-root} from .* not allowed because" -o cat | grep -q . || value+="${value:+ and }does not know who may log in"
    [[ -z $value ]] ||
      fail "The files are right. But the \`sshd\` that runs read them last at $(date -d "@$(stat -c %Y /run/sshd.pid)" +%T), and \`${path##*/}\` is from $(date -d "@$(stat -Lc %Z "$path")" +%T). It still $value."
  fi

  # For the end.
  value=$(of permitrootlogin)
  [[ $value == no ]] || note "root is kept out by your list alone. By \`PermitRootLogin\`, which is \`$value\`, a key would be enough."
  if ! id pat > /dev/null 2>&1; then
    value=$(find /home /srv /var/spool /var/mail /var/tmp /tmp -xdev -nouser -prune 2> /dev/null | head -n 5)
    [[ -z $value ]] || note "pat's account is gone, and this is left of it: $(ticks <<< "$value"). It belongs to a number now, and the next new account may get that number."
  elif value=$(pgrep -u pat -f 'sshd-session' | head -n 1) && [[ -n $value ]]; then
    note "A session of pat's is still open, process $value. Closing an account does not end it."
  fi
}

# on: desk
check_hardening() {
  local out said

  # Hung up before the login: too many failures from desk in a short time.
  stage "desk: your key lets you in"
  key_opens || fail "Your key has a passphrase, and no agent of yours holds it. This check cannot type, so it cannot log in. No agent outlives a reload of the page."
  out=$(log_in gull 'echo "$(id -un) on $(hostname)"' 2>&1)
  if [[ $out != *"$L on gull"* ]]; then
    said=$(grep -v '^kex_exchange_identification' <<< "$out" | tail -n 1 | tr -d '\r')
    [[ $out != *'Connection reset'* && $out != *'Connection closed by'* && $out != *kex_exchange* ]] ||
      fail "gull hangs up on desk before the login. After several failed logins in a short time it does that to everybody from the same address, for 15 to 20 seconds. Then check again."
    [[ $out != *'timed out'* ]] || fail "desk knocks at port 22 of gull and hears nothing. That is the firewall, and not \`sshd\`."
    [[ $out != *'has expired'* ]] || fail "Your own account on gull has expired: \`$said\`"
    fail "gull does not let you in with your key: \`$said\` Its journal says why."
  fi

  stage "desk: the password of 3 January is not asked for"
  # The login of that night once more, from desk.
  out=$(as "$L" env SSH_AUTH_SOCK= timeout 20 sshpass -p sunshine1 ssh -F /dev/null -o PubkeyAuthentication=no -o StrictHostKeyChecking=no \
    -o UserKnownHostsFile=/dev/null -o NumberOfPasswordPrompts=1 -o ConnectTimeout=8 pat@10.20.0.2 'echo is in' 2>&1 < /dev/null | tr -d '\r')
  [[ $out != *'is in'* ]] || fail "desk has logged in as pat, with the password that was guessed on 3 January."
  said=$(grep -o -m 1 'Permission denied (.*)' <<< "$out")
  [[ $said != *password* && $said != *keyboard* && $out != *'has expired'* ]] ||
    fail "gull still asks for a password${said:+: \`$said\`}."
}
