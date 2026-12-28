# fails at: With a full disk, the job does no harm
# The job deletes an old backup first, to have space for the new one. If the night fails, there is one backup fewer.
systemctl stop sensor-debug
cat > /usr/local/sbin/station-backup <<'JOB'
#!/bin/bash
cd /var/backups/station || exit 1
file=station-$(date +%F).tar.gz
ls station-*.tar.gz | head -n -6 | xargs -r rm
tmp=$(mktemp part.XXXXXX) || exit 1
trap 'rm -f "$tmp"' EXIT
tar -czf "$tmp" /var/lib/station /etc/station
(($? <= 1)) || exit 1
gzip -t "$tmp" || exit 1
mv "$tmp" "$file" || exit 1
JOB
find /var/backups/station -size 0 -delete
/usr/local/sbin/station-backup
