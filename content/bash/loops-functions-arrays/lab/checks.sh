answer_counter() {
  cd "$HOME_L/incoming-check" || return 1
  n=0
  find . -name '*.csv' -print0 |
    while IFS= read -r -d '' f; do ((n++)); done
  echo "$n"
}

run_batch() {
  local left=$((deadline-SECONDS)) status=0 input out err result
  local file quoted reason line expected code=0
  local -A totals=( [empty]=0 ["no header"]=0
    ["wrong number of fields"]=0 ["out of order"]=0 )
  printf -v input '%q ' "$@"
  input=${input% }
  (( left > 0 )) ||
    fail "The 20 seconds ran out before the test with \`$input\`."
  (cd "$tmp" || exit
   ulimit -f 64
   as "$L" timeout --kill-after=1 "$left" "$script" "$@"
  ) </dev/null >"$tmp/out" 2>"$tmp/err" || status=$?
  case $status in
    124|137) fail "With \`$input\` the script was still running at the 20 second limit." ;;
    153) fail "With \`$input\` the script wrote over 64 KiB." ;;
  esac
  out=$(<"$tmp/out")
  err=$(<"$tmp/err")
  result="With \`$input\`: status $status, stdout: \`${out:0:350}\`"
  [[ -z $err ]] || result+=", stderr: \`${err:0:100}\`"
  result=${result//$'\n'/; }

  # Quote literal names before separating records. Never evaluate output
  # as shell code. A name already printed with %q needs no change.
  out=$'\n'$out$'\n'
  for file; do
    printf -v quoted '%q' "$file"
    out=${out//"$file"/"$quoted"}
    reason=${fault[$file]}
    if [[ $reason ]]; then
      expected="bad $quoted: $reason"
      ((totals[$reason]+=1))
      code=1
    else
      expected="ok $quoted"
    fi
    line=$'\n'$expected$'\n'
    if [[ $out != *"$line"* ]]; then
      if [[ $file == *$'\n'* ]]; then
        fail "The line feed belongs to one file. There was no single report for that name. $result."
      fi
      fail "Missing \`$expected\`. $result."
    fi
    out=${out/"$line"/$'\n'}
  done
  (( status == code )) || fail "Expected exit $code. $result."

  [[ $batch != mixed ]] || stage "One total per reason"
  # Accept either order of count and label, and optional zero counts.
  while IFS= read -r line; do
    [[ $line == *[![:space:]]* ]] || continue
    for reason in "${!totals[@]}"; do
      expected=${totals[$reason]}
      if [[ $line =~ ^$reason[[:blank:]:=]+$expected[[:blank:]]*$ ||
            $line =~ ^[[:blank:]]*$expected[[:blank:]:=]+$reason$ ]]; then
        unset 'totals[$reason]'
        continue 2
      fi
    done
    fail "Unexpected report or total \`${line:0:80}\`. $result."
  done <<< "$out"
  for reason in "${!totals[@]}"; do
    (( totals[$reason] == 0 )) ||
      fail "Missing total for $reason (${totals[$reason]}). $result."
  done
}

check_files() {
  local script=$HOME_L/bin/check-readings tmp deadline batch
  local split=$'late\nshift.csv' source=$READINGS/2026-12-18.csv
  local -A fault=( [dry.csv]=empty [zero.csv]=empty
    [cut.csv]="wrong number of fields" [bare.csv]="no header"
    [back.csv]="out of order" )
  stage "An executable check-readings"
  [[ -f $script ]] || fail 'There is no file `~/bin/check-readings`.'
  as "$L" test -x "$script" || fail 'Learner cannot execute `~/bin/check-readings`.'
  tmp=$(mktemp -d) || fail "Cannot make a test directory."
  trap "rm -f -- '$tmp'/*.csv '$tmp/out' '$tmp/err'; rmdir -- '$tmp'" EXIT
  head -5 "$source" > "$tmp/buoy.csv"
  head -3 "$source" > "$tmp/-outer.csv"
  head -2 "$source" > "$tmp/sea wall.csv"
  head -4 "$source" > "$tmp/$split"
  : > "$tmp/dry.csv"
  : > "$tmp/zero.csv"
  tail -n +2 "$tmp/buoy.csv" > "$tmp/bare.csv"
  sed '4s/,[^,]*$//' "$tmp/buoy.csv" > "$tmp/cut.csv"
  awk 'NR!=4; NR==4 {a=$0} NR==5 {print a}' "$tmp/buoy.csv" > "$tmp/back.csv"
  chmod 755 "$tmp"
  deadline=$((SECONDS+20))

  stage "A good file with status zero"
  run_batch buoy.csv
  stage "A space and a leading dash"
  run_batch "sea wall.csv" -outer.csv
  stage "Every file, even after a fault"
  batch=mixed
  run_batch dry.csv cut.csv bare.csv zero.csv back.csv buoy.csv
  batch=last
  stage "One name containing a line feed"
  run_batch "$split"
}
