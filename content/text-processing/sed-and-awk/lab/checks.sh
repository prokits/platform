# Lab 4.6: sed and awk.

answer_south() { awk -F, 'FNR > 1 && $4 >= 170 && $4 <= 190' "$READINGS/2026-12-08.csv" | wc -l; }

answer_gap() {
  awk -F, 'FNR > 1 {
    t = $1
    gsub(/[-T:Z]/, " ", t)
    now = mktime(t)
    if (last && now - last > gap) gap = now - last
    last = now
  } END { print gap }' "$READINGS/2026-12-12.csv"
}

check_summary() {
  local file=$HOME_L/summary.csv problem live
  live=$(today)

  stage "The file has one line for each day"
  [[ -f $file ]] || fail "There is no file \`~/summary.csv\` yet. Its place is your home directory, so write the name as \`~/summary.csv\`."
  [[ -s $file ]] || fail "The file \`~/summary.csv\` is empty. Run the program without \`> ~/summary.csv\` first. If \`awk\` prints an error message, compare the program with the one in the step \"A result for each day\"."
  # A header line is welcome.
  problem=$(awk -F, -v live="$live" '
    function stop(message) { print message; bad = 1; exit }
    BEGIN { for (i = 2; i < ARGC; i++) { k = split(ARGV[i], path, "/"); needed[substr(path[k], 1, 10)] = 1 }; ARGC = 2 }
    { sub(/\r$/, "") }
    NR == 1 && $1 ~ /^[a-zA-Z#]/ && $2 ~ /[a-zA-Z]/ { next }
    /^[ \t]*$/ { next }
    $1 !~ /^[0-9]+-[0-9]+-[0-9]+$/ && $1 ~ /T/ { stop("The first value of the line `" $0 "` contains the time of the day. It should be only the date, which is `substr($1, 1, 10)`.") }
    NF == 2 { stop("The line `" $0 "` has only two values. The strongest gust is missing at the end.") }
    NF != 3 { stop("The line `" $0 "` has " NF " values between commas, but it should have three: the date, the average wind speed and the strongest gust.") }
    $2 !~ /^[0-9]+([.][0-9]+)?$/ || $3 !~ /^[0-9]+([.][0-9]+)?$/ { stop("The second and the third value of the line `" $0 "` should be numbers.") }
    !($1 in needed) { stop("There is no daily file for the date in the line `" $0 "`. If the date is `time`, the program has counted the headers. Leave them out with `FNR > 1`.") }
    seen[$1]++ { stop("The date " $1 " appears in more than one line.") }
    $1 < previous { stop("The date " $1 " comes after " previous ". Send the output of `awk` through `sort` before it goes into the file.") }
    { previous = $1 }
    END { if (!bad) for (d in needed) if (d != live && !(d in seen)) stop("There is no line for " d ". Let the program read all daily files with `*.csv`.") }
  ' "$file" "$READINGS"/*.csv)
  [[ -z $problem ]] || fail "$problem"

  stage "The average and the strongest gust of each day are right"
  problem=$(awk -F, -v live="$live" '
    function near(a, b) { return a - b <= 0.050001 && b - a <= 0.050001 }
    FILENAME == ARGV[1] { sub(/\r$/, ""); mean[$1] = $2; gust[$1] = $3; next }
    FNR == 1 { next }
    FNR == 2 { d = substr($1, 1, 10) }
    { sum[d] += $2; n[d]++; if ($3 > top[d]) top[d] = $3 }
    # More readings of today may have arrived since the file was written.
    d == live && near(mean[d], sum[d] / n[d]) && near(gust[d], top[d]) { fits = 1 }
    END {
      for (d in n) {
        if (d == live && (fits || !(d in mean))) continue
        if (!near(mean[d], sum[d] / n[d])) {
          printf "The average wind speed of %s was %.1f knots, but the file says %s. Divide the sum of the day by the number of readings of the same day, `sum[day] / n[day]`.\n", d, sum[d] / n[d], mean[d]; exit
        }
        if (!near(gust[d], top[d])) {
          printf "The strongest gust of %s was %.1f knots, but the file says %s. The gust is the third column, `$3`.\n", d, top[d], gust[d]; exit
        }
      }
    }
  ' "$file" "$READINGS"/*.csv)
  [[ -z $problem ]] || fail "$problem"
}
