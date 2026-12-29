# fails at: The original .csv files are still in ~/incoming
as learner sh -c 'cd ~/incoming; mkdir ~/archive bad; mv *.csv ~/archive; mv *.tmp bad'
