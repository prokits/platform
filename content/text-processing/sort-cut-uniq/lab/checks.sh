answer_ties() {
  grep -h gale "$READINGS"/2026-12-{08,19,20}.csv |
    cut -c12-13 | sort | uniq -c | sort -nr |
    awk 'NR == 1 {top=$1} $1 == top {n++} END {print n}'
}

check_gusts() {
  local file="$HOME_L/daily-max-gust.csv" live problem
  live=$(today)
  local days=("$READINGS"/*.csv)

  stage "One date and gust per row"
  [[ -s $file && -f $file ]] || fail "There is no non-empty \`~/daily-max-gust.csv\`."
  problem=$(as "$L" awk -F, '
    {for (i=1; i<=NF; i++) gsub(/^[ \t"]+|[ \t\r"]+$/, "", $i)}
    NR == 1 && $1 ~ /^[[:alpha:]#]/ && $2 ~ /[[:alpha:]]/ {next}
    NF != 2 || $1 !~ /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/ {
      print "Line " NR " needs a date without a time, a comma and one gust."; exit
    }
    $2 !~ /^[+]?[0-9]+([.][0-9]*)?([eE][+-]?[0-9]+)?$/ {
      print "The gust on line " NR " is not a number."; exit
    }
  ' "$file") || fail "The report is not readable."
  [[ -z $problem ]] || fail "$problem"

  stage "Every complete day once, in date order"
  problem=$(as "$L" awk -F, -v live="$live" '
    BEGIN {
      for (i=2; i<ARGC; i++) {
        n=split(ARGV[i], path, "/")
        needed[substr(path[n],1,10)]=1
      }
      ARGC=2
    }
    {gsub(/^[ \t"]+|[ \t\r"]+$/, "", $1)}
    NR == 1 && $1 ~ /^[[:alpha:]#]/ {next}
    !($1 in needed) {print "No daily file matches " $1 "."; bad=1; exit}
    seen[$1]++ {print $1 " occurs more than once."; bad=1; exit}
    $1 < last {print $1 " comes after " last " in the report."; bad=1; exit}
    {last=$1}
    END {
      if (!bad) for (d in needed) if (d != live && !(d in seen)) {
        print "The report has no row for " d "."; exit
      }
    }
  ' "$file" "${days[@]}") || fail "The dates could not be compared."
  [[ -z $problem ]] || fail "$problem"

  stage "The strongest gust for each date"
  problem=$(as "$L" awk -F, -v live="$live" '
    FILENAME == ARGV[1] {gsub(/[ \t\r"]/, ""); gust[$1]=$2; next}
    FNR == 1 {next}
    FNR == 2 {d=substr($1,1,10)}
    d == live && !(d in gust) {next}
    $3 > peak[d] {peak[d]=$3}
    # More readings may have arrived since the report was written.
    d == live && $1 >= "2026-12-29T09:00:00Z" && peak[d] == gust[d] {matched=1}
    END {
      for (d in peak) {
        if (d == live && matched) continue
        if (peak[d] != gust[d]) {
          print "For " d " the report says " gust[d] " knots. The highest gust is " peak[d] " knots."; exit
        }
      }
    }
  ' "$file" "${days[@]}") || fail "The daily readings could not be compared."
  [[ -z $problem ]] || fail "$problem"
}
