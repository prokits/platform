# fails at: No reading is missing
as learner bash -c 'cd /var/lib/station/readings
grep -hE "^([^,]*,){2}(4[5-9]|[5-9][0-9])\\." 2026-12-08.csv > ~/strong-gusts.csv'
