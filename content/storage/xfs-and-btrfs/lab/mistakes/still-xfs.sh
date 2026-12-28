# fails at: A Btrfs filesystem is mounted at /srv/pool
# The filesystem is still the one from the first half of the lesson.
echo "size=384M, name=pool" | sfdisk -q --append --no-reread --force /dev/sdb 2> /dev/null
partx -u /dev/sdb && udevadm settle
mkdir -p /srv/pool
mkfs.xfs -q -f /dev/sdb2 && mount /dev/sdb2 /srv/pool && cd /srv/pool || exit 1
mkdir readings
cp /var/lib/station/readings/20??-??-??.csv readings/
