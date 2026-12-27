check_pipeline() {
  local script="$HOME_L/last-gales" day file i
  local -a got expected

  stage "One saved pipeline"
  [ -f "$script" ] || fail "There is no file \`~/last-gales\`."
  awk 'NF && !/^[[:space:]]*#/ { lines++; pipe = index($0, "|") } END { exit !(lines == 1 && pipe) }' "$script" ||
    fail "\`~/last-gales\` needs one line of commands joined by a pipe, not the output of the commands."
  as "$L" bash -n "$script" 2>/dev/null || fail "bash reports a syntax error in \`~/last-gales\`."

  cd "$HOME_L" || fail "Your home directory is missing."
  for day in 08 20; do
    stage "Last three gale times on ${day#0} December"
    file="$READINGS/2026-12-$day.csv"
    mapfile -t expected < <(awk -F, '$NF == "gale" { print $1 }' "$file" | tail -n 3)
    # Bound a mistaken pipeline that never stops or prints the entire file.
    mapfile -t got < <(as "$L" timeout 6 bash "$script" < "$file" 2>/dev/null | head -c 4096)
    ((${#got[@]})) || fail "The pipeline printed nothing for ${day#0} December."
    ((${#got[@]} >= 3)) || fail "The pipeline printed only ${#got[@]} of the three times."
    ((${#got[@]} == 3)) || fail "The pipeline printed more than three lines."
    for i in 0 1 2; do
      [[ ${got[i]} != *,* ]] || fail "The output still contains commas. Each line should have only the time field."
      [[ ${got[i]} == "2026-12-$day"* ]] || fail "Line $((i+1)) does not start with the date of the file on standard input."
      [[ ${got[i]} == "${expected[i]}" ]] || fail "Line $((i+1)) differs from the last three gale readings in time order. The last one is \`${expected[2]}\`."
    done
  done
}
