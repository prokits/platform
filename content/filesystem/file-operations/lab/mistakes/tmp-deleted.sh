# fails at: The unfinished exports are in ~/incoming/bad
as learner sh -c 'cd ~/incoming; mkdir ~/archive bad; cp -p *.csv older/*.csv ~/archive; rm *.tmp; find ~ -name "*handover*" > ~/found.txt'
