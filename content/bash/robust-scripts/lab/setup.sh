as "$L" mkdir -p "$HOME_L/bin" "$HOME_L/robust/app"

give "$HOME_L/robust/app/start" 755 <<'SCRIPT'
#!/bin/bash
# Two lines from the start script of Steam.
# The word echo was added, so nothing is deleted.
STEAMROOT="$(cd "${0%/*}" && echo $PWD)"
echo rm -rf "$STEAMROOT/"*
SCRIPT

give "$HOME_L/robust/clean-up" 755 <<'SCRIPT'
#!/bin/bash
set -e
clean_up() {
  cd /srv/old-files
  echo "Deleting everything in $PWD"
}
clean_up || echo "The clean-up failed."
SCRIPT

give "$HOME_L/robust/count-lines" <<'SCRIPT'
#!/bin/bash
# Counts the lines of all CSV files in a directory.
cd "$1"
for file in *.csv; do
  wc -l $file
done
SCRIPT

give "$HOME_L/robust/make-report" 755 <<'SCRIPT'
#!/bin/bash
# Writes the average wind of each day in December into report.txt.
cd ~/robust

for file in /var/lib/station/readings/2026-12-*.csv; do
  awk -F, '
    NR > 1 { sum += $2; n++ }
    END { printf "%s %.1f\n", substr($1, 1, 10), sum / n }
  ' "$file"
done > report.txt
SCRIPT
