# fails at: The largest is first
as learner sh -c 'cd /var/lib/station/readings && ls -S *.csv | head -n 3 | tac > ~/largest.txt'
