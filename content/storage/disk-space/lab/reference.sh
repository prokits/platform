# The log without a name goes when the program that has it open ends.
systemctl stop sensor-debug

# The job, so that a failed night can do no harm: a name of its own while it is at work, a look at the result, and only
# then the backup's name. The old ones go last.
cat > /usr/local/sbin/station-backup <<'JOB'
#!/bin/bash
# Nightly backup of the station: readings and settings.
# Keeps the seven newest. A failed night deletes nothing.
set -u
cd /var/backups/station || exit 1

die() { logger -t station-backup -p err "failed: $*"; exit 1; }

file=station-$(date +%F).tar.gz
tmp=$(mktemp part.XXXXXX) || die "no temporary file"
trap 'rm -f -- "$tmp"' EXIT

# 1 means that a file changed while tar read it: the collector.
tar -czf "$tmp" -C / var/lib/station etc/station
status=$?
((status <= 1)) || die "tar ended with $status"
gzip -t "$tmp" || die "the archive is damaged"
mv -- "$tmp" "$file" || die "no name for the archive"

ls station-*.tar.gz | head -n -7 | xargs -r rm --
logger -t station-backup "finished: $file, $(stat -c %s "$file") bytes"
JOB

# The empty ones first: the job counts files. Look at the list before anything is deleted.
find /var/backups/station -name 'station-*.tar.gz' -size 0 -print -delete

# Today's backup, and with it the job deletes the oldest.
/usr/local/sbin/station-backup
