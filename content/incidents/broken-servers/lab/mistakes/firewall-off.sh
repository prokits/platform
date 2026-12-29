# check: server2
# fails at: The firewall still protects gull
# on: gull
"$HOME_L/broken" 2
systemctl stop nftables
