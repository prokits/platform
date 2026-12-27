# fails at: The current day by default
give "$HOME_L/bin/station-today" 755 <<'SCRIPT'
#!/bin/bash
day=${1-2026-12-12}
awk -F, -v d="$day" 'NR>1 {n++; s+=$2; if ($3>g) g=$3}
END {
  printf "%s: %d readings, mean wind %.1f kn, ",d,n,s/n
  printf "highest gust %.1f kn\n",g
}' "/var/lib/station/readings/$day.csv"
SCRIPT
