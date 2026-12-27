as learner bash <<'SOLUTION'
cd /var/lib/station/readings || exit
# Sort the date part of the timestamp, then gusts from strongest to weakest.
# Each run begins with its maximum. Drop the header run and the time of day.
LC_ALL=C sort -t, -k1.1,1.10 -k3,3nr *.csv |
  uniq -w10 | grep '^2' | cut -d, -f1,3 |
  cut -c1-10,21- > ~/daily-max-gust.csv
SOLUTION
