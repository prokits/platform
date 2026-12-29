# fails at: A program keeps the clock right, and it starts with the computer
# The clock put right once, by hand. It will go wrong again.
date -s "-10 minutes"
date -s "+10 minutes"
