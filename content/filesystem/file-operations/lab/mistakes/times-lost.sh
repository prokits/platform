# fails at: Each copy has kept its time
as learner sh -c 'cd ~/incoming; mkdir ~/archive bad; cp *.csv older/*.csv ~/archive; mv *.tmp bad; find ~ -name "*handover*" > ~/found.txt'
