# fails at: All of them have a gust of 45 knots or more
as learner bash -c 'cd /var/lib/station/readings
grep -ohE "^([^,]*,){2}(4[5-9]|[5-9][0-9])\\." *.csv > ~/strong-gusts.csv'
