# fails at: readings is a subvolume with the daily files
# mkdir works, and Btrfs then refuses the snapshot. A copy takes its place.
echo "size=384M, name=pool" | sfdisk -q --append --no-reread --force /dev/sdb 2> /dev/null
partx -u /dev/sdb && udevadm settle
mkdir -p /srv/pool
mkfs.btrfs -q -f /dev/sdb2 && mount /dev/sdb2 /srv/pool && cd /srv/pool || exit 1
mkdir readings
cp /var/lib/station/readings/20??-??-??.csv readings/
btrfs subvolume snapshot -r readings readings-before
cp -a readings readings-before
rm readings/2026-12-24.csv
