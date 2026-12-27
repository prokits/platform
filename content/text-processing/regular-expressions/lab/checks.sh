answer_thirtyfour() {
  grep -Ec '^([^,]*,){2}34\.' "$READINGS/2026-12-08.csv"
}

check_gusts() {
  local file="$HOME_L/gust-pattern.txt" result status
  stage "A readable pattern file"
  [[ -f $file && -s $file ]] || fail "There is no non-empty file at \`~/gust-pattern.txt\`."
  as "$L" test -r "$file" || fail "You cannot read \`~/gust-pattern.txt\`."

  stage "An extended expression grep can read"
  # Keep only qualifying matches in memory, even when a blank pattern selects everything.
  result=$(
    as "$L" timeout 18 grep -Ehf "$file" "$READINGS"/*.csv 2>/dev/null | awk -F, '
      FILENAME == "-" {
        if ($3 + 0 >= 34) seen[$0] = 1
        else if (!extra) extra = $1 == "time" ? "A header matched." : "The gust at " $1 " is only " $3 " knots."
        next
      }
      FNR > 1 && $3 >= 34 && !($0 in seen) && !miss { miss = "The gust of " $3 " knots at " $1 " did not match." }
      END { if (extra) print "extra:" extra; else if (miss) print miss }
    ' - "$READINGS"/*.csv
    exit "${PIPESTATUS[0]}"
  )
  status=$?
  case $status in
    0|1) ;;
    124) fail "The search did not finish in 18 seconds." ;;
    *) fail "grep could not run the extended pattern in \`~/gust-pattern.txt\`." ;;
  esac

  stage "No headers or gusts below 34 knots"
  [[ $result != extra:* ]] || fail "${result#extra:}"

  stage "Every gust of at least 34 knots"
  [[ -z $result ]] || fail "$result"
}
