as learner mkdir -p "$HOME_L/bin"
as learner tee "$HOME_L/bin/station-today" >/dev/null <<'SCRIPT'
#!/bin/bash
# Prints one line about a day at the weather station.
if ! day=$(date -d "${1:-today}" +%F); then
  echo "Usage: station-today [DATE]" >&2
  exit 2
fi
file=/var/lib/station/readings/$day.csv

if [[ ! -f $file ]]; then
  echo "There are no measurements for $day." >&2
  exit 1
fi

awk -F, -v day="$day" '
  NR > 1 { sum += $2; n++; if ($3 > gust) gust = $3 }
  END {
    printf "%s: average %.1f kn, ", day, sum / n
    printf "strongest gust %.1f kn\n", gust
  }
' "$file"
SCRIPT
as learner chmod u+x "$HOME_L/bin/station-today"
