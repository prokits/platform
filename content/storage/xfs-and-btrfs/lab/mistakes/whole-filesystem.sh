# fails at: readings-before is a read-only snapshot of it
# A snapshot of all that is mounted, it seems. What is in a subvolume of its own is not in it.
echo "size=384M, name=pool" | sfdisk -q --append --no-reread --force /dev/sdb 2> /dev/null
partx -u /dev/sdb && udevadm settle
mkdir -p /srv/pool
mkfs.btrfs -q -f /dev/sdb2 && mount /dev/sdb2 /srv/pool && cd /srv/pool || exit 1
btrfs subvolume create readings
cp /var/lib/station/readings/20??-??-??.csv readings/
btrfs subvolume snapshot -r /srv/pool readings-before
rm readings/2026-12-24.csv
