# fails at: The number of open files stays the same
sed -i '$a exec {out}>\&-' /usr/local/bin/tide-feed
systemctl restart tide-feed
sleep 8
