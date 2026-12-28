# fails at: The file contains five days
as learner bash <<'END'
cd /var/lib/station/readings
grep -h "^2026" *.csv | sort -t, -k1.1,1.10 -k3,3nr | uniq -w10 | cut -d, -f1,3 > ~/strongest.csv
sort -t, -k2,2nr ~/strongest.csv > ~/windy-days.csv
END
