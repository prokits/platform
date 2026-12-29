# Lab 4.5: sort, cut and uniq.

answer_retries() { cut -d, -f8 "$READINGS"/*.csv | grep -c '^retry$'; }
answer_coldest() { awk -F, 'FNR > 1 && (!n++ || $5 + 0 < low + 0) { low = $5 } END { print low }' "$READINGS"/*.csv; }

check_windy() {
  local file=$HOME_L/windy-days.csv result
  stage "The file contains five days"
  [[ -f $file ]] || fail "There is no file \`~/windy-days.csv\` yet. Its place is your home directory, so write the name as \`~/windy-days.csv\`."
  [[ -s $file ]] || fail "The file \`~/windy-days.csv\` is empty. Check that \`~/strongest.csv\` contains one line for each day. If it does not, run the long command from the last step again."
  result=$(grep -vm1 -E '^2026-[0-9]{2}-[0-9]{2}[^,]*,[0-9]+(\.[0-9]+)?$' "$file")
  [[ -z $result ]] || fail "The line \`$result\` in \`~/windy-days.csv\` is not right. Each line should contain a time and a gust, for example \`2026-12-08T16:54:00Z,59.4\`."
  result=$(grep -c . "$file")
  ((result == 5)) || fail "The file \`~/windy-days.csv\` has $result lines, but it should have five. Use \`head -n 5\` after \`sort\`."

  # The strongest gust of each day, then the five strongest days: "DATE GUST".
  stage "The strongest gusts are at the top"
  result=$(awk -F, '
    FILENAME != ARGV[ARGC - 1] { if (FNR > 1) { d = substr($1, 1, 10); if ($3 + 0 > top[d]) top[d] = $3 + 0 }; next }
    { got[++n] = substr($1, 1, 10); gust[n] = $2 + 0 }
    END {
      for (i = 1; i <= 5; i++) {
        best = ""
        for (d in top) if (best == "" || top[d] > top[best]) best = d
        if (got[i] != best) {
          printf "Line %d should be the day %s with a gust of %s knots, but it is the day %s. ", i, best, top[best], got[i]
          if (i == 1 && got[1] < got[2] && got[2] < got[3]) print "The lines are in the order of the dates. Sort them by the second column with the key `-k2,2nr`."
          else print "Sort by the second column as a number, with the highest one at the top: `-k2,2nr`."
          exit
        }
        if (gust[i] != top[best]) { printf "The strongest gust of %s had %s knots, but the file says %s.\n", best, top[best], gust[i]; exit }
        delete top[best]
      }
    }' "$READINGS"/*.csv "$file")
  [[ -z $result ]] || fail "$result"
}
