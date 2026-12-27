answer_list() {
  printf '%s\n' 08 12 19 | (
    while read -r d; do
      echo "$d"
      cat >/dev/null
    done
  ) | wc -l
}

tmp_names() {
  find /tmp -user "$L" -print0 | sort -z
}

run_days() {
  local expected=$1 status=0
  shift
  as "$L" timeout --kill-after=1 20 "$script" "$@" </dev/null \
    > "$work/out" 2> "$work/err" || status=$?
  case $status in
    124|137) fail "The run with \`$*\` did not finish in 20 seconds." ;;
  esac
  (( status == expected )) ||
    fail "With \`$*\` the status was $status, expected $expected."
  if (( expected )); then
    [[ ! -s $work/out ]] ||
      fail "With \`$*\` there was output on standard output."
    [[ -s $work/err ]] ||
      fail "With \`$*\` there was no message on standard error."
  else
    [[ -s $work/out ]] ||
      fail "With \`$*\` there was nothing on standard output."
    [[ ! -s $work/err ]] ||
      fail "With \`$*\` there was a message on standard error."
  fi
}

compare_hours() {
  local problem
  stage "A row for every hour"
  note "Comparing $1 with $2."
  run_days 0 "$1" "$2"
  problem=$(awk '
    NF != 3 {
      print "Line " NR " has " NF " fields, expected three."
      bad=1; exit
    }
    $1 !~ /^[0-9][0-9]$/ || $1+0 != NR-1 {
      printf "Line %d starts with `%s`, expected %02d.",NR,$1,NR-1
      bad=1; exit
    }
    END {if (!bad && NR != 24) print "The report has " NR " lines."}
  ' "$work/out") || fail "Cannot read the hourly report."
  [[ -z $problem ]] || fail "$problem"

  stage "Hourly means in argument order"
  # Key by input number and hour, independently of the learner's join.
  problem=$(awk -F, '
    FNR == 1 {day++; next}
    {
      h=substr($1,12,2)+0
      sum[day,h]+=$2
      n[day,h]++
    }
    END {
      for (h=0; h<24; h++) {
        getline row < report
        split(row,field," ")
        for (d=1; d<=2; d++) {
          got=field[d+1]
          if (n[d,h]) {
            want=sprintf("%.1f",sum[d,h]/n[d,h])
            diff=got-want
            if (got ~ /^[+]?[0-9]+([.][0-9]+)?$/ &&
                diff>=-0.100001 && diff<=0.100001) continue
          } else {
            want="-"
            if (got==want) continue
          }
          printf "Hour %02d, day %d: got `%s`, expected `%s`.",
            h,d,got,want
          exit
        }
      }
    }
  ' report="$work/out" "$READINGS/$1.csv" "$READINGS/$2.csv") ||
    fail "The daily files could not be compared with the report."
  [[ -z $problem ]] || fail "$problem"
}

check_compare() {
  local script="$HOME_L/bin/compare-days" other extra
  local days=(2026-12-{01..07} 2026-12-{09..11} 2026-12-{13..28})
  other=${days[RANDOM % ${#days[@]}]}
  stage "An executable in ~/bin"
  [[ -f $script ]] || fail 'There is no file `~/bin/compare-days`.'
  as "$L" test -x "$script" || fail 'Learner cannot run `compare-days`.'
  cd /var/tmp || fail 'Cannot enter `/var/tmp`.'
  work=$(mktemp -d /run/compare.XXXXXX) || fail "Cannot capture output."
  trap 'rm -f -- "$work"/{out,err,before}; rmdir -- "$work"' EXIT
  tmp_names > "$work/before"

  stage "Help on standard output"
  run_days 0 --help
  grep -q '[[:alnum:]]' "$work/out" || fail "The help contains no text."

  compare_hours "$other" 2026-12-12
  compare_hours 2026-12-12 "$other"

  stage "Wrong arguments and a missing daily file"
  run_days 2 "$other"
  run_days 2 2026-02-30 "$other"
  run_days 1 "$other" 2026-11-29

  stage "No new files in /tmp"
  if IFS= read -r -d '' extra < <(
    comm -z -13 "$work/before" <(tmp_names)
  ); then
    fail "The script left \`$extra\` in /tmp."
  fi

}
