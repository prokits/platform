# fails at: A new shell shows the date and time of each command
as learner sh -c 'echo "HISTSIZE=50000" >> ~/.bashrc; echo "HISTFILESIZE=50000" >> ~/.bashrc'
