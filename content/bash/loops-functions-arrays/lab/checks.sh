answer_counter() {
  cd "$HOME_L/coast" || return 1
  n=0
  cat stations.txt | while read -r number name; do ((n++)); done
  echo "$n"
}

# Runs the learner's script in the directory with the test files. Leaves its status and its output in two variables.
run_check() {
  local left=$((deadline - SECONDS))
  printf -v line ' "%s"' "$@"
  line="check-readings$line"
  ((left > 0)) || fail "The script took so long that the check could not finish. Does it wait for something?"
  status=0
  (cd "$tmp" || exit
   ulimit -f 64
   as "$L" timeout --kill-after=1 "$left" "$script" "$@"
  ) </dev/null >"$tmp/out" 2>"$tmp/err" || status=$?
  case $status in
    124|137) fail "The check ran \`$line\`, and the script was still running after 20 seconds. Perhaps a command in it waits for input." ;;
    153) fail "The check ran \`$line\`, and the script printed far too much text." ;;
  esac
  out=$(<"$tmp/out")
  err=$(<"$tmp/err")
}

# The line of the report for one file: `NAME: ok`, or `NAME: ` and a description of the problem.
expect_line() {
  local file=$1 want=$2 found
  found=$(grep -m 1 -F -- "$file: " <<< "$out")
  [[ $found == "$file: "* ]] ||
    fail "The check ran \`$line\`. There should be a line that begins with \`$file: \`, but the script printed: \`${out:0:200}\`"
  found=${found#"$file: "}
  if [[ $want == ok ]]; then
    [[ $found == ok* ]] ||
      fail "The check ran \`$line\`. The file \`$file\` is complete, but the script printed \`$file: ${found:0:80}\`."
  else
    [[ $found != ok* ]] ||
      fail "The check ran \`$line\`. The script says that \`$file\` is ok, but $want."
  fi
}

check_files() {
  local script=$HOME_L/bin/check-readings tmp deadline status out err line
  local source=$READINGS/2026-12-18.csv
  stage "There is a command check-readings"
  [[ -f $script ]] || fail "There is no file \`~/bin/check-readings\` yet."
  as "$L" test -x "$script" ||
    fail "The file \`~/bin/check-readings\` is there, but you may not run it. Give it the permission with \`chmod u+x ~/bin/check-readings\`."
  tmp=$(mktemp -d) || fail "The check could not create a directory for its test. Press the button again after a moment."
  trap "rm -f -- '$tmp'/*.csv '$tmp/out' '$tmp/err'; rmdir -- '$tmp'" EXIT
  head -n 40 "$source" > "$tmp/buoy.csv"
  head -n 30 "$source" > "$tmp/sea wall.csv"
  : > "$tmp/ferry.csv"
  tail -n +2 "$tmp/buoy.csv" > "$tmp/bridge.csv"
  sed '12s/,[^,]*,[^,]*$//' "$tmp/buoy.csv" > "$tmp/old mole.csv"
  chmod 755 "$tmp"
  deadline=$((SECONDS + 20))

  stage "Complete files are ok"
  run_check buoy.csv "sea wall.csv"
  expect_line buoy.csv ok
  expect_line "sea wall.csv" ok
  ((status == 0)) ||
    fail "The check ran \`$line\`. Both files are complete, so the exit status should be 0, but it was $status. The message was: \`${err:0:160}\`"

  stage "It finds an empty file and a missing header"
  run_check ferry.csv
  expect_line ferry.csv "it is empty"
  run_check bridge.csv
  expect_line bridge.csv "its first line is not the header"

  stage "It finds an incomplete line"
  run_check "old mole.csv"
  expect_line "old mole.csv" "line 12 of this file has only six fields. Look at every line of the file, and not only at the last one"

  stage "It checks all the files and counts the problems"
  run_check ferry.csv "old mole.csv" buoy.csv bridge.csv "sea wall.csv"
  expect_line ferry.csv "it is empty"
  expect_line "old mole.csv" "line 12 of this file has only six fields"
  expect_line buoy.csv ok
  expect_line bridge.csv "its first line is not the header"
  expect_line "sea wall.csv" ok
  [[ $(tail -n 1 <<< "$out") =~ (^|[^0-9])3[^0-9]+5([^0-9]|$) ]] ||
    fail "The check ran \`check-readings\` with five files, and three of them have a problem. The last line should say \`3 of 5 files have a problem.\`, but the script printed \`$(tail -n 1 <<< "$out")\`."
  ((status == 1)) ||
    fail "The check ran \`check-readings\` with five files, and three of them have a problem. The exit status should be 1, but it was $status."
  note "The check ran your script with its own files: two complete ones, one empty, one without a header, and one with an incomplete line in the middle."
}
