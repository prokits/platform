# Lab 4.3: pipes and pipelines.

answer_zip_programs() { ls /usr/bin | grep -c zip; }
answer_storm_end() { gale_time 20 tail | cut -c12-19; }

check_storm() {
  local file=$HOME_L/storm.txt first last
  local -a got
  first=$(gale_time 19 head) last=$(gale_time 20 tail)

  stage "The file \`storm.txt\` contains the beginning of the storm"
  [[ -f $file ]] || fail "There is no file \`~/storm.txt\` yet. Its place is your home directory, so write the name as \`~/storm.txt\`."
  [[ -s $file ]] || fail "The file \`~/storm.txt\` is empty. Run the first pipeline without \`> ~/storm.txt\`, and check that you see a time on the screen."
  mapfile -t got < <(grep -v '^[[:space:]]*$' "$file")
  [[ ${got[0]} != *,* ]] || fail "The first line of \`~/storm.txt\` contains the whole reading: \`${got[0]}\`. Add \`| cut -d, -f1\` at the end of the pipeline, so that only the time is left."
  if [[ ${got[0]} != "$first" ]]; then
    [[ ${got[0]} != "$last" ]] || fail "The file \`~/storm.txt\` begins with the end of the storm. If you used \`>\` both times, the second time replaced the first one. Use \`>\` for the first pipeline and \`>>\` for the second one."
    fail "The first line of \`~/storm.txt\` is \`${got[0]}\`. This is not the time of the first \`gale\` reading in the file \`2026-12-19.csv\`. Use \`head -n 1\` after \`grep\`."
  fi

  stage "It also contains the end of the storm"
  ((${#got[@]} > 1)) || fail "The file \`~/storm.txt\` has only one line. Run the second pipeline, and add its output to the file with \`>>\`."
  [[ ${got[1]} != *,* ]] || fail "The second line of \`~/storm.txt\` contains the whole reading: \`${got[1]}\`. Add \`| cut -d, -f1\` at the end of the pipeline, so that only the time is left."
  [[ ${got[1]} == "$last" ]] || fail "The second line of \`~/storm.txt\` is \`${got[1]}\`. This is not the time of the last \`gale\` reading in the file \`2026-12-20.csv\`. Use \`tail -n 1\` after \`grep\`."
  ((${#got[@]} == 2)) || fail "The file \`~/storm.txt\` has ${#got[@]} lines, but it should have only two. Create it again: use \`>\` for the first pipeline and \`>>\` for the second one."
}

# gale_time DAY head|tail: the time of the first or the last gale reading of a day in December.
gale_time() { awk -F, '$NF == "gale" { print $1 }' "$READINGS/2026-12-$1.csv" | "$2" -n 1; }
