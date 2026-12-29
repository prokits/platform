# fails at: The report finds every gale
# check: gales
as learner mkdir -p report
as learner tee report/make-report.sh > /dev/null <<'SCRIPT'
#!/bin/bash
cd -- "$1" || exit
awk -F, '
$1 == "time" { if (until) print "gale", from, until, stop - start; until = ""; next }
NF != 8 { print "bad", FILENAME, FNR; next }

{
  n++
  if ($3 > top) { top = $3; when = $1 }
}

{
  t = $1
  gsub(/[-T:Z]/, " ", t)
  now = mktime(t)
  if (last && now - last > 60)
    print "gap", before, $1, now - last
  last = now
  before = $1
}

$8 == "gale" {
  if (until && now - stop >= 1800) {
    print "gale", from, until, stop - start
    until = ""
  }
  if (until == "") {
    from = $1
    start = now
  }
  until = $1
  stop = now
}

END {
  if (until) print "gale", from, until, stop - start
  print "days", ARGC - 1
  print "readings", n
  print "gust", top, when
}
' *.csv
SCRIPT
as learner chmod +x report/make-report.sh
