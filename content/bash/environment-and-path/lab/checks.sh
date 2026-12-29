answer_hello() {
  as "$L" /bin/bash -lc 'command -v hello'
}

# What a new login shell of the learner has: PATH, EDITOR as other programs see it, and where it finds ls.
# Descriptor 3 keeps greetings from the startup files out of the result.
login_shell() {
  (cd /tmp && as "$L" env -u EDITOR /bin/bash -lc '
    printf "%s\n" "$PATH" "$(/usr/bin/printenv EDITOR)" "$(type -P ls)" "${EDITOR-}" >&3
  ' 3>&1 >/dev/null 2>/dev/null)
}

check_editor() {
  local dir count=0
  local -a rows dirs
  mapfile -t rows < <(login_shell)

  stage "A new login finds the programs"
  ((${#rows[@]})) ||
    fail "A new login shell does not start properly. There is probably a mistake in \`~/.profile\`. Copy the old file back with \`cp ~/.profile.old ~/.profile\`, and try again."
  [[ ${rows[2]} ]] ||
    fail "In a new login shell, bash does not find \`ls\` any more. The old directories are missing in \`PATH\`. A line that changes it must contain \`\$PATH\` at the end: \`PATH=\"\$HOME/bin:\$PATH\"\`."
  IFS=: read -ra dirs <<< "${rows[0]}"
  for dir in "${dirs[@]}"; do
    [[ $dir != '~/bin' ]] ||
      fail "One entry in \`PATH\` is the text \`~/bin\`. In double quotes, bash does not replace the \`~\`. Write \`\$HOME/bin\` instead."
    [[ $dir != /* || ! $dir -ef $HOME_L/bin ]] || ((count += 1))
  done
  ((count)) ||
    fail "In a new login shell, the directory \`~/bin\` is not in \`PATH\`. The lines for it in \`~/.profile\` are probably missing. Copy the old file back with \`cp ~/.profile.old ~/.profile\`."
  ((count == 1)) ||
    fail "In a new login shell, the directory \`~/bin\` is in \`PATH\` $count times. \`~/.profile\` adds it already, so you can remove the line that you have added."

  stage "Programs know your editor"
  if [[ ! ${rows[1]} ]]; then
    [[ ! ${rows[3]} ]] ||
      fail "The variable \`EDITOR\` has the value \`${rows[3]}\`, but other programs do not see it. The word \`export\` is missing in front of it."
    fail "In a new login shell, there is no variable \`EDITOR\`. The line \`export EDITOR=nano\` should be at the end of \`~/.profile\`. The file \`~/.bashrc\` is not the right place, because only interactive shells use all of it."
  fi
  case ${rows[1]##*/} in
    nano|vim) ;;
    *) fail "The variable \`EDITOR\` has the value \`${rows[1]}\`. It should be \`nano\` or \`vim\`." ;;
  esac
  note "A new login shell passes \`EDITOR=${rows[1]}\` on to the programs that it starts."
}

check_today() {
  local before after actual
  local -a rows
  # An interactive shell in another directory. A reading can arrive in the meantime, so compare with both states of the file.
  before=$(tail -n 5 "$READINGS/$(today).csv")
  mapfile -t rows < <(
    cd /tmp && as "$L" /bin/bash -ic 'type -t today >&3; ls -d / >&3; today >&3' 3>&1 >/dev/null 2>/dev/null
  )
  after=$(tail -n 5 "$READINGS/$(today).csv")

  stage "There is a command today"
  [[ ${rows[0]} == alias || ${rows[0]} == function ]] ||
    fail "In a new interactive shell, there is no command \`today\`. The function should be at the end of \`~/.bashrc\`. Check the file with \`bash -n ~/.bashrc\`. If this prints nothing, there is no mistake in the form of the file."
  [[ ${rows[1]} == / ]] ||
    fail "In a new interactive shell, bash does not find \`ls\` any more. A line in \`~/.bashrc\` has probably changed \`PATH\`. Copy the old file back with \`cp ~/.bashrc.old ~/.bashrc\`, and add only the function."

  stage "It prints the last five measurements of today"
  printf -v actual '%s\n' "${rows[@]:2}"
  if [[ $actual != "$before"$'\n' && $actual != "$after"$'\n' ]]; then
    ((${#rows[@]} > 2)) ||
      fail "The command \`today\` printed no measurements. Run it in a new shell to see the message. The path should be \`/var/lib/station/readings\`, followed by the date and \`.csv\`."
    fail "The command \`today\` printed something, but not the last five lines of today's file. The first line was \`${rows[2]}\`. Compare your function with the one in the lesson."
  fi
  note "In a new shell, \`today\` printed the last five lines of \`$(today).csv\`."
}
