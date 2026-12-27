answer_bad_date() {
  date -d 2026-02-30 +%F >/dev/null 2>&1
  echo "$?"
}

run_day() {
  local left=$((deadline-SECONDS)) input="no arguments"
  (( $# )) && printf -v input '%q ' "$@"
  input=${input% }
  (( left > 0 )) ||
    fail "The 20 seconds ran out before the test with $input."
  status=0
  (cd /tmp || exit
   ulimit -f 64
   as "$L" timeout --kill-after=1 "$left" "$script" "$@"
  ) </dev/null >"$tmp/out" 2>"$tmp/err" || status=$?
  case $status in
    124|137) fail "With $input the script was still running at the 20 second limit." ;;
    153) fail "With $input the script wrote over 64 KiB." ;;
  esac
  out=$(<"$tmp/out")
  err=$(<"$tmp/err")
  result="From \`/tmp\` with \`$input\`: status $status"
  result+=", stdout: \`${out:0:120}\`, stderr: \`${err:0:100}\`."
  result=${result//$'\n'/; }
}

expect_error() {
  [[ $status == "$1" && ! -s $tmp/out && $err == *[![:space:]]* ]] ||
    fail "$result Expected status $1 and a message only on standard error."
}

expect_day() {
  local day=$1 first=${2:-0} pattern n mean gust expected
  pattern="^$day: +([0-9]+) readings, +mean wind ([0-9]+([.][0-9]+)?) kn,"
  pattern+=" +highest gust ([0-9]+([.][0-9]+)?) kn$"
  [[ $status == 0 && $out =~ $pattern ]] ||
    fail "$result Expected one summary for $day and status 0."
  n=${BASH_REMATCH[1]}
  mean=${BASH_REMATCH[2]}
  gust=${BASH_REMATCH[4]}
  # Today's file may have grown since the script read it. Compare the
  # prefix it reports, but never accept a count older than this run.
  expected=$(awk -F, -v live="$first" -v n="$n" -v w="$mean" -v g="$gust" '
    NR>1 {
      rows++
      if (!live || n<live || rows<=n) {
        wind+=$2
        if ($3>peak) peak=$3
      }
    }
    END {
      if (live && n>=live && n<=rows) rows=n
      avg=sprintf("%.1f",wind/rows)
      if (rows!=n || w-avg>0.10001 || avg-w>0.10001 ||
          g-peak>0.10001 || peak-g>0.10001)
        printf "%d readings, mean wind %s kn, highest gust %.1f kn",rows,avg,peak
    }' "$READINGS/$day.csv") || fail "Cannot read the station file for $day."
  [[ -z $expected ]] || fail "$result The file gives $expected."
}

check_day() {
  local script=$HOME_L/bin/station-today tmp deadline status out err result
  local day first
  stage "An executable station-today"
  [[ -f $script ]] || fail 'There is no file `~/bin/station-today`.'
  as "$L" test -x "$script" || fail 'Learner cannot execute `~/bin/station-today`.'
  tmp=$(mktemp -d) || fail "Cannot make a test directory."
  trap "rm -f -- '$tmp/out' '$tmp/err'; rmdir -- '$tmp'" EXIT
  deadline=$((SECONDS+20))

  stage "A complete day from another directory"
  run_day 2026-12-19
  expect_day 2026-12-19

  stage "The current day by default"
  day=$(today)
  first=$(wc -l < "$READINGS/$day.csv")
  run_day
  expect_day "$day" "$((first-1))"

  stage "A valid date with no file"
  run_day 2026-10-17
  expect_error 1

  stage "An impossible date"
  run_day 2026-02-30
  expect_error 2

  stage "An empty argument is not an omitted date"
  run_day ''
  expect_error 2

  stage "A relative date or a usage message"
  run_day yesterday
  if (( status == 2 )); then
    expect_error 2
  else
    expect_day "$(date -d yesterday +%F)"
  fi

  stage "Too many arguments"
  run_day 2026-12-16 2026-12-17
  expect_error 2
}
