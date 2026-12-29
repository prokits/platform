# fails at: The strongest gusts are at the top
as learner bash <<'END'
cd /var/lib/station/readings
grep -h "^2026" *.csv | sort -t, -k1.1,1.10 -k3,3nr | uniq -w10 | cut -d, -f1,3 > ~/strongest.csv
sort -t, -k2,2n ~/strongest.csv | head -n 5 > ~/windy-days.csv
END
