# after: systemd/writing-a-service systemd/the-journal systemd/timers-and-cron storage/disk-space storage/filesystems-and-mounts
# The learner creates the partition, its filesystems and /srv/pool. If they exist already, from the last visit or from a later
# lesson, they stay as they are: nothing here touches /dev/sdb.

# Changes one bit of a file on the disk. The learner reads this script in the lesson before they run it.
give "$HOME_L/flip" 755 <<'SCRIPT'
#!/bin/bash
# Changes one bit of a file on the disk, as an old disk might do.
#   sudo ~/flip /srv/pool/day.csv
# While this happens, the filesystem is unmounted, so it does not
# see the change. On ext4 and XFS, a second run of the script changes
# the same bit back.
file=$1
place=/srv/pool        # nothing outside this directory is changed
die() { echo "flip: $*" >&2; exit 1; }

((UID == 0)) || die "you need sudo, only root may write to a disk"
[[ -f $file ]] || die "there is no file $file"
[[ $(findmnt -no TARGET -T "$file") == "$place" ]] ||
  die "$file is not on a filesystem that is mounted at $place"
disk=$(findmnt -nvo SOURCE "$place")
(($(findmnt -nvro SOURCE | grep -cxF "$disk") == 1)) ||
  die "$disk is also mounted in another place"

# Step 1: at which byte of the file is the wind speed of 12:00?
byte=$(grep -boam1 'T12:00:00Z,[0-9]' "$file" | cut -d: -f1)
[[ $byte ]] || die "there is no reading of 12:00:00 in $file"
byte=$((byte + 11))
digit=$(tail -c +$((byte + 1)) "$file" | head -c 1)

# Step 2: where is this byte on the disk? filefrag knows it.
# With -b1, it counts in bytes and not in blocks.
sync -f "$file"
at=$(filefrag -e -b1 "$file" | tr -s ' .:' ' ' | awk -v b="$byte" \
  '$1 ~ /^[0-9]+$/ && $2 <= b && b <= $3 { print $4 + b - $2 }')
size=$(stat -fc %s "$place") type=$(stat -fc %T "$place")

# Step 3: unmount the filesystem.
umount "$place" || exit 1
if [[ $type == btrfs ]]; then
  # Btrfs uses its own numbers for the blocks. It has a list that
  # says where they are on the disk. Take the first copy.
  at=$(btrfs inspect-internal dump-tree -t chunk "$disk" |
    awk -v at="$at" '$5 == "CHUNK_ITEM" { start = $6 + 0 }
      $1 == "length" { here = start <= at && at < start + $2 }
      here && $1 $2 == "stripe0" { print $6 + at - start }')
fi

# Step 4: change one bit of the digit, and write it back with dd.
there=$(dd if="$disk" bs=1 skip="$at" count=1 status=none)
if [[ $there == "$digit" ]]; then
  new=$((digit ^ 4))
  printf %s "$new" |
    dd of="$disk" bs=1 seek="$at" conv=notrunc,fsync status=none
  echo "Block $((at / size)) of $disk: the digit $digit is now a $new"
else
  echo "flip: the digit was not found, so nothing was changed" >&2
fi

# Step 5: mount the filesystem again.
mount "$disk" "$place"
SCRIPT
true
