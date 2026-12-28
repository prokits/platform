# Lab 3.5: change a setting in a copy.

check_settings() {
  local original=/etc/station/station.conf copy=$HOME_L/station.conf.new count swap

  stage "There is a copy called \`station.conf.new\` in your home directory"
  [ -f "$copy" ] || fail "There is no file \`~/station.conf.new\` yet. You can create it with \`cp /etc/station/station.conf ~/station.conf.new\`."
  [ -s "$copy" ] || fail "The file \`~/station.conf.new\` is empty. Copy the original again with \`cp /etc/station/station.conf ~/station.conf.new\`."
  [ ! "$copy" -ef "$original" ] || fail "\`~/station.conf.new\` is a link to the original file. Delete it with \`rm\`, and create a copy with \`cp\`."

  stage "The copy says \`units = metric\`"
  count=$(grep -Ec '^[[:space:]]*units[[:space:]]*=' "$copy")
  [ "$count" -ge 1 ] || fail "The copy does not contain a line that begins with \`units =\` any more. Copy the original again and change only the word \`imperial\`."
  [ "$count" = 1 ] || fail "The copy contains $count lines that begin with \`units =\`. Change the line that is already there, and do not add a new one."
  if grep -qx 'units = imperial' "$copy"; then
    fail "The file on the disk still says \`units = imperial\`. If you have changed it in the editor, you may have forgotten to save it."
  fi
  grep -qx 'units = metric' "$copy" || fail "The line is \`$(grep -E '^[[:space:]]*units[[:space:]]*=' "$copy")\`. It should be exactly \`units = metric\`, with one space on each side of the equals sign."

  stage "Everything else is the same as in the original"
  cmp -s <(sed 's/^units = imperial$/units = metric/' "$original") "$copy" ||
    fail "There is another difference between the two files. Run \`diff -u /etc/station/station.conf ~/station.conf.new\` and look at the lines that begin with a plus or a minus sign."

  stage "The editor is closed"
  for swap in "$HOME_L"/.station.conf.new.s[uvw][a-z]; do
    [ ! -f "$swap" ] || fail "There is still a swap file, \`~/${swap##*/}\`. This means that Vim still has the file open. Leave Vim with \`:wq\` or \`:q!\`."
  done
}
