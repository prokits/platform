# fails at: Each command has its date and time
# In the file, HISTTIMEFORMAT=%F %T means "run %T with this setting".
as learner sh -c 'echo "HISTSIZE=50000" >> ~/.bashrc; echo "HISTFILESIZE=50000" >> ~/.bashrc; echo "HISTTIMEFORMAT=%F %T" >> ~/.bashrc'
