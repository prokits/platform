# fails at: Days and valid readings in two files
# check: totals
as learner mkdir -p report
as learner tee report/make-report.sh >/dev/null <<'SCRIPT'
#!/bin/bash
cd -- "$1" || exit
awk -F, 'NR>1 && NF==8 {n++}
  END {print "days",ARGC-1; print "readings",n}' *.csv
SCRIPT
as learner chmod +x report/make-report.sh
