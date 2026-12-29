# fails at: The number of open files stays the same
sed -i 's/^LimitNOFILE=.*/LimitNOFILE=4096/' /etc/systemd/system/tide-feed.service
systemctl daemon-reload
systemctl restart tide-feed
