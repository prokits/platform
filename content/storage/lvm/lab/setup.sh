# after: systemd/writing-a-service systemd/the-journal systemd/timers-and-cron storage/disk-space storage/filesystems-and-mounts
# The learner creates the partition, the volume group and the volumes. This script does not change anything on the second disk.

# Store the checksum, the size and the name of each monthly archive, as lesson 10.3 does. With them, the check can find out
# whether the archives are still the same after the move. This is done only the first time, because later the learner may have
# moved the files already.
sums=/var/lib/course/archives
if [[ ! -s $sums ]]; then
  mkdir -p "${sums%/*}"
  (cd "$READINGS" && cksum [0-9][0-9][0-9][0-9]-[0-9][0-9].csv.gz) > $sums 2>/dev/null
fi
true
