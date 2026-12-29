check_gusts() {
  local program=$HOME_L/gusts source=$HOME_L/gusts.c day want got start took
  stage "The program is built from the current source"
  [[ -x $program ]] || fail "There is no program \`~/gusts\`. Build it with \`gcc -g -O1 -o gusts gusts.c\`, and look at the messages of the compiler."
  [[ ! $source -nt $program ]] || fail "The file \`~/gusts.c\` is newer than the program \`~/gusts\`. After each change of the source, you have to build the program again: \`gcc -g -O1 -o gusts gusts.c\`."
  stage "The answers are still right"
  for day in 2027-01-08 2027-01-10 2027-01-11; do
    want=$(awk -F, 'NR > 1 && $3 + 0 > top { top = $3 + 0 } END { printf "%.1f", top }' "$READINGS/$day.csv")
    got=$(as learner timeout 15 "$program" "$READINGS/$day.csv" 2> /dev/null | awk '{ print $NF }')
    [[ $got == "$want" ]] || fail "For the day $day, the program prints \`${got:-nothing}\`, but the highest gust was \`$want\`. The \`0\` belongs to the end of the line, so that \`sscanf\` can still read the whole line."
  done
  stage "One day takes less than 0.4 seconds"
  start=$(date +%s%3N)
  as learner "$program" "$READINGS/2027-01-10.csv" > /dev/null
  took=$(( $(date +%s%3N) - start ))
  (( took < 400 )) || fail "The program needs $took milliseconds for one day. \`sscanf\` still measures the rest of the whole file for each line. The text has to end after the current line before \`sscanf\` is called."
  tell "The program needs $took milliseconds for one day."
}
