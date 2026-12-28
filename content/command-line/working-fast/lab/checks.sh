# Lab 1.4: completion, history and keys.

check_history() {
  local seen size format

  stage "The file \`.bashrc\` still has its other settings"
  grep -q "alias ls=" "$HOME_L/.bashrc" 2>/dev/null || fail "The file \`~/.bashrc\` has lost its old contents. This happens when you type a single \`>\`, because it empties the file before it writes. You can copy the original back from \`/etc/skel/.bashrc\`."

  # Ask a new login shell of the learner's, not the one on the screen, which started before the file was changed.
  seen=$(as "$L" env -i HOME="$HOME_L" USER="$L" TERM=dumb PATH=/usr/bin bash -lic 'printf "<%s|%s>" "$HISTSIZE" "$HISTTIMEFORMAT"' 2>/dev/null)
  seen=${seen##*<}
  IFS='|' read -r size format <<< "${seen%>*}"

  stage "A new shell shows the date and time of each command"
  [ -n "$format" ] || fail "In a new shell the setting \`HISTTIMEFORMAT\` is still empty."
  [[ $format == *%[FcDdj]* && $format == *%[TcRrXHs]* ]] || fail "In a new shell \`HISTTIMEFORMAT\` is \`$format\`. It needs a code for the date, such as \`%F\`, and a code for the time, such as \`%T\`."

  enough "$size" || note "A new shell still remembers only $size commands. If you want more, add the two settings from the last step as well."
}

# bash reads an empty size, or one below zero, as "no limit".
enough() { [[ $1 =~ ^-?[0-9]*$ ]] && { [ -z "$1" ] || [ "$1" -lt 0 ] || [ "$1" -ge 50000 ]; }; }
