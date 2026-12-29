# check: disk
# fails at: All the readings are still there
# on: gull
"$HOME_L/drill" start
systemctl stop camera
rm /var/lib/station/readings/2026-12-2*.csv
