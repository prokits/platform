# fails at: A new shell remembers at least 50,000 commands
# Set in one shell and nowhere else.
as learner bash -ic 'HISTSIZE=50000; HISTFILESIZE=50000' 2>/dev/null
