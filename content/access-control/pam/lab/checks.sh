check_lock() {
  local said i
  # Ask PAM with a password, and print what it says. The wrong ones wait for two seconds, so they run side by side.
  ask() { printf '%s\n' "$1" | timeout 12 pamtester practice "$L" authenticate 2>&1; }
  wrong() { for i in $(seq "$1"); do ask "wrong-$i" > /dev/null & done; wait; }
  trap 'faillock --user "$L" --reset' RETURN
  stage "The services of gull are unchanged"
  (cd /etc/pam.d && sha256sum --quiet -c /var/lib/course/pam) > /dev/null 2>&1 || fail "You have changed a file that real programs use: \`$(cd /etc/pam.d && sha256sum --quiet -c /var/lib/course/pam 2> /dev/null | head -n 1 | cut -d : -f 1)\`. Change it back, and write the new lines only into \`/etc/pam.d/practice\`."
  stage "The right password is accepted"
  faillock --user "$L" --reset
  said=$(ask gull-lab)
  [[ $said == *successfully* ]] || fail "The service \`practice\` does not accept the right password. It says: \`$(tr '\n' ' ' <<< "${said#Password: }" | sed 's/^pamtester: //; s/ *$//')\`. Look for the reason with \`sudo journalctl -n 20\`."
  stage "A wrong password is refused"
  [[ $(ask wrong) != *successfully* ]] || fail "The service \`practice\` accepts a wrong password. Look at the lines after \`pam_unix.so\`: which line is reached when the password is wrong?"
  stage "Four wrong passwords do not lock the account"
  wrong 3
  said=$(ask gull-lab)
  [[ $said == *successfully* ]] || fail "The account is locked too early. After four wrong passwords, the right password should still work. The number is \`deny\` in \`/etc/security/faillock.conf\`."
  stage "Five wrong passwords lock the account"
  wrong 5
  said=$(ask gull-lab)
  [[ $said != *successfully* ]] || fail "After five wrong passwords, the right password still works. So either the wrong passwords are not counted, or the number in the settings is too high. The command \`sudo faillock --user learner\` shows the counted ones."
  stage "The lock ends after 15 minutes"
  [[ $said =~ 1[45]\ minutes ]] || fail "The account is locked, but not for 15 minutes. PAM says: \`$(grep -o '([^)]*)' <<< "$said" | head -n 1)\`. The setting \`unlock_time\` is a number of seconds."
}
