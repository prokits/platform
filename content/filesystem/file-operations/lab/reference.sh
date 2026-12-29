# Both patterns are replaced by the shell, and the last argument is a directory, so all files go into it.
as learner sh -c 'cd ~/incoming; mkdir ~/archive bad; cp -p *.csv ~/archive; mv *.tmp bad'
