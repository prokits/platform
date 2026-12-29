# check: server2
# fails at: This is still true after a restart
# on: gull
"$HOME_L/broken" 2
nft insert rule inet filter input iif lo accept
