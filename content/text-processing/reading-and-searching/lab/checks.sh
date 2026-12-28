# Lab 4.1: reading and searching text.

answer_storm() { grep -m1 gale "$READINGS/2026-12-08.csv" | cut -c12-19; }
answer_readings_of_day() { tail -n +2 "$READINGS/2026-12-08.csv" | wc -l; }
answer_count() { grep -c gale "$READINGS/2026-12-08.csv"; }
answer_problems() { grep -c retry "$READINGS/2026-12-28.csv"; }

check_gales() {
  local file=$HOME_L/gales.txt problem first

  stage "The file \`gales.txt\` contains readings"
  [[ -e $file ]] || fail "There is no file \`~/gales.txt\` yet."
  [[ -s $file ]] || fail "The file \`~/gales.txt\` is empty. Run the \`grep\` command without \`> ~/gales.txt\` first, and check that you see lines on the screen."
  as "$L" test -r "$file" || fail "You do not have permission to read \`~/gales.txt\`. Delete the file and create it again."
  first=$(grep -m1 -E '\.csv[:-]' "$file")
  [[ -z $first ]] || fail "The lines begin with the name of a file, for example \`${first:0:36}\`. The option \`-h\` leaves out the names."
  first=$(grep -m1 -E '^[0-9]+[:-]20[0-9]{2}-' "$file")
  [[ -z $first ]] || fail "The lines begin with a line number, for example \`${first:0:36}\`. Leave out the option \`-n\`."

  stage "All lines are readings with \`gale\`"
  first=$(grep -v -m1 ',gale$' "$file")
  [[ -z $first ]] || fail "This line is not a reading with \`gale\`: \`$first\`. Lines like this one appear if you use the options \`-C\`, \`-A\`, \`-B\` or \`-v\`."

  stage "The lines are in the order of time, and each one appears once"
  LC_ALL=C sort -cu -k1,1 -t, "$file" 2>/dev/null ||
    fail "A line appears twice, or an older reading comes after a newer one. If you used \`>>\`, the lines were added to those of an earlier attempt. A single \`>\` starts with an empty file."

  stage "The list is complete"
  problem=$(grep -h gale "$READINGS"/*.csv | awk -F, '
    FILENAME == "-" { row[FNR] = $0; time[FNR] = $1; n = FNR; next }
    $0 != row[FNR] {
      if (FNR > n) print "There is a line too many, which begins with `" $1 "`"
      else print "The reading `" time[FNR] "` is missing or has been changed"
      bad = 1
      exit
    }
    END { if (!bad && FNR < n) print "The list ends too early. The next reading would be `" time[FNR+1] "`" }
  ' - "$file")
  [[ -z $problem ]] || fail "$problem. Search all files that end in \`.csv\`."
}
