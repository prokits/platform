# check: server2
# fails at: The firewall still protects gull
# on: gull
"$HOME_L/broken" 2
sed -i 's/ip saddr @trusted tcp/tcp/; /# 3\. Ping/i\    iif "lo" accept' /etc/nftables.conf
systemctl reload nftables
