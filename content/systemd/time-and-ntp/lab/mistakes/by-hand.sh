# fails at: A program looks after the clock, now and after the next start
# The clock put right once, by hand. It will go wrong again.
date -s "-10 minutes"
date -s "+10 minutes"
