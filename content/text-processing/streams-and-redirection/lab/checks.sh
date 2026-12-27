check_streams() {
  local counts="$HOME_L/counts" errors="$HOME_L/errors" audit="$HOME_L/audit"
  local files=(2026-12-12.csv 2026-11-29.csv)
  cd "$READINGS" || fail "The readings directory is missing."

  stage "The counts without the error"
  [ -f "$counts" ] || fail "There is no file \`~/counts\`."
  if grep -q '2026-11-29' "$counts"; then
    fail "\`~/counts\` includes the message about the missing file."
  fi
  cmp -s "$counts" <(wc -l "${files[@]}" 2>/dev/null) ||
    fail "\`~/counts\` differs from standard output. It should have the count for 12 December and the total, including the spacing from \`wc\`."

  stage "The error without the counts"
  [ -f "$errors" ] || fail "There is no file \`~/errors\`."
  [ -s "$errors" ] || fail "\`~/errors\` is empty. One of the two daily files is missing."
  cmp -s "$errors" <(wc -l "${files[@]}" 2>&1 >/dev/null) ||
    fail "\`~/errors\` should contain only the diagnostic about 29 November."

  stage "Both streams in write order"
  [ -f "$audit" ] || fail "There is no file \`~/audit\`."
  if cmp -s "$audit" "$counts"; then
    fail "\`~/audit\` has the counts but no diagnostic. Descriptor 2 did not reach the file."
  fi
  cmp -s "$audit" <(wc -l "${files[@]}" 2>&1) ||
    fail "\`~/audit\` differs from the combined output. The diagnostic belongs between the count and the total."
}
