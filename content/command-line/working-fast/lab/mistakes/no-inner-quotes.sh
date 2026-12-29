# fails at: A new shell shows the date and time of each command
# In the file, HISTTIMEFORMAT=%F %T means "run %T with this setting".
as learner sh -c 'echo "HISTSIZE=50000" >> ~/.bashrc; echo "HISTFILESIZE=50000" >> ~/.bashrc; echo "HISTTIMEFORMAT=%F %T" >> ~/.bashrc'
