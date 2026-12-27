# Lab 1.1: commands, options and the manual.

answer_config_size() { stat -c %s /etc/hostname; }

answer_sort_by_extension() { printf '%s\n' -X --sort=extension 'ls -X' 'ls --sort=extension'; }

check_largest() {
  local want given first
  # The daily files, largest first: the first three names are the answer.
  want=$(cd "$READINGS" && ls -S -- *-*-*.csv | head -n 3)

  stage "\`largest.txt\` is in your home directory"
  [ -f "$HOME_L/largest.txt" ] || fail "There is no file \`/home/learner/largest.txt\` yet."
  [ -s "$HOME_L/largest.txt" ] || fail "The file is there, but it is empty."

  stage "It holds three names of daily files"
  # Names may be on one line or on three, with or without their directory.
  given=$(tr -s ' \t,' '\n' < "$HOME_L/largest.txt" | sed 's,.*/,,; /^$/d')
  first=$(grep -m 1 'csv\.gz$' <<< "$given")
  [ -z "$first" ] || fail "\`$first\` is a whole month, compressed. The daily files end in \`.csv\`."
  first=$(grep -v -m 1 -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}\.csv$' <<< "$given")
  [ -z "$first" ] || fail "\`$first\` is not the name of a daily file. They look like \`2026-12-28.csv\`."
  [ "$(wc -l <<< "$given")" -eq 3 ] || fail "It holds $(wc -l <<< "$given") names, and the task asks for three."

  stage "They are the three largest"
  first=$(grep -v -x -m 1 -F "$want" <<< "$given")
  [ -z "$first" ] || fail "\`$first\` is not one of the three largest."

  stage "The largest is first"
  [ "$given" = "$want" ] || fail "The names are right, but they are not in order of size."
}
