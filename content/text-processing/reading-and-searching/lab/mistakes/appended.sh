# fails at: Time order without repeats
as learner sh -c 'cd /var/lib/station/readings && grep -h gale *.csv > ~/gales.txt && grep gale *-20.csv >> ~/gales.txt'
