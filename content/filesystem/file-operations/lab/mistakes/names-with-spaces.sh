# fails at: ~/archive has every export
# The names from ls are split at the spaces, so two of them become names of nothing.
as learner sh -c 'cd ~/incoming; mkdir ~/archive bad; cp -p $(ls *.csv) older/*.csv ~/archive; mv *.tmp bad; find ~ -name "*handover*" > ~/found.txt' 2>/dev/null
