answer_log_user() {
  getent passwd 42 | cut -d: -f1
}

check_accounts() {
  local entry uid home shell groups hash changed expires day file
  day=$(( $(date +%s) / 86400 ))

  stage "There is an account for Tomas"
  getent passwd tomas >/dev/null ||
    fail "There is no account with the name \`tomas\` yet. You create it with \`sudo useradd\`. If you had created it before, the page was probably loaded again, and then the machine starts with its original accounts."

  stage "Tomas has a home directory and bash"
  entry=$(getent passwd tomas)
  IFS=: read -r _ _ uid _ _ home shell <<< "$entry"
  [[ -d $home ]] ||
    fail "The account \`tomas\` should have the home directory \`$home\`, but this directory does not exist. \`useradd\` creates it only with the option \`-m\`. You can delete the account with \`sudo userdel tomas\` and create it again."
  [[ $(stat -Lc %u "$home") == "$uid" ]] ||
    fail "The home directory \`$home\` does not belong to \`tomas\`. You can change this with \`sudo chown -R tomas:tomas $home\`."
  as tomas test -x "$home" ||
    fail "The user \`tomas\` cannot go into the directory \`$home\`. Check its permissions with \`ls -ld $home\`."
  [[ $shell -ef /bin/bash ]] ||
    fail "The shell of \`tomas\` is \`${shell:-not set}\`, and it should be \`/bin/bash\`. You can change it with \`sudo usermod -s /bin/bash tomas\`."

  stage "Tomas belongs to the group devs"
  getent group devs >/dev/null ||
    fail "There is no group with the name \`devs\`. Create it with \`sudo groupadd devs\`, and add \`tomas\` to it."
  groups=$(id -nG tomas)
  [[ " $groups " == *" devs "* ]] ||
    fail "The user \`tomas\` belongs to these groups: \`$groups\`. The group \`devs\` is missing. You can add it with \`sudo usermod -aG devs tomas\`."

  stage "Tomas has a temporary password"
  entry=$(getent shadow tomas) ||
    fail "The file \`/etc/shadow\` has no line for \`tomas\`. Delete the account with \`sudo userdel tomas\` and create it again."
  IFS=: read -r _ hash changed _ _ _ _ expires _ <<< "$entry"
  case $hash in
    ''|'!'*|'*'*)
      fail "The account \`tomas\` has no password yet, or the password is locked. Set one with \`sudo passwd tomas\`." ;;
  esac
  [[ -z $expires || $expires -ge $day ]] ||
    fail "The account \`tomas\` is closed, so Tomas could not log in. Open it again with \`sudo chage -E -1 tomas\`."
  [[ $changed == 0 ]] ||
    fail "The account \`tomas\` has a password, but Tomas does not have to change it at the first login. Run \`sudo chage -d 0 tomas\`. If you had done this before you set the password, \`passwd\` has replaced the date."

  stage "Erik's account is closed"
  entry=$(getent shadow erik) ||
    fail "The account \`erik\` does not exist any more, so Erik's files have no owner. The account should be closed, not deleted. Choose \"Reset the machine\" in the menu above the terminal to get it back."
  IFS=: read -r _ hash _ _ _ _ _ expires _ <<< "$entry"
  if [[ -z $expires || $expires -ge $day ]]; then
    [[ $hash != '!'* ]] ||
      fail "Only Erik's password is locked. Another way to log in, for example with an SSH key, would still work. Close the whole account with \`sudo chage -E 2026-12-01 erik\`."
    fail "Erik's account is still open. Close it with \`sudo chage -E\` and a date in the past, for example \`2026-12-01\`."
  fi

  stage "Erik's files are still there"
  for file in /srv/erik/{sensor,notes}; do
    [[ -f $file && ! -L $file ]] ||
      fail "The file \`$file\` is missing. Erik's files are still needed. Choose \"Reset the machine\" in the menu above the terminal to get them back."
    [[ $(stat -c %U "$file") == erik ]] ||
      fail "The file \`$file\` does not belong to \`erik\` any more. You can change this with \`sudo chown erik:erik $file\`."
  done
  note "Tomas can log in with the temporary password and will be asked for a new one. Erik cannot log in any more, and both of Erik's files are still there."
}
