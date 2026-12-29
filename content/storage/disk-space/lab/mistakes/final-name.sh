# fails at: With a full disk, the job does no harm
# The job tests the result and stops, but the broken file already has the name of a backup.
systemctl stop sensor-debug
cat > /usr/local/sbin/station-backup <<'JOB'
#!/bin/bash
cd /var/backups/station || exit 1
file=station-$(date +%F).tar.gz
tar -czf "$file" /var/lib/station /etc/station
(($? <= 1)) || exit 1
gzip -t "$file" || exit 1
ls station-*.tar.gz | head -n -7 | xargs -r rm
JOB
find /var/backups/station -size 0 -delete
/usr/local/sbin/station-backup
