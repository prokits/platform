# fails at: The .tmp files are in ~/incoming/bad
as learner sh -c 'cd ~/incoming; mkdir ~/archive bad; cp -p *.csv ~/archive; rm *.tmp'
