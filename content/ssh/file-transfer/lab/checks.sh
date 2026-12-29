# gull only tells what a correct copy looks like, and all stages are on desk. The learner's script runs there twice, each time
# in a temporary layer over the home directory. So the learner's own files do not change, whatever the script does.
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

# The first line of one kind, without the word for the kind, and a sentence about how many more there are.
first() { sed -n "s/^$1 //p" <<< "$2" | head -n 1; }
more() { local n; n=$(grep -c "^$1 " <<< "$2"); ((n < 2)) || { ((n == 2)) && echo " One more file has the same problem." || echo " $((n - 1)) more files have the same problem."; }; }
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
  [[ -n $status ]] || { echo "The check could not run your script on desk."; exit 1; }
}

check_copy() {
  local copy=$HOME_L/readings script=$HOME_L/bin/fetch-readings now name size time value taken stray=2026-11-31.csv
  local status after asked said agent layer=/var/tmp/course-layer
  export FILES NAMES HOME_L L agent layer
  export -f as compare

  now=$(compare "$copy")

  stage "desk: \`~/readings\` has the same file names as gull"
  [[ $now != gone ]] || fail "There is no directory \`~/readings\` on desk. Copy it from gull with \`rsync\`, as in the third step of this lesson."
  [[ ! -d $copy/readings ]] || fail "There is a second copy of the readings inside your copy, in \`~/readings/readings\`. This happens when the slash after the first path is missing. Delete it with \`rm -r ~/readings/readings\`."
  name=$(first missing "$now")
  [[ -z $name ]] || fail "The file \`$name\` is on gull, but it is missing in \`~/readings\` on desk.$(more missing "$now") Copy the readings again with \`rsync -a\`."
  name=$(first extra "$now")
  [[ -z $name ]] || fail "The file \`$name\` is in \`~/readings\` on desk, but gull does not have it.$(more extra "$now") \`rsync\` only removes such files with the option \`--delete\`."

  stage "desk: the files have the same contents as on gull"
  read -r name size time <<< "$(first other "$now")"
  if [[ -n $name ]]; then
    value=$(stat -c %s "$copy/$name")
    [[ $value == "$size" ]] || fail "The file \`$name\` has $value bytes on desk, but $size bytes on gull.$(more other "$now") Copy the readings again with \`rsync -a\`."
    [[ $(stat -c %Y "$copy/$name") == "$time" ]] || fail "The file \`$name\` has the same size as on gull, but its contents and its time are different.$(more other "$now") Copy the readings again with \`rsync -a\`."
    fail "The file \`$name\` has the same size and the same time as on gull, but its contents are different.$(more other "$now") \`rsync\` only notices this if it compares the checksums. Run it once by hand with the options \`-aic\`."
  fi

  stage "desk: the files have the same times as on gull"
  read -r name time <<< "$(first time "$now")"
  [[ -z $name ]] ||
    fail "The file \`$name\` has the right contents, but the time of its last change is $(at "$(stat -c %Y "$copy/$name")"), and on gull it is $(at "$time").$(more time "$now") So \`rsync\` would think that it has changed. The option \`-a\` also copies the times."

  stage "desk: \`~/bin/fetch-readings\` can run without you"
  if [[ ! -f $script ]]; then
    value=$(find "$HOME_L" -maxdepth 2 -name 'fetch*' -printf '~/%P\n' | head -n 1)
    fail "There is no script \`~/bin/fetch-readings\` on desk yet.${value:+ But there is a file \`$value\`. Move it to \`~/bin/fetch-readings\`.}"
  fi
  as "$L" test -x "$script" || fail "The script \`~/bin/fetch-readings\` has the mode $(mode "$script") and belongs to $(stat -c %U "$script"), so learner cannot run it. Make it executable with \`chmod 755 ~/bin/fetch-readings\`."
  key_opens || fail "Your key has a passphrase, but no agent on desk has this key. So \`ssh\` would ask for the passphrase, and nobody can type it during this check. Start an agent with \`eval \$(ssh-agent)\`, and then run \`ssh-add\`."
  agent=$(agent_socket)

  stage "desk: the script updates the copy"
  taken=$(sed -n '10s/ .*//p' <<< "$FILES")
  run_on_layer 15 "rm readings/$taken; echo 'a day that never was' > readings/$stray; chown $L readings/$stray"
  [[ -z $asked ]] || fail "The script could not log in to gull, because \`ssh\` asked a question: \`$asked\` When the script runs at night, nobody can answer."
  [[ $status != 124 ]] || fail "The check stopped the script after 15 seconds, because it had not ended. Run it yourself, and see whether it waits for something."
  [[ $after != gone ]] || fail "After the script had run, the directory \`~/readings\` did not exist any more."
  value=$(grep -c '^missing ' <<< "$after")
  ((value < 2)) || fail "After the script had run, $value of the $(wc -l <<< "$FILES") files were missing in the copy, although the check had removed only one. So the script copies from a directory that does not contain the readings. Look at the path after \`gull:\`."
  grep -qx 'extra readings' <<< "$after" && fail "The script has copied the files into \`~/readings/readings\`. There has to be a slash at the end of the path on gull."
  ((value == 0)) || fail "The check had removed \`$taken\` from the copy, but the script has not copied it again.${said:+ The last line of its output was: \`$said\`}"
  grep -qx "extra $stray" <<< "$after" && fail "The check had added the file \`$stray\` to the copy. gull does not have this file, but the script has not deleted it. For this, \`rsync\` needs the option \`--delete\`, and the path on gull has to be a directory that ends with a slash, without a \`*\`."
  name=$(first extra "$after")
  [[ -z $name ]] || fail "The script has created \`$name\` in the copy, but gull does not have a file with this name."
  [[ $after != *behind* ]] || fail "The script has not copied the readings that gull has added to today's file."
  read -r name _ <<< "$(first other "$after")"
  [[ -z $name ]] || fail "After the script had run, the file \`$name\` had other contents than on gull."
  read -r name time <<< "$(first time "$after")"
  [[ -z $name ]] || fail "The script has copied \`$name\` again, but the file does not have the same time as on gull, $(at "$time"). So the next run would copy it once more. The option \`-a\` also copies the times."
  [[ $status == 0 ]] || fail "The script has updated the copy, but it ended with the exit status $status, which stands for an error.${said:+ The last line of its output was: \`$said\`}"

  stage "desk: the script ends with an error if it cannot log in"
  run_on_layer 10 : 'PubkeyAuthentication no'
  [[ -z $asked ]] || fail "When gull did not accept the key, \`ssh\` asked a question: \`$asked\` At night, nobody can answer. Use \`-e 'ssh -o BatchMode=yes'\` in the script, so that \`ssh\` never asks."
  [[ $status != 124 ]] || fail "When gull did not accept the key, the script did not end. The check stopped it after 10 seconds. It should end with an error immediately."
  value=$(grep -c '^missing ' <<< "$after")
  [[ $after != gone ]] || value="all"
  [[ $value == 0 ]] || fail "The script could not log in to gull, and afterwards $value of the files in the copy were gone. It should not delete anything before the new files have arrived."
  [[ $status != 0 ]] || fail "The script could not log in to gull, but it ended with the exit status 0, as if everything had worked. The exit status of a script is the one of its last command. So \`rsync\` should be the last command, or you add \`|| exit\` after it."
}
