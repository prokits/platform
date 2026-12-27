# fails at: One summary row per complete day
as learner bash <<'MISTAKE'
cd /var/lib/station/readings
awk -F, 'FNR>1 {s+=$2; n++; if($3>p) p=$3}
  END {print substr($1,1,10) "," s/n "," p}' *.csv > ~/summary.csv
MISTAKE
