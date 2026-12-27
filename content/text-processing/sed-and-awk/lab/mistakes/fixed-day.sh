# fails at: Mean wind and highest gust in knots
as learner bash <<'MISTAKE'
cd /var/lib/station/readings
awk -F, 'FNR>1 {d=substr($1,1,10); s[d]+=$2; if($3>p[d]) p[d]=$3}
  END {for(d in s) print d "," s[d]/8640 "," p[d]}' *[!9].csv *-09.csv *-19.csv > ~/summary.csv
MISTAKE
