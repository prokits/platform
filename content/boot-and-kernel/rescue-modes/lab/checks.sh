check_rescue() {
  local rights line group
  stage "gull has started normally"
  [[ $(cat /proc/1/comm) == systemd && $(systemctl is-active multi-user.target) == active ]] || fail "gull has not finished its start yet, or it is in a rescue mode. Wait until you see the login prompt, and check again."
  for line in single rescue emergency break; do
    [[ ! " $(cat /proc/cmdline) " =~ [\ .=]$line[\ .=] ]] || fail "gull was started with \`$line\` on the kernel command line. Restart it once more without a change."
  done
  stage "learner may use sudo again"
  rights=$(sudo -l -U "$L" 2> /dev/null)
  [[ $rights == *"(ALL"*") ALL"* || $rights == *"(ALL"*") NOPASSWD: ALL"* ]] || fail "\`learner\` still may not use \`sudo\`. At the moment, the account is a member of these groups: \`$(id -nG "$L")\`."
  stage "The right comes from the group sudo"
  [[ " $(id -nG "$L") " == *" sudo "* ]] || fail "\`learner\` may use \`sudo\`, but the account is not a member of the group \`sudo\`. Whoever looks for administrators on gull looks into this group. Add the account to the group, and remove the extra rule from \`/etc/sudoers.d\`."
  [[ $rights != *NOPASSWD*ALL* ]] || fail "\`learner\` may now use \`sudo\` without a password. Then everybody who finds your terminal open is root. Remove the rule with \`NOPASSWD\`."
  stage "The access to the serial port is still there"
  [[ " $(id -nG "$L") " == *" dialout "* ]] || fail "\`learner\` is not a member of the group \`dialout\` any more, so the account has lost the access to the serial port. This is the same mistake as before: without \`-a\`, the option \`-G\` replaces the whole list."
  stage "learner is in all the other groups again"
  for group in $(cat /var/lib/course/rescue); do
    [[ " $(id -nG "$L") " == *" $group "* ]] || fail "The command from the guide has also removed \`learner\` from the group \`$group\`. You can see this in the journal with \`sudo journalctl -t usermod\`. Add the account to this group again, with the option \`-a\`."
  done
  stage "root still cannot log in with a password"
  [[ $(passwd -S root | cut -d ' ' -f 2) == L ]] || fail "The account \`root\` has a password now. This was not necessary for the repair, and it gives attackers one more password to guess. Lock it again with \`sudo passwd -l root\`."
}
