check_signals() {
  local dir=/srv/pressure-map pid api start reply
  local -a fields

  stage "The map has stopped"
  if pid=$(pidof -x map.py); then
    fail "\`map.py\` is still on gull (PID $pid)."
  fi

  stage "No lock or unfinished map"
  if [[ -e $dir/map.lock ]]; then
    fail "\`map.lock\` remains in \`$dir\`. The map ended without finishing its cleanup. That lock prevents another run."
  fi
  [[ ! -e $dir/map.part ]] ||
    fail "\`$dir/map.part\` is still there. The run left an unfinished map."

  stage "The watcher has stopped"
  if pid=$(pidof -x watch.py); then
    fail "\`watch.py\` is still there (PID $pid). It ignores TERM and INT even when the sender has permission."
  fi

  stage "The original API is running"
  read -r api start < /run/pressure-map.api
  pid=$(pidof station-api) || fail "No \`station-api\` process is running."
  read -ra fields < "/proc/$pid/stat"
  [[ $pid == "$api" && ${fields[21]} == "$start" ]] ||
    fail "The API is a different process. The original one was PID $api. A restart loses that process even if the units are right."

  stage "The API reports wind in knots"
  reply=$(curl -fsS --max-time 4 http://localhost:8080/latest) ||
    fail "The API did not answer \`/latest\` successfully on port 8080."
  [[ $reply == *'"wind_kn":'* ]] ||
    fail "The reply from \`/latest\` has no \`wind_kn\`. Changing the settings file alone does not change what the running API reports."
}
