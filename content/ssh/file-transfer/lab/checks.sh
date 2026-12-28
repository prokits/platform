# gull says what a right copy looks like, and all stages are on desk. The learner's script runs there twice, each time on a
# layer over the home directory that is thrown away afterwards. So whatever a script does, the learner's own files stay.
check_copy() {
  cd "$READINGS" || return
  # Name, size, time and checksum of every day. The archives are links, and of those the names are enough.
  tell FILES "$(join <(find . -maxdepth 1 -type f -printf '%f %s %Ts\n' | sort) <(sha1sum -- *.csv | awk '{ print $2, $1 }' | sort))"
  tell NAMES "$(ls -A)"
}

# on: desk

# What is different from gull in this directory, one line each: `missing 2027-01-04.csv`. The newest file grows all the time,
# so it is only `behind`.
compare() {
  local name size time sum newest
  local -A here
  cd "$1" 2> /dev/null || { echo gone; return; }
  while read -r sum name; do here[$name]=$sum; done < <(sha1sum -- *.csv 2> /dev/null)
  newest=$(tail -n 1 <<< "$FILES" | cut -d ' ' -f 1)
  while read -r name size time sum; do
    if [[ ! -f $name ]]; then echo "missing $name"
    elif [[ $name == "$newest" ]]; then (($(stat -c %s "$name") >= size)) || echo "behind $name"
    elif [[ ${here[$name]} != "$sum" ]]; then echo "other $name $size $time"
    elif [[ $(stat -c %Y "$name") != "$time" ]]; then echo "time $name $time"
    fi
  done <<< "$FILES"
  find . -mindepth 1 -maxdepth 1 -printf '%f\n' | sort | grep -vxF "$NAMES" | sed 's/^/extra /'
}

# The first line of one kind, without the word for the kind, and how many more there are: " and 3 more".
first() { sed -n "s/^$1 //p" <<< "$2" | head -n 1; }
more() { local n; n=$(grep -c "^$1 " <<< "$2"); ((n < 2)) || echo " The same goes for $((n - 1)) more."; }
at() { date -u -d "@$1" '+%-d %B %H:%M'; }

# Run the learner's script on a fresh layer: `run_on_layer SECONDS CHANGE [SSH_SETTING...]`. CHANGE is done to the copy
# before. ssh goes over a connection of its own, and whatever it wants to ask is written down in $layer/asked.
run_on_layer() {
  local seconds=$1 change=$2
  shift 2
  rm -rf "$layer"
  mkdir -p "$layer/work"
  chmod 755 "$layer"
  install -d -o "$L" -g "$L" -m "$(mode "$HOME_L")" "$layer/new"
  install -o "$L" /dev/null "$layer/asked"
  printf '#!/bin/sh\necho "$1" >> %s\nexit 1\n' "$layer/asked" > "$layer/ask"
  chmod 755 "$layer/ask"
  { printf '%s\n' 'Host *' 'ControlMaster no' 'ControlPath none' "$@"; cat "$HOME_L/.ssh/config"; } > "$layer/config" 2> /dev/null
  # In a corner of its own (lesson 21.1): the layer is seen by nobody else, and no process outlives it.
  seconds=$seconds change=$change unshare --mount --pid --fork --kill-child --mount-proc bash -c '
    mount -t overlay overlay -o "lowerdir=$HOME_L,upperdir=$layer/new,workdir=$layer/work" "$HOME_L" || exit
    cd "$HOME_L"
    cat "$layer/config" > .ssh/config
    eval "$change"
    as "$L" env ${agent:+SSH_AUTH_SOCK="$agent"} SSH_ASKPASS="$layer/ask" SSH_ASKPASS_REQUIRE=force \
      timeout -k 1 "$seconds" "$HOME_L/bin/fetch-readings" < /dev/null > "$layer/out" 2>&1
    echo $? > "$layer/status"
    compare "$HOME_L/readings" > "$layer/after"'
  status=$(cat "$layer/status") after=$(cat "$layer/after") asked=$(sed 's/[[:space:]]*$//; 1q' "$layer/asked" | cut -c 1-120)
  said=$(tr '\r' '\n' < "$layer/out" | grep . | tail -n 1 | cut -c 1-160)
  rm -rf "$layer"
  [[ -n $status ]] || { echo "The script could not be tried on desk."; exit 1; }
}

