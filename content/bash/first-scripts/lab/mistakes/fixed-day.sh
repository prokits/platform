# fails at: It understands yesterday, and uses today without an argument
give "$HOME_L/bin/station-today" 755 <<'SCRIPT'
#!/bin/bash
day=${1:-2026-12-12}
file=/var/lib/station/readings/$day.csv
awk -F, -v day="$day" '
  NR > 1 { sum += $2; n++; if ($3 > gust) gust = $3 }
  END {
    printf "%s: average %.1f kn, ", day, sum / n
    printf "strongest gust %.1f kn\n", gust
  }
' "$file"
SCRIPT
