# fails at: There are seven good backups, and one is from today
# The line from the internet. The seven newest files are the empty ones, so every good backup is deleted.
systemctl stop sensor-debug
cd /var/backups/station
ls -t | tail -n +8 | xargs rm
