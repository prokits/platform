# fails at: The file has one line for each day
as learner bash <<'END'
cd /var/lib/station/readings
awk -F, 'FNR > 1 {
  day = substr($1, 1, 10)
  sum[day] += $2
  n[day]++
  if ($3 > top[day]) top[day] = $3
}
END {
  for (day in n)
    printf "%s,%.1f,%.1f\n", day, sum[day] / n[day], top[day]
}' *.csv | sort -t, -k3,3nr > ~/summary.csv
END
