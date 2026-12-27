# fails at: A complete day from another directory
give "$HOME_L/bin/station-today" 755 <<'SCRIPT'
#!/bin/bash
day=${1-$(date +%F)}
if [[ ! -f $day.csv ]]; then
  echo "$day: no readable file" >&2
  exit 1
fi
awk -F, 'NR>1 {n++; w+=$2} END {print n,w/n}' "$day.csv"
SCRIPT
