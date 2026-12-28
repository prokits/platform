# gull only tells what lies in learner's home directory there. All stages are on desk, in the order in which one does the
# work, and the login at the end is one as learner, with learner's agent.
check_key() {
  local dir=$HOME_L/.ssh path mode user group

  tell ENTRIES "$(cat "$dir/authorized_keys" 2> /dev/null)"
  # The checksums of the keys in it, as `ssh-keygen -l` prints them: SHA256:...
  tell MAY "$(ssh-keygen -l -f "$dir/authorized_keys" 2> /dev/null | awk '{ print $2 }')"
  # Private halves on gull: the checksum of each, and its file.
  tell PRIVATE "$(find "$HOME_L" -maxdepth 2 -type f -size -20k -exec grep -ls -e '-----BEGIN .*PRIVATE KEY-----' {} + |
    while read -r path; do echo "$(ssh-keygen -l -f "$path" 2> /dev/null | awk '{ print $2; exit }') $path"; done)"

  # What sshd looks at before it trusts the file. A group that is learner's own is nobody else, says Debian's sshd.
  for path in "$HOME_L" "$dir" "$dir/authorized_keys"; do
    [[ -e $path ]] || continue
    read -r mode user group <<< "$(stat -c '%a %U %G' "$path")"
    if [[ $user != "$L" ]]; then
      tell OPEN "\`$path\` belongs to $user, and not to learner."
    elif ((8#$mode & 2)) || { ((8#$mode & 8#20)) && [[ $group != "$L" ]]; }; then
      tell OPEN "\`$path\` has the mode $mode. Whoever can write there can let anybody in, so sshd does not read the keys."
    else continue; fi
    break
  done
}

# on: desk
check_key() {
  local config=$HOME_L/.ssh/config settings plain key='' sum='' file value line sock='' mode user

  # What ssh would do for `ssh gull`, and what it does without a config.
  if ! settings=$(as "$L" ssh -G gull 2> /dev/null); then
    stage "desk: \`ssh\` can read its settings"
    fail "\`ssh\` on desk refuses its settings: \`$(as "$L" ssh -T -G gull 2>&1 | head -n 1)\`."
  fi
  plain=$(as "$L" ssh -F /dev/null -G gull 2> /dev/null)
  of() { awk -v what="$1" '$1 == what { sub(/^[^ ]+ /, ""); print }' <<< "$2"; }

  stage "desk: a private key with a passphrase"
  # Of the files that ssh would try, the first that exists, or better one that gull knows.
  while read -r file; do
    file=${file/#\~/$HOME_L}; file=${file/#%d/$HOME_L}
    [[ -f $file ]] || continue
    value=$(ssh-keygen -l -f "$file" 2> /dev/null | awk '{ print $2 }')
    if [[ -n $value && $'\n'$MAY$'\n' == *$'\n'"$value"$'\n'* ]]; then key=$file sum=$value; break; fi
    [[ -n $key ]] || key=$file sum=$value
  done < <(of identityfile "$settings")
  if [[ -z $key ]]; then
    file=$(of identityfile "$settings" | head -n 1)
    [[ $(of identityfile "$settings") == "$(of identityfile "$plain")" ]] ||
      fail "For \`gull\`, \`~/.ssh/config\` names the key \`$file\`, and desk has no such file."
    ! compgen -G '/root/.ssh/id_*' > /dev/null ||
      fail "On desk, root has a key in \`/root/.ssh\`, and learner has none. \`ssh\` looks in the home directory of whoever runs it."
    [[ -z $PRIVATE ]] ||
      fail "desk has no private key. There is one on gull, in \`${PRIVATE#* }\`. It belongs on the computer that you log in from."
    fail "desk has no private key in \`~/.ssh\`."
  fi
  read -r mode user <<< "$(stat -c '%a %U' "$key")"
  [[ $user == "$L" ]] || fail "\`$key\` belongs to $user. \`ssh\` runs as learner and may not read it."
  ((!(8#$mode & 8#77))) || fail "\`$key\` has the mode $mode. Others on desk can get at it, so \`ssh\` ignores it."
  if value=$(ssh-keygen -y -P '' -f "$key" 2>&1); then
    fail "\`$key\` opens without a passphrase. Whoever gets hold of a copy can log in to gull."
  fi
  [[ $value == *"incorrect passphrase"* ]] || fail "\`$key\` is no private key that \`ssh\` can read."

  stage "gull: the private half is not there"
  line=$(awk -v sum="$sum" '$1 == sum { print $2; exit }' <<< "$PRIVATE")
  [[ -z $line ]] ||
    fail "The private half lies on gull too, in \`$line\`. root on gull can copy it, and only the passphrase is left to guard it."

  stage "gull: \`authorized_keys\` has the public half"
  if [[ $'\n'$MAY$'\n' != *$'\n'"$sum"$'\n'* ]]; then
    [[ -n ${ENTRIES//[[:space:]]/} ]] || fail "On gull, learner has no \`~/.ssh/authorized_keys\`, or an empty one. No key opens this account."
    value=$(awk '{ print $2; exit }' "$key.pub" 2> /dev/null)
    [[ -z $value || ${ENTRIES//[[:space:]]/} != *"$value"* ]] ||
      fail "The public half is in \`authorized_keys\` on gull, but there is a line break in it. sshd reads line by line, and none of them is a whole key."
    [[ ${#value} -lt 45 || ${ENTRIES//[[:space:]]/} != *"${value:0:45}"* ]] ||
      fail "\`authorized_keys\` on gull has the beginning of your public half, and the end is missing."
    fail "None of the keys in \`authorized_keys\` on gull is the one that desk uses, \`${key/#$HOME_L/\~}\`."
  fi

  stage "gull: nobody else can change who may log in"
  [[ -z $OPEN ]] || fail "On gull, $OPEN"

  stage "desk: \`~/.ssh/config\` has an entry for gull"
  # Does ssh do anything for gull that it would not do for another name?
  value=$(as "$L" ssh -G no-such-name 2> /dev/null | sed 's/no-such-name/gull/g')
  if [[ $(grep -v ^controlpath <<< "$settings") == "$(grep -v ^controlpath <<< "$value")" ]]; then
    [[ -s $config ]] || fail "learner on desk has no \`~/.ssh/config\`."
    value=$(awk 'tolower($1) == "host" { $1 = ""; print }' "$config" | xargs)
    fail "\`ssh gull\` gets no setting of its own from \`~/.ssh/config\`. The entries there are for \`${value:-nobody}\`."
  fi
  [[ $(of identityfile "$settings") != "$(of identityfile "$plain")" ]] || fail "The entry for \`gull\` does not say which key to use."
  value=$(of user "$settings")
  [[ $value == "$L" ]] || fail "\`ssh gull\` logs in as $value. A value that stands further up in the file comes first."
  value=$(of hostname "$settings")
  line=$(as "$L" getent ahostsv4 "$value" | awk 'NR == 1 { print $1 }')
  [[ $line == 10.20.0.2 ]] || fail "\`ssh gull\` goes to \`$value\`, and desk finds ${line:-no address} for that name. gull is at 10.20.0.2."

  stage "desk: an agent holds the key"
  value=
  while read -r file; do
    [[ $(stat -c %U "$file" 2> /dev/null) == "$L" ]] || continue
    value=$(as "$L" env SSH_AUTH_SOCK="$file" ssh-add -l 2>&1)
    [[ $value != *"$sum"* ]] || { sock=$file; break; }
  done < <(ss -xlpH | awk '/"ssh-agent"/ { print $5 }')
  if [[ -z $sock ]]; then
    [[ -n $value ]] || fail "No agent of yours runs on desk. None outlives a reload of the page."
    fail "An agent runs on desk, but it does not hold this key. It says: \`$(head -n 1 <<< "$value")\`"
  fi

  stage "\`ssh gull\` logs in without a question"
  # With a connection of its own: a shared one that is still open would let anybody through it, whatever the keys say.
  value=$(as "$L" env SSH_AUTH_SOCK="$sock" timeout 20 ssh -o BatchMode=yes -o ControlMaster=no -o ControlPath=none \
    -o ClearAllForwardings=yes -o ConnectTimeout=8 gull 'echo "$(id -un) on $(hostname)"' 2>&1 < /dev/null)
  case $value in
    *"learner on gull"*) ;;
    *"Host key verification failed"*)
      fail "desk does not know the host key of \`$(of hostname "$settings")\` yet. \`ssh\` wants to ask about it, and in this check nobody answers." ;;
    *"Permission denied"*) fail "gull does not let the key in, although it is in \`authorized_keys\`. gull's journal says why." ;;
    *) fail "The login does not work. \`ssh\` says: \`$(tail -n 1 <<< "$value")\`" ;;
  esac
}
