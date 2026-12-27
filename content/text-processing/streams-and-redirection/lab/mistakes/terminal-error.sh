# fails at: The error without the counts
as learner bash -c 'cd /var/lib/station/readings && wc -l 2026-12-12.csv 2026-11-29.csv > ~/counts; [ "$?" -eq 1 ]'
