as learner mkdir -p "$HOME_L/bin"
as learner tee "$HOME_L/bin/station-today" >/dev/null <<'SCRIPT'
#!/bin/bash
day=${1-$(date +%F)}
ymd='^[0-9]{4}(-[0-9]{2}){2}$'
if (( $# > 1 )) ||
   ! [[ $day =~ $ymd ]] ||
   ! date -d "$day" +%F \
     >/dev/null 2>&1; then
  echo "Usage: $0 [DATE]" >&2
  exit 2
fi
dir=/var/lib/station/readings
file=$dir/$day.csv
if [[ ! -f $file ||
      ! -r $file ]]; then
  echo "$day: no file" >&2
  exit 1
fi
awk -F, -v day="$day" 'NR>1 {
  n++; wind+=$2
  if ($3>peak) peak=$3
} END {
  printf "%s: %d readings, ",
    day,n
  printf "mean wind %.1f kn, ",
    wind/n
  printf "highest gust "
  printf "%.1f kn\n",peak
}' "$file"
SCRIPT
as learner chmod u+x "$HOME_L/bin/station-today"
