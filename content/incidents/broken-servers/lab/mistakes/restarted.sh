# check: server1
# fails at: Only the collector reads from the sensor
# on: gull
"$HOME_L/broken" 1
sleep 1
systemctl restart station-collect
