# after: systemd/writing-a-service systemd/the-journal systemd/timers-and-cron storage/disk-space
# The checksum, the size and the name of each monthly archive, so that the check can say after the move whether it is still
# the same. Only the first time: from then on the learner may have moved them.
sums=/var/lib/course/archives
if [[ ! -s $sums ]]; then
  mkdir -p "${sums%/*}"
  (cd "$READINGS" && cksum [0-9][0-9][0-9][0-9]-[0-9][0-9].csv.gz) > $sums 2>/dev/null
fi
true
