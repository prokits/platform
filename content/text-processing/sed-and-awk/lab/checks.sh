answer_overnight() {
  awk -F, 'FNR > 1 && $3 >= 34 {n++} END {print n}' "$READINGS"/2026-12-{19,20}.csv
}

answer_gap() {
  awk -F, 'FNR > 1 {
    t=$1
    gsub(/[-T:Z]/," ",t)
    now=mktime(t)
    if (last && now-last > gap) gap=now-last
    last=now
  } END {print gap}' "$READINGS/2026-12-12.csv"
}

check_report() {
  local file="$HOME_L/summary.csv" live problem name copy
  live=$(today)
  local days=("$READINGS"/*.csv)

  stage "One summary row per complete day"
  [[ -s $file && -f $file ]] || fail "There is no non-empty \`~/summary.csv\`."
  problem=$(as "$L" awk -F, -v live="$live" '
    BEGIN {
      for (i=2; i<ARGC; i++) {
        n=split(ARGV[i], path, "/")
        needed[substr(path[n],1,10)]=1
      }
      ARGC=2
    }
    function stop(message) {print message; bad=1; exit}
    function number(x) {return x ~ /^[+]?[0-9]+([.][0-9]*)?([eE][+-]?[0-9]+)?$/}
    {for (i=1; i<=NF; i++) gsub(/^[ \t"]+|[ \t\r"]+$/, "", $i)}
    NR == 1 && $1 ~ /^[[:alpha:]#]/ && $2 ~ /[[:alpha:]]/ {next}
    NF != 3 || !number($2) || !number($3) {
      stop("Line " NR " needs a date and two numbers separated by commas.")
    }
    !($1 in needed) {stop("The date on line " NR " matches no daily file.")}
    seen[$1]++ {stop("There is more than one row for " $1 ".")}
    END {
      if (!bad) for (d in needed) if (d != live && !(d in seen))
        stop("The summary has no row for " d ".")
    }
  ' "$file" "${days[@]}") || fail "The summary is not readable."
  [[ -z $problem ]] || fail "$problem"

  stage "Mean wind and highest gust in knots"
  problem=$(as "$L" awk -F, -v live="$live" '
    function close_enough(x,y) {return x-y <= 0.050001 && y-x <= 0.050001}
    FILENAME == ARGV[1] {gsub(/[ \t\r"]/, ""); mean[$1]=$2; gust[$1]=$3; next}
    FNR == 1 {next}
    FNR == 2 {d=substr($1,1,10)}
    d == live && !(d in mean) {next}
    {sum[d]+=$2; n[d]++; if ($3 > peak[d]) peak[d]=$3}
    # A report made while the collector was running can match an earlier prefix.
    d == live && $1 >= "2026-12-29T09:00:00Z" && close_enough(mean[d],sum[d]/n[d]) && close_enough(gust[d],peak[d]) {matched=1}
    END {
      for (d in n) {
        if (d == live && matched) continue
        if (!close_enough(mean[d],sum[d]/n[d])) {
          print "For " d " the mean is " sum[d]/n[d] " knots over " n[d] " readings. The report says " mean[d] "."; exit
        }
        if (!close_enough(gust[d],peak[d])) {
          print "For " d " the strongest gust is " peak[d] " knots. The report says " gust[d] "."; exit
        }
      }
    }
  ' "$file" "${days[@]}") || fail "The daily readings could not be compared."
  [[ -z $problem ]] || fail "$problem"

  for name in 2026-12-{08,12}.csv; do
    stage "$name in metres per second"
    copy="$HOME_L/metric/$name"
    [[ -s $copy && -f $copy ]] || fail "There is no non-empty \`~/metric/$name\`."
    problem=$(as "$L" awk -F, -v raw="$READINGS/$name" '
      function stop(message) {print "Line " NR ": " message; bad=1; exit}
      function converted(x,kn, delta) {
        delta=x-kn*1852/3600
        return x ~ /^[+]?([0-9]+[.]?[0-9]*|[.][0-9]+)([eE][+-]?[0-9]+)?$/ && delta <= 0.050001 && delta >= -0.050001
      }
      {
        if ((getline row < raw) != 1) stop("the copy continues past the last reading.")
        split(row,original,",")
        sub(/\r$/, "")
        if (NF != 8) stop("the copy does not have eight comma-separated fields.")
        if (index($0,"\"")) for (i=1; i<=NF; i++) gsub(/^"|"$/, "", $i)
        if ($1 != original[1]) stop("the first field differs from " original[1] ".")
        for (i=4; i<=8; i++) if ($i != original[i]) stop("field " i " differs from the original.")
      }
      NR == 1 {
        if (tolower($2) !~ /^wind[_ ]*m[\/_ ]?p?s$/ || tolower($3) !~ /^gust[_ ]*m[\/_ ]?p?s$/)
          stop("the header does not label both wind and gust in m/s.")
        next
      }
      !converted($2,original[2]) {stop("wind is " original[2] " knots. Its value in m/s does not match the copy.")}
      !converted($3,original[3]) {stop("the gust is " original[3] " knots. Its value in m/s does not match the copy.")}
      END {if (!bad && (getline row < raw) > 0) print "The copy ends early, after line " NR "."}
    ' "$copy") || fail "The metric copy of \`$name\` is not readable."
    [[ -z $problem ]] || fail "$problem"
  done
}
