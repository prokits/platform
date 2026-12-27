# fails at: Complete report on a path containing a space
# check: directory
as learner mkdir -p report
as learner tee report/make-report.sh >/dev/null <<'SCRIPT'
#!/bin/bash
cd -- $1 || exit
awk 'END {print "days",ARGC-1}' *.csv
SCRIPT
as learner chmod +x report/make-report.sh
