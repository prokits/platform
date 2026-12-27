place=/srv/pool

# The partition. The table is in use because of sdb1, so the kernel has to be told about the new entry.
if [[ ! -b /dev/sdb2 ]]; then
  echo 'size=384M, name=pool' | sfdisk -q --append --no-reread --force /dev/sdb
  partx -u /dev/sdb
  udevadm settle
fi

# A new filesystem for the pool, which holds nothing but copies. Two copies of each block, so that a scrub can mend one.
# If the partition belongs to something else by now, mkfs says that it is busy, and nothing is lost.
! mountpoint -q $place || umount $place || exit 1
mkfs.btrfs -q -f -L pool -d dup /dev/sdb2 || exit 1
mkdir -p $place
mount /dev/sdb2 $place

# Snapshots are made of subvolumes, so the readings get one.
btrfs subvolume create $place/readings
cp -a /var/lib/station/readings/20??-??-??.csv $place/readings/

# First the snapshot, then the accident.
btrfs subvolume snapshot -r $place/readings $place/readings-before
rm $place/readings/2026-12-24.csv
ls $place/readings-before/2026-12-24.csv
