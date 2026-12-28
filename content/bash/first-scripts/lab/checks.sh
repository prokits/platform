answer_bad_date() {
  date -d 2026-02-30 +%F >/dev/null 2>&1
  echo "$?"
}

# Runs the learner's script from another directory. Leaves its status, its output and its messages in three variables.
run_day() {
  local left=$((deadline - SECONDS))
  line="station-today${*:+ $*}"
  ((left > 0)) || fail "The script took so long that the check could not finish. Does it wait for something?"
  status=0
  (cd /tmp || exit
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

# Both numbers of the line for one day. Today's file grows while the script runs, so a small difference is allowed there.
expect_day() {
  local day=$1 slack=${2:-0.1} pattern truth
  ((status == 0)) ||
    fail "The check ran \`$line\` in the directory \`/tmp\`. The exit status was $status, and it should be 0. The message was: \`${err:0:160}\`"
  [[ $out ]] ||
    fail "The check ran \`$line\` in the directory \`/tmp\`, and the script printed nothing."
  [[ $out == "$day"* ]] ||
    fail "The check ran \`$line\`. The output should begin with the date \`$day\`, but the script printed \`${out:0:120}\`."
  pattern='([0-9]+([.][0-9]+)?) kn[^0-9]+([0-9]+([.][0-9]+)?) kn$'
  [[ $out =~ $pattern ]] ||
    fail "The check ran \`$line\`, and the script printed \`${out:0:160}\`. There should be one line with two numbers: the average wind and the strongest gust, each followed by \`kn\`."
  truth=$(awk -F, -v w="${BASH_REMATCH[1]}" -v g="${BASH_REMATCH[3]}" -v slack="$slack" '
    NR > 1 { sum += $2; n++; if ($3 > gust) gust = $3 }
    END {
      mean = sum / n
      if (w - mean > slack || mean - w > slack || g - gust > slack || gust - g > slack)
        printf "average %.1f kn, strongest gust %.1f kn", mean, gust
    }' "$READINGS/$day.csv")
  [[ ! $truth ]] ||
    fail "The check ran \`$line\`, and the script printed \`${out:0:120}\`. The right numbers for this day are: $truth."
}

expect_message() {
  local want=$1 what=$2
  ((status == want)) ||
    fail "The check ran \`$line\`. $what, so the exit status should be $want, but it was $status."
  [[ ! -s $tmp/out ]] ||
    fail "The check ran \`$line\`. The message \`${out:0:100}\` was printed on the standard output. Messages about problems belong on the standard error, so add \`>&2\` to the \`echo\` command."
  [[ $err == *[![:space:]]* ]] ||
    fail "The check ran \`$line\`. The exit status is right, but the script printed no message. Somebody who uses it would not know what was wrong."
}

check_day() {
  local script=$HOME_L/bin/station-today tmp deadline status out err line
  stage "There is a command station-today"
  [[ -f $script ]] || fail "There is no file \`~/bin/station-today\` yet."
  as "$L" test -x "$script" ||
    fail "The file \`~/bin/station-today\` is there, but you may not run it. Give it the permission with \`chmod u+x ~/bin/station-today\`."
  tmp=$(mktemp -d) || fail "The check could not create a directory for its test. Press the button again after a moment."
  trap "rm -f -- '$tmp/out' '$tmp/err'; rmdir -- '$tmp'" EXIT
  deadline=$((SECONDS + 20))

  stage "It prints the line for a given day"
  run_day 2026-12-19
  expect_day 2026-12-19

  stage "It understands yesterday, and uses today without an argument"
  run_day yesterday
  expect_day "$(date -d yesterday +%F)"
  run_day
  expect_day "$(today)" 0.3

  stage "It says that there are no measurements for a day"
  run_day 2026-10-17
  expect_message 1 "There is no file for this day"

  stage "It stops when the date is wrong"
  run_day 2026-02-30
  expect_message 2 "This day does not exist"
  note "The check ran your script with a normal date, with \`yesterday\`, without an argument, with a day that has no measurements, and with a wrong date."
}
