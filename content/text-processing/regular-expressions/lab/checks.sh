# Lab 4.4: regular expressions.

answer_active() { grep -v '^#' /etc/ssh/sshd_config | grep -vc '^$'; }
answer_thirtyfour() { grep -Ec '^([^,]*,){2}34\.' "$READINGS/2026-12-08.csv"; }

check_pier() {
  local file=$HOME_L/strong-gusts.csv result
  # The readings of today go on arriving. A calm day adds nothing at 45 knots, so the list does not change.
  stage "The file contains readings"
  [[ -f $file ]] || fail "There is no file \`~/strong-gusts.csv\` yet. Its place is your home directory, so write the name as \`~/strong-gusts.csv\`."
  [[ -s $file ]] || fail "The file \`~/strong-gusts.csv\` is empty, so the pattern did not match any line. Test the pattern on the screen first, without \`> ~/strong-gusts.csv\`."
  ! grep -q '^[^,]*\.csv:' "$file" || fail "Each line of \`~/strong-gusts.csv\` begins with the name of a file. Add the option \`-h\` to \`grep\`."

  result=$(awk -F, '
    FILENAME == ARGV[1] {
      if ($1 == "time") extra = extra ? extra : "It contains a header line, which begins with `time`."
      else if (NF != 8) extra = extra ? extra : "The line `" $0 "` is not a complete reading. Leave out the option `-o`, which prints only a part of the line."
      else if ($3 + 0 < 45) extra = extra ? extra : "It contains the reading of " $1 ", but the gust was only " $3 " knots."
      if (seen[$0]++) twice = twice ? twice : "The reading of " $1 " is in it more than once. Use `>` and not `>>`."
      next
    }
    FNR > 1 && $3 + 0 >= 45 && !($0 in seen) && !missing { missing = "The reading of " $1 " is missing. Its gust was " $3 " knots." }
    END { print extra; print missing ? missing : twice }
  ' "$file" "$READINGS"/*.csv)

  stage "All of them have a gust of 45 knots or more"
  [[ -z ${result%%$'\n'*} ]] || fail "The file \`~/strong-gusts.csv\` is not right yet. ${result%%$'\n'*}"

  stage "No reading is missing"
  [[ $result != *$'\n'?* ]] || fail "The file \`~/strong-gusts.csv\` is not right yet. ${result#*$'\n'}"
}
