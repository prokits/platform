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
      tell OPEN "\`$path\` belongs to $user, and not to learner. So sshd does not use the keys in it. Change the owner with \`sudo chown learner:learner\`."
    elif ((8#$mode & 2)) || { ((8#$mode & 8#20)) && [[ $group != "$L" ]]; }; then
      tell OPEN "\`$path\` has the mode $mode, so other users can write to it. They could add their own keys, and for this reason sshd does not use the file \`authorized_keys\` at all. Remove the permission with \`chmod go-w\`."
    else continue; fi
    break
  done
}

# on: desk
check_key() {
  local config=$HOME_L/.ssh/config settings plain key='' sum='' file value line sock='' mode user

  # What ssh would do for `ssh gull`, and what it does without a config.
  if ! settings=$(as "$L" ssh -G gull 2> /dev/null); then
    stage "desk: \`~/.ssh/config\` has no mistakes"
    fail "\`ssh\` on desk cannot read its settings. It says: \`$(as "$L" ssh -T -G gull 2>&1 | head -n 1)\`. Correct this line in \`~/.ssh/config\`."
  fi
  plain=$(as "$L" ssh -F /dev/null -G gull 2> /dev/null)
  of() { awk -v what="$1" '$1 == what { sub(/^[^ ]+ /, ""); print }' <<< "$2"; }

  stage "desk: your private key has a passphrase"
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
      fail "The entry for \`gull\` in \`~/.ssh/config\` uses the key \`$file\`, but this file does not exist on desk. Correct the name after \`IdentityFile\`."
    ! compgen -G '/root/.ssh/id_*' > /dev/null ||
      fail "On desk, there is a key in \`/root/.ssh\`, but none in your own directory \`~/.ssh\`. You have probably created it with \`sudo\`. Run \`ssh-keygen\` again without \`sudo\`, because \`ssh\` looks for the key of the user who runs it."
    [[ -z $PRIVATE ]] ||
      fail "There is no private key on desk. But there is one on gull, in \`${PRIVATE#* }\`. The private key has to be on the computer from which you log in. Delete the one on gull, and create a key pair on desk."
    fail "There is no private key in \`~/.ssh\` on desk yet. Create a key pair there with \`ssh-keygen\`, as in the first step of this lesson."
  fi
  read -r mode user <<< "$(stat -c '%a %U' "$key")"
  [[ $user == "$L" ]] || fail "On desk, the file \`$key\` belongs to $user, so \`ssh\` cannot read it when you run it as learner. Change the owner with \`sudo chown learner:learner\`."
  ((!(8#$mode & 8#77))) || fail "On desk, the file \`$key\` has the mode $mode, so other users have access to your private key. \`ssh\` does not use such a key. Change the mode back to 600."
  if value=$(ssh-keygen -y -P '' -f "$key" 2>&1); then
    fail "Your private key \`$key\` has no passphrase. Everybody who gets a copy of this file can log in to gull. Add a passphrase with \`ssh-keygen -p\`."
  fi
  [[ $value == *"incorrect passphrase"* ]] || fail "On desk, the file \`$key\` does not contain a private key that \`ssh\` can read. Perhaps it is damaged, or it is another kind of file. Create a new key pair, and copy its public key to gull again."

  stage "gull: your private key is not there"
  line=$(awk -v sum="$sum" '$1 == sum { print $2; exit }' <<< "$PRIVATE")
  [[ -z $line ]] ||
    fail "Your private key is also on gull, in \`$line\`. It should never leave desk, because root on gull can copy it. Remove it from this file, or delete the file. gull only needs the public key, from the file that ends in \`.pub\`."

  stage "gull: \`authorized_keys\` contains your public key"
  if [[ $'\n'$MAY$'\n' != *$'\n'"$sum"$'\n'* ]]; then
    [[ -n ${ENTRIES//[[:space:]]/} ]] || fail "On gull, the file \`~/.ssh/authorized_keys\` does not exist or is empty, so gull does not accept any key. Run \`ssh-copy-id gull\` on desk."
    value=$(awk '{ print $2; exit }' "$key.pub" 2> /dev/null)
    [[ -z $value || ${ENTRIES//[[:space:]]/} != *"$value"* ]] ||
      fail "Your public key is in \`authorized_keys\` on gull, but there is a line break in the middle of it. A key has to be on one single line. Delete these lines, and run \`ssh-copy-id gull\` on desk."
    [[ ${#value} -lt 45 || ${ENTRIES//[[:space:]]/} != *"${value:0:45}"* ]] ||
      fail "On gull, \`authorized_keys\` contains only the beginning of your public key, and the end is missing. Delete this line, and run \`ssh-copy-id gull\` on desk."
    fail "The keys in \`authorized_keys\` on gull do not match the key that desk uses, \`${key/#$HOME_L/\~}\`. If you have created a new key pair, copy its public key to gull too, with \`ssh-copy-id gull\`."
  fi

  stage "gull: other users cannot change \`authorized_keys\`"
  [[ -z $OPEN ]] || fail "On gull, $OPEN"

  stage "desk: \`~/.ssh/config\` contains an entry for gull"
  # Does ssh do anything for gull that it would not do for another name?
  value=$(as "$L" ssh -G no-such-name 2> /dev/null | sed 's/no-such-name/gull/g')
  if [[ $(grep -v ^controlpath <<< "$settings") == "$(grep -v ^controlpath <<< "$value")" ]]; then
    [[ -s $config ]] || fail "The file \`~/.ssh/config\` does not exist on desk yet, or it is empty. Write an entry for \`gull\` into it."
    value=$(awk 'tolower($1) == "host" { $1 = ""; print }' "$config" | xargs)
    fail "The file \`~/.ssh/config\` on desk has no entry that begins with \`Host gull\`. It contains entries for these names: \`${value:-none}\`. The name after \`Host\` has to be the one that you type after \`ssh\`."
  fi
  [[ $(of identityfile "$settings") != "$(of identityfile "$plain")" ]] || fail "The entry for \`gull\` in \`~/.ssh/config\` does not say which key \`ssh\` should use. Add a line that begins with \`IdentityFile\`."
  value=$(of user "$settings")
  [[ $value == "$L" ]] || fail "With your settings, \`ssh gull\` uses the user name $value, and not learner. Look for \`User\` in \`~/.ssh/config\`. If there are several values, \`ssh\` uses the first one."
  value=$(of hostname "$settings")
  line=$(as "$L" getent ahostsv4 "$value" | awk 'NR == 1 { print $1 }')
  [[ $line == 10.20.0.2 ]] || fail "With your settings, \`ssh gull\` connects to the name \`$value\`. desk finds ${line:-no address} for this name, but gull has the address 10.20.0.2. The value after \`HostName\` should be \`gull.station.internal\`."

  stage "desk: an agent has your key"
  value=
  while read -r file; do
    [[ $(stat -c %U "$file" 2> /dev/null) == "$L" ]] || continue
    value=$(as "$L" env SSH_AUTH_SOCK="$file" ssh-add -l 2>&1)
    [[ $value != *"$sum"* ]] || { sock=$file; break; }
  done < <(ss -xlpH | awk '/"ssh-agent"/ { print $5 }')
  if [[ -z $sock ]]; then
    [[ -n $value ]] || fail "No SSH agent is running on desk. (An agent also ends when you reload this page.) Start one with \`eval \$(ssh-agent)\`, and then run \`ssh-add\`."
    fail "An agent is running on desk, but it does not have your key. \`ssh-add -l\` says: \`$(head -n 1 <<< "$value")\` Add the key with \`ssh-add\`."
  fi

  stage "\`ssh gull\` logs in without a question"
  # With a connection of its own: a shared one that is still open would let anybody through it, whatever the keys say.
  value=$(as "$L" env SSH_AUTH_SOCK="$sock" timeout 20 ssh -o BatchMode=yes -o ControlMaster=no -o ControlPath=none \
    -o ClearAllForwardings=yes -o ConnectTimeout=8 gull 'echo "$(id -un) on $(hostname)"' 2>&1 < /dev/null)
  case $value in
    *"learner on gull"*) ;;
    *"Host key verification failed"*)
      fail "desk has no host key for the name \`$(of hostname "$settings")\` yet, so \`ssh\` still asks about it. Run \`ssh gull\` once on desk, and answer the question with \`yes\`." ;;
    *"Permission denied"*) fail "gull does not accept your key, although it is in \`authorized_keys\`. Look for the reason in the journal of gull with \`sudo journalctl -u ssh -n 5\`." ;;
    *) fail "The login from desk to gull does not work. \`ssh\` says: \`$(tail -n 1 <<< "$value")\`" ;;
  esac
}
