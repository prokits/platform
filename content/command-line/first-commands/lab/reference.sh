# Whole months are compressed and end in .csv.gz, so only names ending in .csv are daily files.
as learner sh -c 'cd /var/lib/station/readings && ls -S *.csv | head -n 3 > ~/largest.txt'
