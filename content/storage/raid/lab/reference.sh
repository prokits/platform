place=/srv/pair

# Create two partitions. The disk is in use because of the archive, so the kernel has to be told about the new entries.
if [[ ! -b /dev/sdb4 ]]; then
  printf '3: size=64M, name=left\n4: size=64M, name=right\n' | sfdisk -q --append --no-reread --force /dev/sdb
  partx -u --nr 3:4 /dev/sdb
  udevadm settle
fi

# Create the mirror. If the two partitions are used for a different array, delete this array, because it contains only copies.
# With --run, mdadm does not ask any questions, and it creates a bitmap only with the option --bitmap.
array=$(lsblk -nro PATH,TYPE /dev/sdb3 | awk '$2 ~ /^raid/ { print $1; exit }')
if [[ -n $array && $(mdadm --detail --export "$array") != *MD_LEVEL=raid1*MD_DEVICES=2* ]]; then
  ! findmnt "$array" > /dev/null || umount "$array" || exit 1
  mdadm --stop "$array" && mdadm --zero-superblock /dev/sdb3 /dev/sdb4 || exit 1
  array=
fi
if [[ -z $array ]]; then
  array=/dev/md0
  mdadm --create $array --run --level=1 --raid-devices=2 --bitmap=internal /dev/sdb3 /dev/sdb4 || exit 1
fi
[[ -n $(blkid -p -s TYPE -o value "$array") ]] || mkfs.ext4 -q -L pair "$array"
mkdir -p $place
mountpoint -q $place || mount "$array" $place || exit 1
cp /var/lib/station/readings/20??-??-??.csv $place/

# Let one half fail, and replace it. The old information about the array has to be deleted from the partition. Otherwise md
# recognises it as the old half.
whole() { [[ $(cat "/sys/block/${array##*/}/md/degraded") == 0 && $(cat "/sys/block/${array##*/}/md/sync_action") == idle ]]; }
if whole || wait_for 30 whole; then
  mdadm "$array" --fail /dev/sdb4
fi
half=/dev/sdb4
[[ $(cat "/sys/block/${array##*/}/md/dev-sdb3/state" 2>/dev/null) == in_sync ]] || half=/dev/sdb3
mdadm "$array" --remove $half
mdadm --zero-superblock $half && mdadm "$array" --add $half || exit 1
wait_for 30 whole
cat /proc/mdstat

# Mount the filesystem by its UUID, because the array may have a different name after the next start.
cp /etc/fstab /etc/fstab.old
sed -i "\|^[^#]*[[:space:]]$place[[:space:]]|d" /etc/fstab
echo "UUID=$(blkid -p -s UUID -o value "$array") $place ext4 defaults,nofail 0 2" >> /etc/fstab
systemctl daemon-reload
findmnt --verify || exit 1

# Write the array to mdadm.conf. This line contains the UUID of the array, which is different from the UUID of the filesystem.
# The initramfs knows this line only after `update-initramfs -u`. This takes about a minute, so it is not done here.
sed -i '/^ARRAY/d' /etc/mdadm/mdadm.conf
mdadm --detail --scan >> /etc/mdadm/mdadm.conf
tail -n 1 /etc/mdadm/mdadm.conf
