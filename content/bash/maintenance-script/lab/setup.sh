give "$HOME_L/bin/reset-practice" 755 <<'SCRIPT'
#!/bin/bash
# Creates the directory ~/old-readings with 45 daily files, ending today.
# If the directory exists already, it is moved away first and not deleted.
set -euo pipefail
cd "$HOME"
if [[ -e old-readings ]]; then
  old=$(mktemp -d before.XXXXXX)
  mv old-readings "$old/"
  echo "Your old directory is now in ~/$old."
fi
mkdir old-readings
cd old-readings
source=/var/lib/station/readings/2026-12-18.csv
awk -v now="$(date -u +%s)" '
  NR == 1 { header = $0; next }
  NR > 600 { exit }
  { line[NR] = substr($0, 11) }
  END {
    for (d = 0; d < 45; d++) {
      day = strftime("%F", now - d * 86400, 1)
      file = day ".csv"
      print header > file
      for (i = 2; i <= 600; i++) print day line[i] > file
      close(file)
    }
  }' "$source"
echo "Please do not delete the readings of the last month." > README
SCRIPT

if [[ ! -e $HOME_L/old-readings ]]; then
  as "$L" "$HOME_L/bin/reset-practice"
fi
