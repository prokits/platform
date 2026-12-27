# fails at: Overnight gale and a final isolated gale reading
# check: gales
as learner mkdir -p report
as learner tee report/make-report.sh >/dev/null <<'SCRIPT'
#!/bin/bash
cd -- "$1" || exit
for day in *.csv; do
  awk -F, '$8=="gale" {
    t=$1; gsub(/[-T:Z]/," ",t); now=mktime(t)
    if (!start || now-last>=1800) {
      if (start) print "gale",first,final,last-start
      start=now; first=$1
    }
    last=now; final=$1
  } END {if (start) print "gale",first,final,last-start}' "$day"
done
SCRIPT
as learner chmod +x report/make-report.sh
