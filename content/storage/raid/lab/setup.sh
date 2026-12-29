# after: systemd/writing-a-service systemd/the-journal systemd/timers-and-cron storage/disk-space storage/filesystems-and-mounts
# The learner creates the partitions, the array and /srv/pair. This script does not change anything on the second disk.

# Shows what each half of a mirror contains at one place of a file, and can change a bit there. The learner reads the script
# before they run it.
give "$HOME_L/halves" 755 <<'SCRIPT'
#!/bin/bash
# This script shows what each half of the mirror contains. It prints
# the reading of 12:00 from both halves:
#   sudo ~/halves /srv/pair/day.csv
# If you add the name of one half, the script first changes one bit
# of the wind speed there, like a disk that makes a mistake. The
# kernel does not notice the change. If you run the same command a
# second time, it changes the bit back.
#   sudo ~/halves /srv/pair/day.csv /dev/sdb3
file=$1 half=${2##*/}
place=/srv/pair    # the script never changes anything outside of it
die() { echo "halves: $*" >&2; exit 1; }

((UID == 0)) || die "only root can read a disk directly, so use sudo"
[[ -f $file ]] || die "the file $file does not exist"
[[ $(findmnt -no TARGET -T "$file") == "$place" ]] ||
  die "$file is not in the filesystem that is mounted at $place"
array=$(findmnt -nvo SOURCE "$place")
md=/sys/block/${array##*/}/md
[[ $(cat "$md/level" 2> /dev/null) == raid1 ]] ||
  die "$array is not a mirror (RAID 1)"
[[ -z $half ]] ||
  [[ $(cat "$md/dev-$half/state" 2> /dev/null) == in_sync ]] ||
  die "/dev/$half is not a working half of $array"

# Find the place of the line in the file, and then its place in the
# array. filefrag prints this place, and with -b1 it counts in bytes.
line=$(grep -boam1 '20..-..-..T12:00:00Z' "$file" | cut -d: -f1)
[[ $line ]] || die "there is no reading of 12:00:00 in $file"
sync -f "$file"
at=$(filefrag -e -b1 "$file" | tr -s ' .:' ' ' | awk -v b="$line" \
  '$1 ~ /^[0-9]+$/ && $2 <= b && b <= $3 { print $4 + b - $2 }')

# Each half begins with some sectors that contain the information
# about the array. The contents of the array begin after them.
start() { echo $((at + 512 * $(cat "$md/dev-$1/offset"))); }

if [[ $half ]]; then
  blockdev --flushbufs "/dev/$half"
  wind=$(($(start "$half") + 21))
  digit=$(dd if="/dev/$half" bs=1 skip=$wind count=1 status=none)
  [[ $digit == [0-9] ]] || die "there is no digit at this place"
  printf %s $((digit ^ 4)) |
    dd of="/dev/$half" bs=1 seek=$wind conv=notrunc,fsync status=none
  # Remove the file from the memory of the kernel, so that the next
  # program reads it from the disk.
  dd if="$file" iflag=nocache count=0 status=none
fi

for link in "$md"/rd*; do
  one=$(readlink "$link")
  one=${one#dev-}
  blockdev --flushbufs "/dev/$one"
  echo "$one: $(dd if="/dev/$one" bs=1 skip="$(start "$one")" count=30 \
    status=none)"
done
SCRIPT
true
