# fails at: Complete report on a path containing a space
# check: directory
as learner mkdir -p report
as learner tee report/make-report.sh >/dev/null <<'SCRIPT'
#!/bin/bash
cd -- "$1" || exit
awk -F, 'FNR==1 && $1=="time" {next}
NF!=8 || $3 !~ /^[0-9]/ {print "bad",FILENAME,NR; next}
{
  t=$1; gsub(/[-T:Z]/," ",t); now=mktime(t)
  if (prev && now-prev>60) print "gap",before,$1,now-prev
  prev=now; before=$1; n++
  if ($3>peak) {peak=$3; when=$1}
}
$8=="gale" {
  if (!start) {first=$1; start=now}
  last=now; final=$1
}
END {
  print "days",ARGC-1; print "readings",n; print "gust",peak,when
  if (start) print "gale",first,final,last-start
}' *.csv
SCRIPT
as learner chmod +x report/make-report.sh
