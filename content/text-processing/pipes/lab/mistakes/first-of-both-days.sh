# fails at: It also contains the end of the storm
as learner bash -c 'cd /var/lib/station/readings
grep gale 2026-12-19.csv | head -n 1 | cut -d, -f1 > ~/storm.txt
grep gale 2026-12-20.csv | head -n 1 | cut -d, -f1 >> ~/storm.txt'
