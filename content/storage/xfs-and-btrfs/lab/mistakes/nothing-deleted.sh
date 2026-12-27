# fails at: A file is deleted from readings, and the snapshot has it
# Everything is ready, and the accident has not happened.
echo "size=384M, name=pool" | sfdisk -q --append --no-reread --force /dev/sdb 2> /dev/null
partx -u /dev/sdb && udevadm settle
mkdir -p /srv/pool
mkfs.btrfs -q -f /dev/sdb2 && mount /dev/sdb2 /srv/pool && cd /srv/pool || exit 1
btrfs subvolume create readings
cp /var/lib/station/readings/20??-??-??.csv readings/
btrfs subvolume snapshot -r readings readings-before
