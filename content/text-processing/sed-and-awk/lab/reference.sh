as learner bash <<'SOLUTION'
cd /var/lib/station/readings || exit
# Skip each header. Divide by the number of readings that actually arrived.
awk -F, 'FNR > 1 {
  d=substr($1,1,10)
  wind[d]+=$2
  n[d]++
  if ($3 > peak[d]) peak[d]=$3
}
END {
  for (d in n) printf "%s,%.1f,%.1f\n",d,wind[d]/n[d],peak[d]
}' *.csv | sort > ~/summary.csv

# Keep the timestamps, flags and other measurements in their original order.
mkdir -p ~/metric
for file in 2026-12-08.csv 2026-12-12.csv; do
  awk -F, 'BEGIN {OFS=","}
    FNR > 1 {$2*=1852/3600; $3*=1852/3600}
    {print}' "$file" | sed '1s/_kn/_ms/g' > ~/metric/"$file"
done
SOLUTION
