FILE=/etc/station/api.d/40-alerts.conf

check_trace() {
  local trace=$HOME_L/api-fail.trace
  stage "The trace is saved in your home directory"
  [[ -s $trace ]] || fail "There is no file \`~/api-fail.trace\` yet, or it is empty. The option \`-o\` of \`strace\` writes the trace into a file."
  stage "The trace shows the call that failed"
  ! grep -q '40-alerts\.conf".*= [0-9]' "$trace" || fail "In this trace, the program could open \`40-alerts.conf\` without an error. So you have traced it with the rights of root, and not with the rights of the service. The option \`-u station\` starts the program as the user \`station\`."
  grep -q '"/etc/station/' "$trace" || fail "This trace does not contain any file from \`/etc/station\`. Trace the command \`/usr/local/bin/station-api --check\`, and show the system calls that use a file name with \`-e trace=%file,write\`."
  grep -q '40-alerts\.conf".*= -1 EACCES' "$trace" || fail "This trace does not contain the call that failed. Trace the command \`/usr/local/bin/station-api --check\` as the user \`station\`, and show the system calls that use a file name with \`-e trace=%file,write\`."
}

check_repair() {
  local pid user groups who said
  stage "The file still has its contents"
  [[ -e $FILE ]] || fail "The file \`$FILE\` does not exist any more. The service starts without it, but then nobody gets a warning of a gale. Reload the page to get the file back, and change only who may read it."
  [[ $(sha $FILE) == "$(cat /var/lib/course/alerts)" ]] || fail "The contents of the file \`$FILE\` have changed. Reload the page to get the old file back, and change only who may read it."
  stage "The service still has only the rights of the user station"
  user=$(systemctl show -p User --value station-api)
  [[ $user == station ]] || fail "The service \`station-api\` now runs as \`${user:-root}\`. This works, because root may read every file, but it gives the service far more rights than it needs. Undo this change, and change the rights of the file instead."
  stage "The service can read the file, but not change it"
  as station test -r $FILE || fail "The user \`station\` still cannot read the file \`$FILE\`. Its owner is \`$(owner $FILE)\` and its mode is $(mode $FILE)."
  ! as station test -w $FILE || fail "The user \`station\` can now write to the file \`$FILE\`. Then somebody who takes over the service could send the alerts to a different address. It is enough if \`station\` can read the file."
  ! as station test -w ${FILE%/*} || fail "The user \`station\` can now write to the directory \`${FILE%/*}\`, so it could replace the settings of the service. It is enough if \`station\` can read the file."
  stage "Nobody else can read the token"
  for who in "$L" amara tomas; do
    id "$who" > /dev/null 2>&1 || continue
    ! as "$who" test -r $FILE || fail "The user \`$who\` can read the file \`$FILE\` too, and so can see the secret token. Give the right to read it to \`station\` only."
  done
  groups=$(id -nG station)
  [[ $groups == station ]] || fail "The account \`station\` is now a member of the groups \`$groups\`. With this, the service can read every file that belongs to these groups. Remove it from the other groups, and give it access to this one file."
  stage "The service is running"
  pid=$(systemctl show -p MainPID --value station-api)
  [[ $(unit_state station-api) == active && $pid != 0 ]] || fail "The service \`station-api\` is not running. If you have already changed the file, restart the service with \`sudo systemctl restart station-api\`."
  sleep 3
  [[ $(systemctl show -p MainPID --value station-api) == "$pid" ]] || fail "The service \`station-api\` has stopped again after a few seconds. The last line in its journal is: $(journalctl -u station-api -t station-api -n 1 -o cat --no-pager)"
  stage "The API answers"
  said=$(curl -s -m 5 http://127.0.0.1:8080/latest)
  [[ $said == *'"flag"'* ]] || fail "The service is running, but it does not answer on port 8080. Look at its messages with \`journalctl -u station-api -n 5\`."
}

answer_calls() { strace -c ls -lR /usr/share/doc 2>&1 > /dev/null | awk '$NF == "total" { print $4 }'; }
