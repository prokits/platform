# fails at: The file storm.txt contains the beginning of the storm
as learner bash -c 'cd /var/lib/station/readings
grep gale 2026-12-19.csv | head -n 1 | cut -d, -f1 > ~/storm.txt
grep gale 2026-12-20.csv | tail -n 1 | cut -d, -f1 > ~/storm.txt'
