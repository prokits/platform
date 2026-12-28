# Lesson 6.2: signals and kill.

# All programs that belong to pat: the learner may have copies of their own.
of_pat() { pgrep -u pat -x "$1"; }

answer_map_pid() { of_pat 'map\.py'; }

answer_wind() { tail -n 1 "$READINGS/$(today).csv" | cut -d, -f2; }

check_signals() {
  local dir=/srv/pressure-map pid api start reply
  local -a fields

  stage "The program map.py of pat has ended"
  if pid=$(of_pat 'map\.py'); then
    [[ $(ps -o state= -p "$pid") != T ]] ||
      fail "The program \`map.py\` of pat (PID $pid) is still paused. A paused program does not react to \`TERM\`. Let it continue with the signal \`CONT\` first."
    fail "The program \`map.py\` of pat is still running (PID $pid). Send it the signal \`TERM\`, and check with \`pgrep -a -u pat\` whether it has ended."
  fi

  stage "It has left no files behind"
  [[ ! -e $dir/map.lock ]] ||
    fail "The file \`map.lock\` is still in \`$dir\`, so nobody can start \`map.py\` again. The program could not tidy up, because it did not get the signal \`TERM\`. The program has ended, so you can delete the file now."
  [[ ! -e $dir/map.part ]] ||
    fail "The unfinished map \`map.part\` is still in \`$dir\`. The program has ended, so you can delete this file now."

  stage "The program watch.py of pat has ended"
  if pid=$(of_pat 'watch\.py'); then
    fail "The program \`watch.py\` of pat is still running (PID $pid). It ignores the signals \`INT\` and \`TERM\`. Think of the signal that no program can ignore."
  fi

  stage "station-api was not interrupted"
  read -r api start < /run/pressure-map.api
  pid=$(pidof station-api) ||
    fail "The program \`station-api\` is not running any more, so nobody can ask for the readings. It belongs to pat too, so a command for all programs of pat also ends this one. Choose \"Reset the machine\" in the menu above the terminal, and try again."
  read -ra fields < "/proc/$pid/stat"
  [[ $pid == "$api" && ${fields[21]} == "$start" ]] ||
    fail "The program \`station-api\` was ended and started again: it had the PID $api before, and now it has the PID $pid. During this time nobody got an answer. Choose \"Reset the machine\" in the menu above the terminal, and use the signal \`HUP\` this time."

  stage "station-api gives the wind in knots"
  reply=$(curl -fsS --max-time 4 http://localhost:8080/latest) ||
    fail "The program \`station-api\` is running, but it did not answer on port 8080. Is it paused?"
  [[ $reply == *'"wind_kn":'* ]] ||
    fail "The answer of \`station-api\` contains no \`wind_kn\`, so it still uses the old units. The file \`/etc/station/station.conf\` says \`metric\`, but the program has to read this file again. The signal for this is \`HUP\`."
}
