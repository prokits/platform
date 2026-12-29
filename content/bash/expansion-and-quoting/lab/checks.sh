answer_lines() {
  wc -l < "$HOME_L/quoting/$(cat "$HOME_L/quoting/name")"
}

check_copy() {
  local dir=$HOME_L/quoting day copy other
  day=$(today)
  copy="$dir/gust log $day.csv"

  stage "There is a copy with today's date in its name"
  [[ -d $dir ]] ||
    fail "The directory \`~/quoting\` does not exist any more. Load the page again to get it back."
  if [[ ! -f $copy ]]; then
    # The usual accidents: single quotes, no space, or a date in another form.
    for other in "$dir/"*'$('*; do
      [[ -e $other ]] &&
        fail "There is a file with the name \`${other##*/}\`. In single quotes, bash does not insert the date. Use double quotes, and delete this file."
    done
    for other in "$dir/"*"$day"*; do
      [[ -e $other ]] &&
        fail "There is a file with the name \`${other##*/}\`, but the name should be \`gust log $day.csv\`. Check the spaces and the ending. You can rename the file with \`mv\`."
    done
    fail "There is no file \`gust log $day.csv\` in \`~/quoting\` yet. If \`cp\` printed an error message, one of the two names was probably cut at a space."
  fi

  stage "The copy has the same contents as the original"
  [[ -f "$dir/gust log.csv" ]] ||
    fail "The file \`gust log.csv\` is missing. You should copy it with \`cp\`, and not rename it with \`mv\`. You can get it back with \`cp\` from your copy."
  cmp -s "$dir/gust log.csv" "$copy" ||
    fail "The contents of \`gust log $day.csv\` are different from \`gust log.csv\`. Copy the file once more."
  note "The copy \`gust log $day.csv\` has the same contents as the original."
}
