answer_missing() {
  comm -23 <(dpkg-query -W -f '${Package}\n' | sort) <(sort "$HOME_L/redirect/new-server.txt") | wc -l
}

answer_sent() {
  # The script as it is at the beginning: `deliver` takes the rest of the list.
  printf '%s\n' west east 'north pier' 'south pier' harbour | {
    while read -r station; do
      cat > /dev/null
      echo "$station"
    done
  } | wc -l
}

check_send() {
  local dir=$HOME_L/redirect tmp out err status=0 station missing=()
  local list=(lighthouse 'west pier' ferry island 'old mole' bridge)
  stage "The script runs"
  [[ -f $dir/send-all ]] || fail "There is no file \`~/redirect/send-all\` any more. Reset the machine to get it back."
  as "$L" test -x "$dir/send-all" ||
    fail "You may not run the file \`~/redirect/send-all\`. Give it the permission with \`chmod u+x ~/redirect/send-all\`."
  tmp=$(mktemp -d) || fail "The check could not create a directory for its test. Press the button again after a moment."
  trap "rm -f -- '$tmp'/redirect/{send-all,deliver,stations.txt} '$tmp'/{out,err}; rmdir -- '$tmp/redirect' '$tmp'" EXIT

  # A home directory of its own, with another list and with the original `deliver`.
  mkdir "$tmp/redirect"
  cp "$dir/send-all" "$tmp/redirect/send-all"
  printf '%s\n' "${list[@]}" > "$tmp/redirect/stations.txt"
  cat > "$tmp/redirect/deliver" <<'SCRIPT'
#!/bin/bash
cat > /dev/null
echo "The report was sent to $1."
SCRIPT
  chmod 755 "$tmp" "$tmp/redirect" "$tmp"/redirect/{send-all,deliver}
  (cd "$tmp/redirect" && as "$L" env HOME="$tmp" timeout --kill-after=1 15 ./send-all) \
    </dev/null >"$tmp/out" 2>"$tmp/err" || status=$?
  out=$(<"$tmp/out")
  err=$(<"$tmp/err")
  ((status != 124 && status != 137)) ||
    fail "The check started your script, and it was still running after 15 seconds. Perhaps a command in it waits for input."
  [[ $out ]] ||
    fail "The check started your script with a list of ${#list[@]} stations, and it did not send any report. The message was: \`${err:0:160}\`"

  stage "Every station gets the report"
  for station in "${list[@]}"; do
    grep -qxF "The report was sent to $station." <<< "$out" || missing+=("$station")
  done
  ((${#missing[@]} == 0)) ||
    fail "The check used a list of its own with ${#list[@]} stations. These stations did not get a report: \`$(IFS=,; echo "${missing[*]}")\`. The script printed: \`${out:0:160}\`"
  (($(wc -l <<< "$out") == ${#list[@]})) ||
    fail "All the stations got the report, but some of them more than once. The script printed: \`${out:0:240}\`"
  note "The check ran your script with a list of its own that contains six other stations."
}
