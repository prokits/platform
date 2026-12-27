# fails at: Intervals over 60 seconds, including midnight
# check: gaps
as learner mkdir -p report
as learner tee report/make-report.sh >/dev/null <<'SCRIPT'
#!/bin/bash
cd -- "$1" || exit
awk -F, 'FNR==1 {last=0}
NF==8 && $3 ~ /^[0-9]/ {
  t=$1; gsub(/[-T:Z]/," ",t); now=mktime(t)
  if (last && now-last>60) print "gap",prev,$1,now-last
  prev=$1; last=now
}' *.csv
SCRIPT
as learner chmod +x report/make-report.sh
