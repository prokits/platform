# fails at: An impossible date
give "$HOME_L/bin/station-today" 755 <<'SCRIPT'
#!/bin/bash
day=${1-$(date +%F)}
if ! date -d "$day" >/dev/null 2>&1; then
  echo "Usage: $0 [DATE]"
  exit 2
fi
file=/var/lib/station/readings/$day.csv
[ -f "$file" ] || { echo "Missing $file" >&2; exit 1; }
awk -F, -v d="$day" 'NR>1 {n++; s+=$2; if ($3>g) g=$3}
END {
  printf "%s: %d readings, mean wind %.1f kn, ",d,n,s/n
  printf "highest gust %.1f kn\n",g
}' "$file"
SCRIPT
