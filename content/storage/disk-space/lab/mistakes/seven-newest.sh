# fails at: Seven backups, all good, today's among them
# The line from the web, before anybody has looked. The seven newest are the empty ones.
systemctl stop sensor-debug
cd /var/backups/station
ls -t | tail -n +8 | xargs rm
