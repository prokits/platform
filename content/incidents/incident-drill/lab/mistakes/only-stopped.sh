# check: restart
# fails at: The camera does not come back by itself
# on: gull
"$HOME_L/drill" start
systemctl stop camera
# restart
