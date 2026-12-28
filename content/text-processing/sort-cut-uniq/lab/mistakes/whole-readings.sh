# fails at: The file contains five days
as learner bash <<'END'
cd /var/lib/station/readings
sort -t, -k3,3nr 2026-12-08.csv | head -n 5 > ~/windy-days.csv
END
