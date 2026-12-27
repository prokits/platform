# after: systemd/writing-a-service systemd/the-journal systemd/timers-and-cron storage/disk-space storage/filesystems-and-mounts
# The learner makes the partitions, the array and /srv/pair. Whatever is on the second disk already stays as it is: nothing
# here goes near /dev/sdb.

# Shows what each half of a mirror has of a file, and changes a bit on one of them. The learner reads it before they run it.
give "$HOME_L/halves" 755 <<'SCRIPT'
#!/bin/bash
# What does each half of the mirror have? Shows the line of 12:00.
#   sudo ~/halves /srv/pair/day.csv
# With one half named, it first changes one bit of the wind there, as
# an old disk might. md hears nothing of it. A second time turns the
# same bit back.
#   sudo ~/halves /srv/pair/day.csv /dev/sdb3
file=$1 half=${2##*/}
place=/srv/pair        # nothing outside of this is ever touched
die() { echo "halves: $*" >&2; exit 1; }

((UID == 0)) || die "only root may read a disk"
[[ -f $file ]] || die "there is no file $file"
[[ $(findmnt -no TARGET -T "$file") == "$place" ]] ||
  die "$file is not on a filesystem mounted at $place"
array=$(findmnt -nvo SOURCE "$place")
md=/sys/block/${array##*/}/md
[[ $(cat "$md/level" 2> /dev/null) == raid1 ]] ||
  die "$array is not a mirror"
[[ -z $half ]] ||
  [[ $(cat "$md/dev-$half/state" 2> /dev/null) == in_sync ]] ||
  die "/dev/$half is not a working half of $array"

# Where in the file is the line? And where on the array? filefrag
# says so, with -b1 in bytes.
line=$(grep -boam1 '20..-..-..T12:00:00Z' "$file" | cut -d: -f1)
[[ $line ]] || die "found no reading of 12:00:00 in $file"
sync -f "$file"
at=$(filefrag -e -b1 "$file" | tr -s ' .:' ' ' | awk -v b="$line" \
  '$1 ~ /^[0-9]+$/ && $2 <= b && b <= $3 { print $4 + b - $2 }')

# Each half has some sectors of its own in front, for md's notes.
start() { echo $((at + 512 * $(cat "$md/dev-$1/offset"))); }

if [[ $half ]]; then
  blockdev --flushbufs "/dev/$half"
  wind=$(($(start "$half") + 21))
  digit=$(dd if="/dev/$half" bs=1 skip=$wind count=1 status=none)
  [[ $digit == [0-9] ]] || die "there is no digit where it should be"
  printf %s $((digit ^ 4)) |
    dd of="/dev/$half" bs=1 seek=$wind conv=notrunc,fsync status=none
  # Make the kernel forget what it has of the file in memory.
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
