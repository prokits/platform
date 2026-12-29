# Project 4.7: a report from raw data. Every check runs the learner's program on two small daily files of its own.

sample_days() {
  cat > "$1/2026-12-01.csv" <<'DAY'
time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag
2026-12-01T23:58:50Z,7,9.8,210,6,1010,1,ok
2026-12-01T23:59:00Z,29,41.2,210,6,1010,1,gale
DAY
  cat > "$1/2026-12-02.csv" <<'DAY'
time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag
2026-12-02T00:00:10Z,27,40.8,210,6,1010,1,gale
2026-12-02T00:01:10Z,7,12.5,210,6,1010,1,retry
2026-12-02T00:02:00Z,9
2026-12-02T00:30:10Z,26,34.0,210,6,1010,1,gale
DAY
}

# Runs the program and keeps what it prints in $output.
run_report() {
  local script=$HOME_L/report/make-report.sh dir status=0 errors
  [[ -f $script ]] || fail "There is no file \`~/report/make-report.sh\` yet. Create it with \`nano make-report.sh\` in the directory \`~/report\`."
  as "$L" test -x "$script" || fail "The file \`~/report/make-report.sh\` may not be run as a program yet. Run \`chmod +x make-report.sh\`."
  dir=$(mktemp -d "/tmp/two days.XXXXXX") || fail "The check could not create its test directory. Choose \"Reset the machine\" in the menu above the terminal."
  sample_days "$dir"
  chmod 755 "$dir"
  errors=$(mktemp)
  output=$(set -o pipefail; as "$L" timeout --kill-after=1 15 "$script" "$dir" < /dev/null 2> "$errors" | head -c 65536) || status=$?
  rm -- "$dir"/*.csv
  rmdir -- "$dir"
  errors=$(head -c 2000 "$errors" | grep -m1 .; rm -- "$errors")
  [[ $errors != *"too many arguments"* ]] || fail "The program cannot go into a directory whose name contains a space. Write quotation marks around \`\$1\` in the second line: \`cd -- \"\$1\"\`."
  case $status in
    0) ;;
    124 | 137) fail "The check ran your program on a directory with two very short files, but it had not finished after 15 seconds. Check two things in your program. The second line should go to the directory \`\"\$1\"\`, and not always to the same directory. The last line should contain the names of the files, \`*.csv\`, because otherwise \`awk\` waits for input from the keyboard." ;;
    141) fail "The program printed more than 64 KiB for two very short files. It probably prints every line that it reads." ;;
    *) fail "The program ended with an error when the check ran it on a test directory.${errors:+ The message was: \`${errors:0:200}\`}" ;;
  esac
  [[ -n $output ]] || fail "The program did not print anything when the check ran it on a test directory.${errors:+ There was an error message: \`${errors:0:200}\`}"
}

# records KIND EXPLANATION < LINES: the report has exactly these lines of this kind, in any order.
records() {
  local problem
  problem=$(awk -v kind="$1" '
    NF == 0 { next }
    { $1 = $1 }
    FILENAME == "-" { want[++n] = $0; next }
    $1 == kind { got[++m] = $0; count[$0]++ }
    END {
      for (i = 1; i <= n; i++) if (count[want[i]]) count[want[i]]--; else if (!missing) missing = want[i]
      if (missing) printf "The line `%s` is missing. ", missing
      for (i = 1; i <= m; i++) if (count[got[i]]) { printf "Your program printed `%s`, which is not right. ", substr(got[i], 1, 100); break }
    }
  ' - <(printf '%s\n' "$output"))
  [[ -z $problem ]] || fail "The check ran your program on two short test files. $problem$2"
}

check_totals() {
  local output
  stage "The report counts the days and the readings"
  run_report
  records days "There were two files. Use \`ARGC - 1\` for the number of files." <<< 'days 2'
  records readings "There were five complete readings, two headers and one line that was cut off. Only complete readings should be counted." <<< 'readings 5'
  records bad "The fourth line of the second file was cut off. The program should print its number in this file, which is \`FNR\`." <<< 'bad 2026-12-02.csv 4'
  stage "The report names the strongest gust and its time"
  records gust "Compare the third column, \`\$3\`, with the highest gust so far, and remember the time \`\$1\` together with it." <<< 'gust 41.2 2026-12-01T23:59:00Z'
}

check_gaps() {
  local output
  stage "The report finds every gap of more than 60 seconds"
  run_report
  records gap "There was one gap over midnight and one of 29 minutes. Two of the readings were exactly 60 seconds apart, and this does not count as a gap." << 'EXPECTED'
gap 2026-12-01T23:59:00Z 2026-12-02T00:00:10Z 70
gap 2026-12-02T00:01:10Z 2026-12-02T00:30:10Z 1740
EXPECTED
}

check_gales() {
  local output
  stage "The report finds every gale"
  run_report
  records gale "The first gale went on over midnight. Exactly 30 minutes later there was one more \`gale\` reading, which is a new gale of 0 seconds. It was the last one, so it has to be printed in the part after \`END\`." << 'EXPECTED'
gale 2026-12-01T23:59:00Z 2026-12-02T00:00:10Z 70
gale 2026-12-02T00:30:10Z 2026-12-02T00:30:10Z 0
EXPECTED
}

answer_hour() {
  awk -F, 'FNR > 1 {
    t = $1
    gsub(/[-T:Z]/, " ", t)
    now = mktime(t)
    if (last && now - last > 60) { print substr(before, 12, 2) + 0; exit }
    last = now
    before = $1
  }' "$READINGS/2026-12-26.csv"
}
