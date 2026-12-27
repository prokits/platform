# fails at: The job makes a good backup and keeps the seven newest
# Whatever is older than a week goes. After eleven bad nights that is every good one there is. The backups on gull were
# put in order by hand, before the job was changed.
systemctl stop sensor-debug
/usr/local/sbin/station-backup
find /var/backups/station -size 0 -delete
cd /var/backups/station
ls | head -n -7 | xargs rm
cat > /usr/local/sbin/station-backup <<'JOB'
#!/bin/bash
cd /var/backups/station || exit 1
file=station-$(date +%F).tar.gz
tmp=$(mktemp part.XXXXXX) || exit 1
trap 'rm -f "$tmp"' EXIT
tar -czf "$tmp" /var/lib/station /etc/station
(($? <= 1)) || exit 1
gzip -t "$tmp" || exit 1
mv "$tmp" "$file" || exit 1
find . -name 'station-*.tar.gz' -mtime +7 -delete
JOB
