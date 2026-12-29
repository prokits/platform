# fails at: With a full disk, the job does no harm
# The job tries again until it is successful. With a full disk, this never happens.
systemctl stop sensor-debug
cat > /usr/local/sbin/station-backup <<'JOB'
#!/bin/bash
cd /var/backups/station || exit 1
file=station-$(date +%F).tar.gz
until tar -czf part /var/lib/station /etc/station; do
  sleep 60
done
gzip -t part && mv part "$file" || exit 1
ls station-*.tar.gz | head -n -7 | xargs -r rm
JOB
find /var/backups/station -size 0 -delete
/usr/local/sbin/station-backup
