# Lab 1.4: completion, history and keys.

check_history() {
  local seen size file format

  stage "Your \`.bashrc\` still has its other settings"
  grep -q "alias ls=" "$HOME_L/.bashrc" 2>/dev/null || fail "\`~/.bashrc\` has lost what was in it. A single \`>\` empties a file before it writes. The original is \`/etc/skel/.bashrc\`."

  # Ask a new login shell of the learner's, not the one on the screen, which started before the file was changed.
  seen=$(as "$L" env -i HOME="$HOME_L" USER="$L" TERM=dumb PATH=/usr/bin bash -lic 'printf "<%s|%s|%s>" "$HISTSIZE" "$HISTFILESIZE" "$HISTTIMEFORMAT"' 2>/dev/null)
  seen=${seen##*<}
  IFS='|' read -r size file format <<< "${seen%>*}"

  stage "A new shell remembers at least 50,000 commands"
  enough "$size" || fail "In a new shell \`HISTSIZE\` is \`$size\`."

  stage "The history file keeps at least as many"
  enough "$file" || fail "In a new shell \`HISTFILESIZE\` is \`$file\`."

  stage "Each command has its date and time"
  [ -n "$format" ] || fail "In a new shell \`HISTTIMEFORMAT\` is empty."
  [[ $format == *%[FcDdj]* && $format == *%[TcRrXHs]* ]] || fail "\`HISTTIMEFORMAT\` is \`$format\`. It needs a code for the date, such as \`%F\`, and one for the time, such as \`%T\`."
}

# bash reads an empty size, or one below zero, as "no limit".
enough() { [[ $1 =~ ^-?[0-9]*$ ]] && { [ -z "$1" ] || [ "$1" -lt 0 ] || [ "$1" -ge 50000 ]; }; }
