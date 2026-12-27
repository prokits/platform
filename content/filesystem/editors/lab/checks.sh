check_settings() {
  local original=/etc/station/station.conf copy="$HOME_L/station.conf.new" count swap

  stage "A separate copy in your home directory"
  [ -f "$copy" ] || fail "There is no file called \`~/station.conf.new\`."
  [ ! "$copy" -ef "$original" ] || fail "Both names refer to the same file."

  stage "One units line"
  count=$(grep -Ec '^[[:space:]]*units[[:space:]]*=' "$copy")
  [ "$count" = 1 ] || fail "The copy has $count settings named \`units\`."

  stage "The saved value is metric"
  if grep -qx 'units = imperial' "$copy"; then
    fail "The copy on disk still says \`units = imperial\`."
  fi
  grep -qx 'units = metric' "$copy" || fail "The units line differs from \`units = metric\`, including the spaces."

  stage "No other differences"
  cmp -s <(sed 's/^units = imperial$/units = metric/' "$original") "$copy" ||
    fail "Something else changed too. The comments, spacing and final newline all count."

  stage "No swap file for the copy"
  for swap in "$HOME_L"/.station.conf.new.s[uvw][a-z]; do
    [ ! -f "$swap" ] || fail "\`~/${swap##*/}\` is still there. Vim may still have the copy open."
  done
}
