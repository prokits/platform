# Run as root.
place=/srv/pool

# Create the partition. sdb1 is mounted, so the kernel has to be told about the new entry separately.
if [[ ! -b /dev/sdb2 ]]; then
  echo 'size=384M, name=pool' | sfdisk -q --append --no-reread --force /dev/sdb
  partx -u /dev/sdb
  udevadm settle
fi

# Create a new filesystem. It contains only copies, so nothing is lost. With two copies of each block, a scrub can repair a
# damaged one. If the partition is in use for something else, mkfs refuses, and nothing is changed.
! mountpoint -q $place || umount $place || exit 1
mkfs.btrfs -q -f -L pool -d dup /dev/sdb2 || exit 1
mkdir -p $place
mount /dev/sdb2 $place
cd $place || exit 1

# Only a subvolume can have snapshots.
btrfs subvolume create readings
cp -a /var/lib/station/readings/20??-??-??.csv readings/

# First the snapshot, then the "mistake", and then the file comes back.
btrfs subvolume snapshot -r readings readings-before
rm readings/2026-12-24.csv
ls readings-before/2026-12-24.csv
cp -a readings-before/2026-12-24.csv readings/
