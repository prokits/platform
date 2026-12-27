# fails at: 2026-12-08.csv in metres per second
as learner bash <<'MISTAKE'
cd /var/lib/station/readings
awk -F, 'FNR>1 {d=substr($1,1,10); s[d]+=$2; n[d]++; if($3>p[d]) p[d]=$3}
  END {for(d in n) print d "," s[d]/n[d] "," p[d]}' *.csv > ~/summary.csv
mkdir -p ~/metric
sed '1s/_kn/_ms/g' 2026-12-08.csv > ~/metric/2026-12-08.csv
MISTAKE
