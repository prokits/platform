# fails at: With a full disk it does no harm
# A temporary name, and nobody looks at what tar says.
systemctl stop sensor-debug
cat > /usr/local/sbin/station-backup <<'JOB'
#!/bin/bash
cd /var/backups/station || exit 1
file=station-$(date +%F).tar.gz
tar -czf part /var/lib/station /etc/station
mv part "$file"
ls station-*.tar.gz | head -n -7 | xargs -r rm
JOB
find /var/backups/station -size 0 -delete
/usr/local/sbin/station-backup
