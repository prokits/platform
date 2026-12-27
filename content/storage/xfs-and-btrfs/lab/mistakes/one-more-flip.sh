# fails at: Every block matches its checksum
# All is well, and then ~/flip runs once more. With one copy of each block there is nothing to mend it with.
echo "size=384M, name=pool" | sfdisk -q --append --no-reread --force /dev/sdb 2> /dev/null
partx -u /dev/sdb && udevadm settle
mkdir -p /srv/pool
mkfs.btrfs -q -f /dev/sdb2 && mount /dev/sdb2 /srv/pool && cd /srv/pool || exit 1
btrfs subvolume create readings
cp /var/lib/station/readings/20??-??-??.csv readings/
btrfs subvolume snapshot -r readings readings-before
rm readings/2026-12-24.csv
cd /
/home/learner/flip /srv/pool/readings/2026-12-23.csv
