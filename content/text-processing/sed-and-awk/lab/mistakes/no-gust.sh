# fails at: The file has one line for each day
as learner bash <<'END'
cd /var/lib/station/readings
awk -F, 'FNR > 1 {
  day = substr($1, 1, 10)
  sum[day] += $2
  n[day]++
  
}
END {
  for (day in n)
    printf "%s,%.1f\n", day, sum[day] / n[day]
}' *.csv | sort > ~/summary.csv
END
