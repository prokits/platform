as learner tee "$HOME_L/bin/compare-days" >/dev/null <<'SCRIPT'
#!/bin/bash
set -euo pipefail
r=/var/lib/station/readings
usage() {
  cat <<'EOF'
Usage: compare-days DAY1 DAY2
Use YYYY-MM-DD. Each row gives the UTC hour and two mean winds
in knots. A dash means no readings.
EOF
}
if [[ $# == 1 && $1 == --help ]]; then
  usage
  exit 0
fi
(( $# == 2 )) || { usage >&2; exit 2; }
for d in "$@"; do
  if ! [[ $d =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] ||
     ! date -d "$d" +%F >/dev/null 2>&1; then
    usage >&2
    exit 2
  fi
done
for d in "$@"; do
  [[ -r $r/$d.csv ]] || { echo "No file for $d" >&2; exit 1; }
done

hours() {
  awk -F, 'FNR>1 {
    h=substr($1,12,2)
    s[h]+=$2
    n[h]++
  }
  END {
    for (h in n) printf "%s,%.1f\n",h,s[h]/n[h]
  }' "$r/$1.csv" | sort
}

# Include all hours even when neither day has a reading.
pair() {
  join -t, -a1 -a2 -o 0,1.2,2.2 -e - \
    <(hours "$1") <(hours "$2")
}
join -t, -a1 -o 0,2.2,2.3 -e - \
  <(seq -w 0 23) <(pair "$@") | tr , ' '
SCRIPT
as learner chmod +x "$HOME_L/bin/compare-days"
