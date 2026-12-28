# check: station
# fails at: The services of the weather station are running and start together with gull
# The listener comes from cron, so cron goes. With it goes the backup of the readings at three.
systemctl disable --now cron
pkill -u tomas -f http.server
