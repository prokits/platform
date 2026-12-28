# fails at: A new shell shows the date and time of each command
# Set in one shell and nowhere else.
as learner bash -ic 'HISTTIMEFORMAT="%F %T "' 2>/dev/null
