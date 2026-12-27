# fails at: No new files in /tmp
give "$HOME_L/bin/compare-days" 755 <<'SCRIPT'
#!/bin/bash
if [[ $1 == --help ]]; then echo 'compare-days DAY1 DAY2'; exit; fi
if (( $# != 2 )) || ! date -d "$1" >/dev/null 2>&1; then
  echo 'Usage: compare-days DAY1 DAY2' >&2
  exit 2
fi
for d in "$@"; do
  [[ -r /var/lib/station/readings/$d.csv ]] ||
    { echo "Missing $d" >&2; exit 1; }
done
hours() {
  awk -F, 'NR>1 {h=substr($1,12,2); sum[h]+=$2; n[h]++}
    END {for (h in n) print h,sum[h]/n[h]}' \
    "/var/lib/station/readings/$1.csv" | sort
}
first=$(mktemp)
second=$(mktemp)
hours "$1" > "$first"
hours "$2" > "$second"
join -a1 -a2 -o 0,1.2,2.2 -e - "$first" "$second"
SCRIPT
