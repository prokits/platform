# The rule for /etc/station, as the kernel prints it, or as it stands in a file. Both forms of a rule are fine.
_rules() { grep -hE '^[[:space:]]*(-w[[:space:]]+/etc/station/?[[:space:]]|-a[[:space:]].*dir=/etc/station/?([[:space:]]|$))' "$@"; }
_perms() { grep -oE '(-p[[:space:]]+|perm=)[rwxa]+' <<< "$1" | grep -oE '[rwxa]+$'; }

check_audit() {
  local rule perms key files value
  stage "The audit service is running, also after a restart"
  [[ $(unit_state auditd) == active ]] || fail "The service \`auditd\` is not running. Its state is \`$(unit_state auditd)\`. Without it, nobody writes the events into the log."
  systemctl is-enabled -q auditd 2> /dev/null || fail "\`auditd\` is running now, but it will not start after a restart of gull. The command \`systemctl enable\` changes this."
  stage "The rule for the directory /etc/station is loaded"
  rule=$(_rules <(auditctl -l) | tail -n 1)
  if [[ -z $rule ]]; then
    if auditctl -l | grep -q /etc/station/; then fail "Your rule is only valid for one file. A new file in \`/etc/station\` would not be recorded. Write a rule for the whole directory."; fi
    [[ -z $(_rules /etc/audit/rules.d/*.rules 2> /dev/null) ]] || fail "Your rule is in a file, but the kernel does not know it yet. Load the files with \`sudo augenrules --load\`, and look at the result with \`sudo auditctl -l\`."
    fail "The kernel has no rule for the directory \`/etc/station\`. The command \`sudo auditctl -l\` prints: \`$(auditctl -l | head -n 1)\`. Compare the path letter by letter."
  fi
  perms=$(_perms "$rule")
  [[ -z $perms || ( $perms == *w* && $perms == *a* ) ]] || fail "Your rule records only the accesses \`$perms\`. For changes to the contents and to the permissions, it needs \`wa\`."
  key=$(grep -oE '(-k[[:space:]]+|key=)[^[:space:]]+' <<< "$rule" | sed -E 's/^(-k[[:space:]]+|key=)//')
  [[ $key == station-config ]] || fail "Your rule should have the key \`station-config\`, but its key is \`${key:-missing}\`. Your colleagues search for this key."
  stage "The rule is loaded again after a restart"
  files=$(_rules /etc/audit/rules.d/*.rules 2> /dev/null | grep -E '(-k[[:space:]]+|key=)station-config([[:space:]]|$)')
  [[ -n $files ]] || fail "The kernel knows your rule, but no file in \`/etc/audit/rules.d\` contains it. After the next start of gull, the rule would be gone. Write it into a file whose name ends with \`.rules\`."
  stage "The threshold stays at 34 knots"
  value=$(sed -n 's/^gale_kn *= *//p' /etc/station/station.conf)
  [[ $value == 34 ]] || fail "\`gale_kn\` in \`/etc/station/station.conf\` is \`${value:-missing}\` at the moment. It should be 34."
  if [[ $(unit_state sensor-defaults.timer) == active ]]; then
    systemctl start sensor-defaults.service
    value=$(sed -n 's/^gale_kn *= *//p' /etc/station/station.conf)
    [[ $value == 34 ]] || fail "The value was 34, but the program that changes it is still started every minute. It has just written \`$value\` again. Find out what starts the program, and stop it."
  elif systemctl is-enabled -q sensor-defaults.timer 2> /dev/null; then
    [[ ! -x /usr/local/bin/sensor-defaults ]] || ! grep -q 'gale_kn = 40' /usr/local/bin/sensor-defaults || fail "You have stopped the timer, but it will start again after a restart of gull. The command \`systemctl disable\` changes this."
  fi
  stage "Your own change is in the audit log"
  ausearch --input-logs -k station-config -ul 1000 -sv yes --raw 2> /dev/null | grep -q '^type=SYSCALL.*key="station-config"' || fail "The log has no change by you yet. Change something in \`/etc/station\` with \`sudo\`, for example with \`sudo touch /etc/station/station.conf\`. This is also the test that your rule works."
}
