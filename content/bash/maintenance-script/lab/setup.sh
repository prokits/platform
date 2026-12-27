give "$HOME_L/bin/reset-practice" 755 <<'SCRIPT'
#!/bin/bash
set -euo pipefail
cd "$HOME"
if [[ -e maint-practice || -L maint-practice ]]; then
  old=$(mktemp -d "$HOME/maint-old.XXXXXX")
  mv -- maint-practice "$old/"
  printf 'Previous tree saved in %s\n' "$old"
fi
mkdir maint-practice
cd maint-practice
awk -v now="$(date -u +%s)" 'BEGIN {
  for (d=0; d<45; d++) {
    start=now-now%86400-d*86400
    f=strftime("%F",start,1) ".csv"
    print "time,wind_kn,gust_kn,dir_deg,temp_c," \
          "pressure_hpa,wave_m,flag" > f
    for (i=0; i<99; i++)
      print strftime("%FT%T",start+i*10,1) "Z,8,12,240,5,1010,1,ok" > f
    close(f)
  }
}'
mkdir 2026-10-01.csv
ln -s ../maint-outside.csv 2026-10-02.csv
printf 'Keep this note.\n' > notes
touch -- 'old gust.csv' -west.csv 2026-13-45.csv
SCRIPT

give "$HOME_L/maint-outside.csv" <<'DATA'
Outside the practice directory.
DATA

practice=$HOME_L/maint-practice
if [[ ! -e $practice && ! -L $practice ]]; then
  as "$L" "$HOME_L/bin/reset-practice"
fi
