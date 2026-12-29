# fails at: One day takes less than 0.4 seconds
# A better compiler option does not help: the time is spent in the C library.
as learner bash -c 'cd && gcc -g -O2 -o gusts gusts.c'
