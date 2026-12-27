# fails at: A valid date with no file
give "$HOME_L/bin/station-today" 755 <<'SCRIPT'
#!/bin/bash
day=${1-$(date +%F)}
file=/var/lib/station/readings/$day.csv
if [ ! -f "$file" ]; then
  echo "Missing $file" >&2
  exit
fi
awk -F, -v d="$day" 'NR>1 {n++; s+=$2; if ($3>g) g=$3}
END {
  printf "%s: %d readings, mean wind %.1f kn, ",d,n,s/n
  printf "highest gust %.1f kn\n",g
}' "$file"
SCRIPT
