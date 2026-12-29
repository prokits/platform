give "$HOME_L/dispatch/attempts.csv" <<'DATA'
station,route,result
west,radio,sent
east,radio,failed
north pier,cable,sent
harbour,radio,failed
east,radio,sent
lighthouse,cable,failed
ferry,radio,failed
harbour,radio,failed
island,radio,sent
bridge,radio,failed
harbour,cable,sent
ferry,radio,sent
bridge,radio,failed
old mole,cable,failed
buoy,radio,sent
south pier,radio,failed
DATA

job=$HOME_L/nightly
give "$job/save-summary" <<'SCRIPT'
#!/bin/bash
# Writes the summary of one day into a file. Without a date, it takes yesterday.
day=${1:-$(date -d yesterday +%F)}
day-summary "$day" > ~/nightly/out/"$day".txt
SCRIPT

give "$job/like-cron" 755 <<'SCRIPT'
#!/bin/bash
# Starts the nightly job in the same way as cron does: with a short PATH and without your settings.
cd ~ || exit 1
env -i HOME="$HOME" LOGNAME="$USER" SHELL=/bin/sh PATH=/usr/bin:/bin \
  /bin/sh -c '$HOME/nightly/save-summary'
SCRIPT

# The home directory survives a reload, and so does the owner of this directory. /usr/local does not.
if [[ ! -e $job/out && ! -L $job/out ]]; then
  install -d -o root -g root -m 755 "$job/out"
fi
if [[ ! -e /usr/local/bin/day-summary ]]; then
  cat > /usr/local/bin/day-summary <<'SCRIPT'
#!/bin/bash
# Prints one line about a day at the weather station.
file=/var/lib/station/readings/${1:?Usage: day-summary DATE}.csv
[[ -f $file ]] || { echo "There are no measurements for $1." >&2; exit 1; }
awk -F, -v day="$1" '
  NR > 1 { sum += $2; n++; if ($3 > gust) gust = $3 }
  END { printf "%s: average %.1f kn, strongest gust %.1f kn\n", day, sum / n, gust }
' "$file"
SCRIPT
  chmod 755 /usr/local/bin/day-summary
fi
