# What lesson 10.1 leaves on the server: nobody holds the deleted log, seven good backups at most, one of them from
# today, and a job that keeps it so and deletes nothing on a night that fails. A job of the learner's own stays if the
# lesson's check is content with it.
#
# Takes about 10 s when there is no backup from today, because then it makes one.
store=/var/backups/station job=/usr/local/sbin/station-backup

# setup.sh of the lesson looks for this, and does not fill the disk again.
mkdir -p /var/lib/course && touch /var/lib/course/disk-space
systemctl stop sensor-debug 2>/dev/null

ours() {
  cat <<'JOB'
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
}

# The lesson's check is on the machine if the lesson has been open. Otherwise nobody has had a reason to change the job.
works() {
  local said checks=/usr/local/lib/course/items/storage/disk-space/checks.sh
  [[ -x $job ]] && cmp -s <(sed 's~ srv/archive$~~' $job) <(ours) && return 0
  [[ -r $checks ]] || return 1
  said=$(. $checks; try_job)
  [[ $said == *$'\001S'* && $said != *$'\001F'* ]]
}

if ! works; then
  rm -f $job
  ours > $job && chmod 755 $job
fi
grep -rqs "^[^#]*station-backup" /etc/crontab /etc/cron.* /var/spool/cron/crontabs /etc/systemd/system ||
  echo "0 3 * * * root $job" > /etc/cron.d/station-backup

# What is empty or damaged is no backup, and must not be counted as one. Files that were there when gull was started this
# morning and have not been touched since are whole, unless they are empty.
morning=$(date -d "2027-01-05 08:57" +%s)
for file in $store/station-*.tar.gz; do
  [[ -s $file ]] && { (($(stat -c %Z "$file") < morning)) || gzip -t "$file" 2>/dev/null; } || rm -f "$file"
done
[[ -e $store/station-$(today).tar.gz ]] || $job > /dev/null 2>&1
(cd $store && ls station-*.tar.gz | head -n -7 | xargs -r rm --)

# Is it as it should be?
[[ $(systemctl is-active sensor-debug) != active && -s $store/station-$(today).tar.gz &&
  $(ls $store/station-*.tar.gz | wc -l) -le 7 && -z $(find $store -name 'station-*.tar.gz' -size 0) ]]
