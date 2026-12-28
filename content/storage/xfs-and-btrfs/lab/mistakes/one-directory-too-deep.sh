# fails at: The subvolume readings contains the daily files
# cp -r copies the directory itself into the subvolume, and not only its files.
echo "size=384M, name=pool" | sfdisk -q --append --no-reread --force /dev/sdb 2> /dev/null
partx -u /dev/sdb && udevadm settle
mkdir -p /srv/pool
mkfs.btrfs -q -f /dev/sdb2 && mount /dev/sdb2 /srv/pool && cd /srv/pool || exit 1
btrfs subvolume create readings
cp -r /var/lib/station/readings readings/
btrfs subvolume snapshot -r readings readings-before
rm readings/readings/2026-12-24.csv
