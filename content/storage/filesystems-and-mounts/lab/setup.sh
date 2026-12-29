# after: systemd/writing-a-service systemd/the-journal systemd/timers-and-cron storage/disk-space
# Store the checksum, the size and the name of each monthly archive, so that the check can compare them after the move.
# This happens only the first time, because later the learner may have moved the files.
sums=/var/lib/course/archives
if [[ ! -s $sums ]]; then
  mkdir -p "${sums%/*}"
  (cd "$READINGS" && cksum [0-9][0-9][0-9][0-9]-[0-9][0-9].csv.gz) > $sums 2>/dev/null
fi
true
