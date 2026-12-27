# fails at: Complete report on a path containing a space
# check: directory
as learner mkdir -p report
as learner tee report/make-report.sh >/dev/null <<'SCRIPT'
#!/bin/bash
cd /var/lib/station/readings || exit
awk -F, 'FNR>1 {n++; if ($3>peak) {peak=$3; when=$1}}
END {print "days",ARGC-1; print "readings",n; print "gust",peak,when}' *.csv
SCRIPT
as learner chmod +x report/make-report.sh
