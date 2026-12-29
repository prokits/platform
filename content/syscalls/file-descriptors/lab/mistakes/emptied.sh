# fails at: The log still has its old lines
sed -i 's/^  exec {out}>> .*/  :/; s/^  echo "\$1" .*/  echo "$1" > "$log"/' /usr/local/bin/tide-feed
systemctl restart tide-feed
sleep 2
