place=/srv/pair

# Two partitions. The table is in use because of the archive, so the kernel has to be told about the new entries.
if [[ ! -b /dev/sdb4 ]]; then
  printf '3: size=64M, name=left\n4: size=64M, name=right\n' | sfdisk -q --append --no-reread --force /dev/sdb
  partx -u --nr 3:4 /dev/sdb
  udevadm settle
fi

# The mirror. Something else that was made of the two partitions goes: it holds nothing but copies. With --run mdadm does
# not ask, and makes no bitmap unless it is told to.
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

# A half fails, and a new one comes in for it. The old notes on it have to go, or md takes it for the one that it knows.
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

# The filesystem by its own UUID, whatever the array is called after a start.
cp /etc/fstab /etc/fstab.old
sed -i "\|^[^#]*[[:space:]]$place[[:space:]]|d" /etc/fstab
echo "UUID=$(blkid -p -s UUID -o value "$array") $place ext4 defaults,nofail 0 2" >> /etc/fstab
systemctl daemon-reload
findmnt --verify || exit 1

# And the array by the UUID of the array, which is another one. For the start itself to know this line, `update-initramfs -u`
# has to follow. It takes about a minute, so it is left to you.
sed -i '/^ARRAY/d' /etc/mdadm/mdadm.conf
mdadm --detail --scan >> /etc/mdadm/mdadm.conf
tail -n 1 /etc/mdadm/mdadm.conf
