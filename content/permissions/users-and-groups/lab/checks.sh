answer_primary() {
  id -gn pat
}

check_accounts() {
  local user entry uid home shell groups hash changed expires day file
  day=$(( $(date +%s) / 86400 ))

  stage "The new accounts exist"
  if ! getent passwd amara >/dev/null && ! getent passwd tomas >/dev/null; then
    fail "Neither \`amara\` nor \`tomas\` exists. Reloading keeps only your home directory. Accounts and groups have to be made again."
  fi
  for user in amara tomas; do
    getent passwd "$user" >/dev/null || fail "There is no account named \`$user\`."
  done

  stage "Each has a home and bash"
  for user in amara tomas; do
    entry=$(getent passwd "$user")
    IFS=: read -r _ _ uid _ _ home shell <<< "$entry"
    [[ -d $home ]] || fail "\`$user\` has a home address, \`$home\`, but no directory there."
    [[ $(stat -Lc %u "$home") == "$uid" ]] || fail "\`$home\` does not belong to \`$user\`."
    as "$user" test -x "$home" || fail "\`$user\` cannot enter \`$home\`."
    [[ $shell -ef /bin/bash ]] || fail "The login shell for \`$user\` is \`$shell\`, not bash."
  done

  stage "Both belong to devs"
  getent group devs >/dev/null || fail "There is no group named \`devs\`."
  for user in amara tomas; do
    groups=$(id -nG "$user")
    [[ " $groups " == *" devs "* ]] ||
      fail "\`$user\` belongs to \`$groups\`. The list lacks \`devs\`. Replacing the supplementary groups can remove an earlier membership."
  done

  stage "Two temporary passwords, both due for change"
  for user in amara tomas; do
    entry=$(getent shadow "$user") || fail "There is no shadow entry for \`$user\`."
    IFS=: read -r _ hash changed _ _ _ _ expires _ <<< "$entry"
    case $hash in
      ''|'!'*|'*'*) fail "\`$user\` has no usable password. It is empty or locked." ;;
    esac
    [[ -z $expires || $expires -ge $day ]] || fail "The whole account for \`$user\` has expired. A password change needs a login."
    [[ $changed == 0 ]] ||
      fail "\`$user\` has a password but no change due at next login. Setting a new password clears that requirement."
  done

  stage "Erik's account has expired"
  entry=$(getent shadow erik) ||
    fail "The account for \`erik\` is missing. His files need a name for their owner."
  IFS=: read -r _ hash _ _ _ _ _ expires _ <<< "$entry"
  if [[ -z $expires || $expires -ge $day ]]; then
    [[ $hash != '!'* ]] || fail "Only Erik's password is locked. His account is still valid for other login methods."
    fail "Erik's account has no expiry date in the past."
  fi

  stage "Erik's two files are intact"
  for file in /srv/erik/{sensor,notes}; do
    [[ -f $file && ! -L $file ]] || fail "Erik's file \`$file\` is missing or has been replaced by a link."
    [[ $(stat -c %U "$file") == erik ]] || fail "Erik no longer owns \`$file\`."
  done
  cmp -s /srv/erik/sensor - <<< 'sensor = /dev/ttyS1' || fail "The contents of \`/srv/erik/sensor\` have changed."
  cmp -s /srv/erik/notes - <<< 'Readings every ten seconds.' || fail "The contents of \`/srv/erik/notes\` have changed."
}
