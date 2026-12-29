# The space of the deleted log is free as soon as the program that has it open ends.
systemctl stop sensor-debug

# The new job. It writes to a temporary name, tests the result, and only then gives it the name of a backup. It deletes the
# old backups at the very end. The function die writes a message to the journal before the script ends.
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

# Delete the empty files first, because the job counts files. The option -print shows which ones they are.
find /var/backups/station -name 'station-*.tar.gz' -size 0 -print -delete

# Make the backup of today. At the end, the job deletes the oldest ones.
/usr/local/sbin/station-backup