check_copy() {
  local copy=$HOME_L/readings script=$HOME_L/bin/fetch-readings now name size time value taken stray=2026-11-31.csv
  local status after asked said agent layer=/var/tmp/course-layer
  export FILES NAMES HOME_L L agent layer
  export -f as compare

  now=$(compare "$copy")

  stage "desk: \`~/readings\` has the names that gull has"
  [[ $now != gone ]] || fail "There is no directory \`~/readings\` on desk."
  [[ ! -d $copy/readings ]] || fail "In \`~/readings\` there is another \`readings\`: a copy inside the copy, with $(ls "$copy/readings" | wc -l) names in it."
  name=$(first missing "$now")
  [[ -z $name ]] || fail "\`$name\` is on gull, and not in \`~/readings\`.$(more missing "$now")"
  name=$(first extra "$now")
  [[ -z $name ]] || fail "\`$name\` is in \`~/readings\`, and gull has nothing of that name.$(more extra "$now")"

  stage "desk: every file has gull's contents"
  read -r name size time <<< "$(first other "$now")"
  if [[ -n $name ]]; then
    value=$(stat -c %s "$copy/$name")
    [[ $value == "$size" ]] || fail "\`$name\` has $value bytes on desk, and $size on gull.$(more other "$now")"
    [[ $(stat -c %Y "$copy/$name") == "$time" ]] || fail "\`$name\` is as long as gull's, but its contents are different, and so is its time.$(more other "$now")"
    fail "\`$name\` has the size and the time of gull's, and different contents. Whoever compares only those two finds nothing.$(more other "$now")"
  fi

  stage "desk: and gull's times"
  read -r name time <<< "$(first time "$now")"
  [[ -z $name ]] ||
    fail "\`$name\` has the right contents, and the time $(at "$(stat -c %Y "$copy/$name")"). On gull it is $(at "$time"). The next comparison takes it for changed.$(more time "$now")"

  stage "desk: \`~/bin/fetch-readings\` can run by itself"
  if [[ ! -f $script ]]; then
    value=$(find "$HOME_L" -maxdepth 2 -name 'fetch*' -printf '~/%P\n' | head -n 1)
    fail "There is no \`~/bin/fetch-readings\` on desk.${value:+ There is a \`$value\`.}"
  fi
  as "$L" test -x "$script" || fail "\`~/bin/fetch-readings\` has the mode $(mode "$script") and belongs to $(stat -c %U "$script"). So learner may not run it."
  key_opens || fail "Your key has a passphrase, and no agent of yours holds it. So every login asks for it, and nobody can answer in this check."
  agent=$(agent_socket)

  stage "desk: the script repairs the copy"
  taken=$(sed -n '10s/ .*//p' <<< "$FILES")
  run_on_layer 15 "rm readings/$taken; echo 'a day that never was' > readings/$stray; chown $L readings/$stray"
  [[ -z $asked ]] || fail "The script did not get to gull. \`ssh\` had a question: \`$asked\` When the script runs alone, nobody answers."
  [[ $status != 124 ]] || fail "The script was still running after 15 seconds."
  [[ $after != gone ]] || fail "After the script there is no \`~/readings\` any more."
  value=$(grep -c '^missing ' <<< "$after")
  ((value < 2)) || fail "Afterwards $value of the $(wc -l <<< "$FILES") files were missing in the copy, and not only the one that the check had taken away. What the script copies from does not have them."
  grep -qx 'extra readings' <<< "$after" && fail "The script has put gull's files into \`~/readings/readings\`."
  ((value == 0)) || fail "The check had taken away \`$taken\`, and the script has not brought it back.${said:+ It said: \`$said\`}"
  grep -qx "extra $stray" <<< "$after" && fail "The check had put \`$stray\` into the copy. gull has no such file, and after the script it was still there."
  name=$(first extra "$after")
  [[ -z $name ]] || fail "The script has put \`$name\` into the copy, and gull has nothing of that name."
  [[ $after != *behind* ]] || fail "The script has not fetched what gull has written today."
  read -r name _ <<< "$(first other "$after")"
  [[ -z $name ]] || fail "After the script \`$name\` had different contents than on gull."
  read -r name time <<< "$(first time "$after")"
  [[ -z $name ]] || fail "The script has brought \`$name\` back, but not its time, $(at "$time"). So the next run takes it for changed."
  [[ $status == 0 ]] || fail "The copy was right again, but the script ended with the status $status, which means a failure.${said:+ It said: \`$said\`}"

  stage "desk: when gull refuses the login, the script says so and ends"
  run_on_layer 10 : 'PubkeyAuthentication no'
  [[ -z $asked ]] || fail "gull did not take the key, and then the script wanted an answer: \`$asked\` At night nobody types one."
  [[ $status != 124 ]] || fail "The script was still running after 10 seconds."
  value=$(grep -c '^missing ' <<< "$after")
  [[ $after != gone ]] || value="all"
  [[ $value == 0 ]] || fail "The script could not log in to gull, and afterwards $value files of the copy were gone. A bad night would cost you the copy."
  [[ $status != 0 ]] || fail "The script could not log in to gull, and ended with the status 0, as if it had fetched everything."
}
