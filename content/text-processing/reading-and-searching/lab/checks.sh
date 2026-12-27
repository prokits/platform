answer_first() {
  grep -m1 gale "$READINGS/2026-12-20.csv" | cut -c12-19
}

answer_count() {
  grep -c gale "$READINGS/2026-12-08.csv"
}

check_gales() {
  local file="$HOME_L/gales.txt" problem
  stage "A file of readings"
  [[ -f $file && -s $file ]] || fail "There is no non-empty file at \`~/gales.txt\`."
  as "$L" test -r "$file" || fail "You cannot read \`~/gales.txt\`."
  if grep -qE '\.csv[:-]|^[0-9]+[:-]20[0-9]{2}-' "$file"; then
    fail "A file name or line number comes before the timestamp."
  fi

  stage "Only gale readings"
  if grep -qv ',gale$' "$file"; then
    fail "At least one line does not end in \`,gale\`. Headers and neighbouring readings count as extra lines."
  fi

  stage "Time order without repeats"
  LC_ALL=C sort -cu -k1,1 -t, "$file" 2>/dev/null ||
    fail "A timestamp repeats or comes before the previous one."

  stage "Every daily gale line, unchanged"
  problem=$(grep -h gale "$READINGS"/*.csv | awk -F, '
    FILENAME == "-" { row[FNR] = $0; time[FNR] = $1; n = FNR; next }
    $0 != row[FNR] {
      if (FNR > n) print "An extra reading starts at " $1
      else print "Line " FNR " differs from the reading at " time[FNR]
      bad = 1
      exit
    }
    END { if (!bad && FNR < n) print "The file ends before the reading at " time[FNR+1] }
  ' - "$file")
  [[ -z $problem ]] || fail "$problem."
}
