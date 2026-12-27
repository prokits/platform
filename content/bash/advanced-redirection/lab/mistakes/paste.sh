# fails at: Hourly means in argument order
give "$HOME_L/bin/compare-days" 755 <<'SCRIPT'
#!/bin/bash
if [[ $1 == --help ]]; then echo 'compare-days DAY1 DAY2'; exit; fi
means() {
  awk -F, 'NR>1 {h=substr($1,12,2); sum[h]+=$2; n[h]++}
    END {for (h in n) print h,sum[h]/n[h]}' \
    "/var/lib/station/readings/$1.csv" | sort | cut -d' ' -f2
}
paste <(seq -w 0 23) <(means "$1") <(means "$2") |
  awk -F'\t' '{print $1,($2==""?"-":$2),($3==""?"-":$3)}'
SCRIPT
