# Small, fixed inputs let each check compare exact counts while today's file grows.
sample_days() {
  cat > "$1/2026-12-01.csv" <<'DAY'
time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag
2026-12-01T23:58:50Z,7,9.8,210,6,1010,1,ok
2026-12-01T23:59:00Z,29,41.2,210,6,1010,1,gale
DAY
  cat > "$1/2026-12-02.csv" <<'DAY'
time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag
2026-12-02T00:00:10Z,27,41.2,210,6,1010,1,gale
time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag
2026-12-02T00:01:10Z,7,12.5,210,6,1010,1,retry
2026-12-02T00:02:00Z,9,?,210,6,1010,1,ok
2026-12-02T00:30:10Z,26,34.0,210,6,1010,1,gale
DAY
}

other_days() {
  cat > "$1/2026-11-30.csv" <<'DAY'
2026-11-30T23:59:00Z,28,37.6,180,7,1001,2,gale
DAY
  cat > "$1/2026-12-01.csv" <<'DAY'
time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag
2026-12-01T00:00:10Z,8,12.7,180,7,1001,2,ok
2026-12-01T00:00:20Z,28,39.1,180,7,1001,2,gale
DAY
  printf '2026-12-01T00:00:30Z,31,52.3' >> "$1/2026-12-01.csv"
  : > "$1/2026-12-02.csv"
  cat > "$1/2026-12-03.csv" <<'DAY'
time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag
2026-12-03T00:00:30Z,7,9.1,180,7,1001,2,ok
time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag
2026-12-03T00:00:40Z,9,?,180,7,1001,2,ok
DAY
}

run_report() {
  local script="$HOME_L/report/make-report.sh" dir status=0
  [[ -f $script ]] || fail "There is no file \`~/report/make-report.sh\`."
  as "$L" test -x "$script" || fail "\`make-report.sh\` is not executable by learner."
  dir=$(mktemp -d "/tmp/$1.XXXXXX") || fail "The test directory could not be created."
  if [[ $1 == sample ]]; then
    sample_days "$dir"
  else
    other_days "$dir"
  fi
  chmod 755 "$dir"
  # Bound both a stalled process and a program that prints every input line.
  output=$(set -o pipefail
    as "$L" timeout --kill-after=1 15 "$script" "$dir" </dev/null 2>/dev/null |
      head -c 65536) || status=$?
  rm -- "$dir"/*.csv
  rmdir -- "$dir"
  case $status in
    0) ;;
    124|137) fail "The report did not finish within 15 seconds on a few readings." ;;
    141) fail "The report printed over 64 KiB for a few readings." ;;
    *) fail "The report exited with status $status for \`$dir\`." ;;
  esac
  [[ -n $output ]] || fail "The report printed nothing on standard output."
}

# Compare only the requested records, including duplicates, in either order.
records() {
  local problem
  problem=$(awk -v kind="$1" '
    NF == 0 {next}
    {$1=$1}
    FILENAME == "-" {want[++n]=$0; next}
    kind == "all" || $1 == kind {got[++m]=$0; count[$0]++}
    END {
      for (i=1; i<=n; i++)
        if (count[want[i]]) count[want[i]]--
        else if (!missing) missing=want[i]
      if (missing) printf "Missing `%s`. ", missing
      for (i=1; i<=m; i++) if (count[got[i]]) {
        printf "Unexpected `%s`.", substr(got[i],1,100)
        break
      }
    }
  ' - <(printf '%s\n' "$output")) || fail "The output could not be compared."
  [[ -z $problem ]] || fail "$problem $2"
}

check_totals() {
  local output
  stage "Days and valid readings in two files"
  run_report sample
  records days "Each daily file counts once." <<< 'days 2'
  records readings "Headers and a non-numeric gust are not readings." <<< 'readings 5'
  stage "First occurrence of the strongest gust"
  records gust "The two highest gusts tie across midnight." <<< 'gust 41.2 2026-12-01T23:59:00Z'
}

check_gaps() {
  local output
  stage "Intervals over 60 seconds, including midnight"
  run_report sample
  records gap "Only recorded readings bound a gap. Exactly 60 seconds does not count." <<'EXPECTED'
gap 2026-12-01T23:59:00Z 2026-12-02T00:00:10Z 70
gap 2026-12-02T00:01:10Z 2026-12-02T00:30:10Z 1740
EXPECTED
}

check_gales() {
  local output
  stage "Overnight gale and a final isolated gale reading"
  run_report sample
  records gale "Midnight falls inside the first gale. The last gale reading comes exactly 30 minutes after the previous one." <<'EXPECTED'
gale 2026-12-01T23:59:00Z 2026-12-02T00:00:10Z 70
gale 2026-12-02T00:30:10Z 2026-12-02T00:30:10Z 0
EXPECTED
}

check_directory() {
  local output
  stage "Complete report on a path containing a space"
  run_report "other days"
  records all "One day is empty. The rejected rows are a cut line, a repeated header and a non-numeric gust." <<'EXPECTED'
days 4
readings 4
gust 39.1 2026-12-01T00:00:20Z
bad 2026-12-01.csv 4
bad 2026-12-03.csv 3
bad 2026-12-03.csv 4
gap 2026-11-30T23:59:00Z 2026-12-01T00:00:10Z 70
gap 2026-12-01T00:00:20Z 2026-12-03T00:00:30Z 172810
gale 2026-11-30T23:59:00Z 2026-12-01T00:00:20Z 80
EXPECTED
}

answer_hour() {
  awk -F, 'FNR>1 {
    t=$1
    gsub(/[-T:Z]/," ",t)
    now=mktime(t)
    if (last && now-last>60) {print substr(before,12,2)+0; exit}
    last=now
    before=$1
  }' "$READINGS/2026-12-26.csv"
}

check_notes() {
  local file="$HOME_L/report/notes.txt"
  stage "Investigation note names the hour or the gap"
  [[ -f $file && -s $file ]] || fail "There is no non-empty \`~/report/notes.txt\`."
  as "$L" grep -Eiq 'gap|missing|break|interruption|outage|pause|03:|(^|[^0-9])0?3([^0-9]|$)|three' "$file" ||
    fail "The note does not mention the recurring gap or the hour it starts."
}
