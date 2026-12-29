# Lab 4.2: standard streams and redirection.

answer_station_files() { find /etc -name 'station*' 2>/dev/null | wc -l; }

check_list() {
  local found=$HOME_L/conf-files.txt problems=$HOME_L/problems.txt first

  stage "The file \`conf-files.txt\` contains the list"
  [[ -f $found ]] || fail "There is no file \`~/conf-files.txt\` yet."
  [[ -s $found ]] || fail "The file \`~/conf-files.txt\` is empty. Run the \`find\` command without the redirections first, and check that you see paths on the screen."
  ! grep -q '^find: ' "$found" || fail "The file \`~/conf-files.txt\` contains error messages. They should go into the file \`problems.txt\`, so use \`2>\` for them."
  first=$(LC_ALL=C sort -u "$found" | LC_ALL=C comm -23 <(expected) - | head -n 1)
  [[ -z $first ]] || fail "The path \`$first\` is missing from \`~/conf-files.txt\`. Search the whole directory \`/etc\` for the pattern \`'*.conf'\`, and put the pattern between quotes."
  first=$(LC_ALL=C sort -u "$found" | LC_ALL=C comm -13 <(expected) - | head -n 1)
  [[ -z $first ]] || fail "The line \`$first\` in \`~/conf-files.txt\` does not belong there. The list should contain only paths in \`/etc\` that end in \`.conf\`."

  stage "The file \`problems.txt\` contains the error messages"
  [[ -f $problems ]] || fail "There is no file \`~/problems.txt\` yet. Add a second redirection, which begins with \`2>\`."
  [[ -s $problems ]] || fail "The file \`~/problems.txt\` is empty. \`find\` is not allowed to look into some of the directories, so there should be a few messages. Run \`find\` as an ordinary user, without \`sudo\`."
  first=$(grep -v -m1 '^find: ' "$problems")
  [[ -z $first ]] || fail "The file \`~/problems.txt\` contains the line \`$first\`, which is not an error message from \`find\`."
  grep -q 'Permission denied' "$problems" || fail "The messages in \`~/problems.txt\` do not say \`Permission denied\`. The first one is \`$(head -n 1 "$problems")\`. Check the directory after \`find\`."
}

# The list as the learner would get it.
expected() { as "$L" find /etc -name '*.conf' 2>/dev/null | LC_ALL=C sort -u; }
