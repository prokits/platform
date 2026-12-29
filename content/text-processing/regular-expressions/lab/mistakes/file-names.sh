# fails at: The file contains readings
as learner bash -c 'cd /var/lib/station/readings
grep -E "^([^,]*,){2}(4[5-9]|[5-9][0-9])\\." *.csv > ~/strong-gusts.csv'
