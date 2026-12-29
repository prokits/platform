# fails at: The number of open files stays the same
# The script is replaced, and the running one goes on with what it has read.
sleep 20
sed -i 's/^  exec {out}>> .*/  :/; s/^  echo "\$1" .*/  echo "$1" >> "$log"/' /usr/local/bin/tide-feed
