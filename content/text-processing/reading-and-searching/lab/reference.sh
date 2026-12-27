# The dates in the names sort in time order. Keep the lines without the names.
as learner sh -c 'cd /var/lib/station/readings && grep --no-filename gale *.csv > ~/gales.txt'
