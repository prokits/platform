# fails at: The job makes a good backup and keeps the seven newest
# The disk is tidy today. In a few weeks it is full again.
systemctl stop sensor-debug
/usr/local/sbin/station-backup
find /var/backups/station -size 0 -delete
cd /var/backups/station
ls | head -n -7 | xargs rm
