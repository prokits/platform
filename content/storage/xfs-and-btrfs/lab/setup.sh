# after: systemd/writing-a-service systemd/the-journal systemd/timers-and-cron storage/disk-space storage/filesystems-and-mounts
# The learner makes the partition, its filesystems and /srv/pool. If they are there already, from the last visit or from a
# later lesson, they stay as they are: nothing here goes near /dev/sdb.

# Changes one bit of a file on the disk. The learner reads it in the lesson before they run it.
give "$HOME_L/flip" 755 <<'SCRIPT'
#!/bin/bash
# Changes one bit of a file on the disk, as an old disk might.
#   sudo ~/flip /srv/pool/day.csv
# The filesystem is unmounted meanwhile, so it hears nothing of it.
# A second run turns the same bit back.
file=$1
place=/srv/pool        # nothing outside of this is ever touched
die() { echo "flip: $*" >&2; exit 1; }

((UID == 0)) || die "only root may write to a disk"
[[ -f $file ]] || die "there is no file $file"
[[ $(findmnt -no TARGET -T "$file") == "$place" ]] ||
  die "$file is not on a filesystem mounted at $place"
disk=$(findmnt -nvo SOURCE "$place")
(($(findmnt -nvro SOURCE | grep -cxF "$disk") == 1)) ||
  die "$disk is mounted somewhere else too"

# The first digit of the wind at noon. Where is it in the file?
byte=$(grep -boam1 'T12:00:00Z,[0-9]' "$file" | cut -d: -f1)
[[ $byte ]] || die "found no reading of 12:00:00 in $file"
byte=$((byte + 11))
digit=$(tail -c +$((byte + 1)) "$file" | head -c 1)

# And where on the disk? filefrag says so, with -b1 in bytes.
sync -f "$file"
at=$(filefrag -e -b1 "$file" | tr -s ' .:' ' ' | awk -v b="$byte" \
  '$1 ~ /^[0-9]+$/ && $2 <= b && b <= $3 { print $4 + b - $2 }')
size=$(stat -fc %s "$place") type=$(stat -fc %T "$place")

umount "$place" || exit 1
if [[ $type == btrfs ]]; then
  # Btrfs has addresses of its own, and a list that says what lies
  # where on the disk. Take the first copy.
  at=$(btrfs inspect-internal dump-tree -t chunk "$disk" |
    awk -v at="$at" '$5 == "CHUNK_ITEM" { start = $6 + 0 }
      $1 == "length" { here = start <= at && at < start + $2 }
      here && $1 $2 == "stripe0" { print $6 + at - start }')
fi
there=$(dd if="$disk" bs=1 skip="$at" count=1 status=none)
if [[ $there == "$digit" ]]; then
  printf %s $((digit ^ 4)) |
    dd of="$disk" bs=1 seek="$at" conv=notrunc,fsync status=none
  echo "Block $((at / size)) of $disk: a $digit is now a $((digit ^ 4))"
else
  echo "flip: that digit is not where it should be, nothing changed" >&2
fi
mount "$disk" "$place"
SCRIPT
true
