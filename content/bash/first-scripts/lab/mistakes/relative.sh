# fails at: It prints the line for a given day
give "$HOME_L/bin/station-today" 755 <<'SCRIPT'
#!/bin/bash
day=$(date -d "${1:-today}" +%F)
file=$day.csv
awk -F, -v day="$day" '
  NR > 1 { sum += $2; n++; if ($3 > gust) gust = $3 }
  END {
    printf "%s: average %.1f kn, ", day, sum / n
    printf "strongest gust %.1f kn\n", gust
  }
' "$file"
SCRIPT
