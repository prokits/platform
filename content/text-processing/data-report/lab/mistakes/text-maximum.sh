# fails at: First occurrence of the strongest gust
# check: totals
as learner mkdir -p report
as learner tee report/make-report.sh >/dev/null <<'SCRIPT'
#!/bin/bash
cd -- "$1" || exit
awk -F, 'NF==8 && $3 ~ /^[0-9]/ {
  n++
  if (($3 "") > (peak "")) {peak=$3; when=$1}
} END {print "days",ARGC-1; print "readings",n; print "gust",peak,when}' *.csv
SCRIPT
as learner chmod +x report/make-report.sh
