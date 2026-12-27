# fails at: 2026-12-12.csv in metres per second
as learner bash <<'MISTAKE'
cd /var/lib/station/readings
awk -F, 'FNR>1 {d=substr($1,1,10); s[d]+=$2; n[d]++; if($3>p[d]) p[d]=$3}
  END {for(d in n) print d "," s[d]/n[d] "," p[d]}' *.csv > ~/summary.csv
mkdir -p ~/metric
# NR skips only the first header, so the second header goes through the arithmetic.
awk -F, 'BEGIN {OFS=","}
  NR==1 {$2="wind_ms"; $3="gust_ms"}
  NR>1 {$2*=1852/3600; $3*=1852/3600}
  {print > ("/home/learner/metric/" FILENAME)}' *08.csv *12.csv
MISTAKE
