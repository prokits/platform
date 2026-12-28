# fails at: No deleted file takes up space any more
# Everything else is done, but the service still has the deleted log open.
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
ls station-*.tar.gz | head -n -7 | xargs -r rm
JOB
find /var/backups/station -size 0 -delete
/usr/local/sbin/station-backup
