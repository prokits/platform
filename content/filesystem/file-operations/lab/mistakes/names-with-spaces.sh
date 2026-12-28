# fails at: The directory ~/archive contains a copy of each file
# The names from ls are split at the spaces, so two of them become names of nothing.
as learner sh -c 'cd ~/incoming; mkdir ~/archive bad; cp -p $(ls *.csv) ~/archive; mv *.tmp bad' 2>/dev/null
