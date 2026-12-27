# fails at: ~/archive has every export
# Without a directory called archive, each cp makes a file of that name, and the next one overwrites it.
as learner sh -c 'cd ~/incoming; for f in *.csv; do cp -p "$f" ~/archive; done'
