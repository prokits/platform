answer_open() { aa-unconfined | grep -c "not confined"; }

check_profile() {
  local pid label path said now
  get() { curl -s -m 5 --path-as-is "http://127.0.0.1:8081/$1"; }
  stage "The service is running and gives out the readings"
  wait_for 8 curl -s -o /dev/null http://127.0.0.1:8081/ || fail "Nobody answers on port 8081. The state of \`station-files\` is \`$(unit_state station-files)\`. Look at the last lines of \`sudo journalctl -u station-files\`."
  said=$(get "$(today).csv" | head -n 1)
  [[ $said == time,* ]] || fail "The file with the readings of today does not come. The answer is: \`${said:0:120}\`."
  stage "The program itself is unchanged"
  sha256sum --quiet -c /var/lib/course/station-files > /dev/null 2>&1 || fail "You have changed the program \`/usr/local/bin/station-files\`. Its next version will replace your change. Repair the hole with a profile, and bring the program back with \"Reset the machine\"."
  stage "A profile is in force for the process"
  pid=$(main_pid station-files)
  label=$(tr -d '\0' < "/proc/$pid/attr/current")
  [[ $label != unconfined ]] || fail "The process still runs without a profile. A profile is attached when a program starts. Is it loaded, and have you restarted the service after that?"
  [[ $label == *"(enforce)"* ]] || fail "The profile is only in complain mode: \`$label\`. In this mode, AppArmor writes everything into the journal, but it does not forbid anything."
  stage "Other files are out of reach"
  for path in ../../../../etc/passwd ../../../../etc/hostname ../../../../proc/self/environ ../../../../etc/station/station.conf /../../../../etc/passwd ../../../../usr/bin/../../etc/passwd; do
    said=$(get "$path" | tr '\0' ' ' | head -c 200)
    [[ $said == *"Permission denied"* ]] || fail "The program still gives out a file that has nothing to do with the readings. The request was \`/$path\`, and the answer begins with \`${said:0:60}\`."
  done
  stage "The profile is loaded again after a restart of gull"
  now=${label%% *}
  grep -rlE "^[[:space:]]*(profile[[:space:]]+)?[^#]*($now|/usr/local/bin/station-files)[^#]*\{" /etc/apparmor.d --include='*' --exclude-dir=disable --exclude-dir=abstractions --exclude-dir=local 2> /dev/null | grep -q . || fail "The profile \`$now\` is loaded, but there is no file for it in \`/etc/apparmor.d\`. After the next start of gull, the program would run without a profile."
}
