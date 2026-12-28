# fails at: The strongest gusts are at the top
as learner bash <<'END'
cd /var/lib/station/readings
sort -t, -k3,3nr *.csv | head -n 5 | cut -d, -f1,3 > ~/windy-days.csv
END
