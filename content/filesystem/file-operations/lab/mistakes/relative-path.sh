# fails at: ~/found.txt holds the path of the note
as learner sh -c 'cd ~/incoming; mkdir ~/archive bad; cp -p *.csv older/*.csv ~/archive; mv *.tmp bad; find . -name "*handover*" > ~/found.txt'
