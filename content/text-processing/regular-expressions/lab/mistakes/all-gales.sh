# fails at: All of them have a gust of 45 knots or more
as learner bash -c 'cd /var/lib/station/readings
grep -h gale *.csv > ~/strong-gusts.csv'
