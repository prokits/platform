# fails at: The new job makes a backup and keeps the seven newest
# The old backups were deleted, but the job is still the old one. In a few weeks the disk is full again.
systemctl stop sensor-debug
/usr/local/sbin/station-backup
find /var/backups/station -size 0 -delete
cd /var/backups/station
ls | head -n -7 | xargs rm
