# fails at: The directory ~/archive contains a copy of each file
# Without a directory called archive, each cp makes a file of that name, and the next one overwrites it.
as learner sh -c 'cd ~/incoming; for f in *.csv; do cp -p "$f" ~/archive; done'
