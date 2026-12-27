# fails at: A row for every hour
give "$HOME_L/bin/compare-days" 755 <<'SCRIPT'
#!/bin/bash
if [[ $1 == --help ]]; then echo 'compare-days DAY1 DAY2'; exit; fi
hours() {
  awk -F, 'NR>1 {h=substr($1,12,2); sum[h]+=$2; n[h]++}
    END {for (h in n) print h,sum[h]/n[h]}' \
    "/var/lib/station/readings/$1.csv" | sort
}
join <(hours "$1") <(hours "$2")
SCRIPT
