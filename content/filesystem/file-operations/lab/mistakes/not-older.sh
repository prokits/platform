# fails at: ~/archive has every export
# *.csv does not look inside a directory.
as learner sh -c 'cd ~/incoming; mkdir ~/archive bad; cp -p *.csv ~/archive; mv *.tmp bad; find ~ -name "*handover*" > ~/found.txt'
