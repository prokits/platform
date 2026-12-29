# check: server1
# fails at: Server 1 has been broken and not repaired by the script
# on: gull
"$HOME_L/broken" 1
sleep 1
"$HOME_L/broken" 0
