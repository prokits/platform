# fails at: No reading is missing
as learner bash -c 'cd /var/lib/station/readings
grep -hE "^([^,]*,){2}4[5-9]\\." *.csv > ~/strong-gusts.csv'
