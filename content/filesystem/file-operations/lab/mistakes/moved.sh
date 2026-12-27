# fails at: The exports are still in ~/incoming
as learner sh -c 'cd ~/incoming; mkdir ~/archive bad; mv *.csv older/*.csv ~/archive; mv *.tmp bad; find ~ -name "*handover*" > ~/found.txt'
