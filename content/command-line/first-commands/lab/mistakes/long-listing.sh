# fails at: It holds three names of daily files
as learner sh -c 'cd /var/lib/station/readings && ls -lS *.csv | head -n 3 > ~/largest.txt'
