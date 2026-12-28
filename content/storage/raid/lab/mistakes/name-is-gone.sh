# fails at: A mirror is mounted at `/srv/pair`
# The line in fstab contains /dev/md0, and mdadm.conf has no line. After a restart the array has a different name, and because of
# nofail there is no error message.
printf "3: size=64M, name=left\n4: size=64M, name=right\n" | sfdisk -q --append --no-reread --force /dev/sdb 2> /dev/null
partx -u --nr 3:4 /dev/sdb && udevadm settle
mdadm --create /dev/md0 --run --level=1 --raid-devices=2 --bitmap=internal /dev/sdb3 /dev/sdb4
mkfs.ext4 -q -L pair /dev/md0
mkdir -p /srv/pair && mount /dev/md0 /srv/pair && cp /var/lib/station/readings/20??-??-??.csv /srv/pair/ || exit 1
until [[ $(cat /sys/block/md0/md/degraded) == 0 && $(cat /sys/block/md0/md/sync_action) == idle ]]; do sleep 0.2; done
mdadm /dev/md0 --fail /dev/sdb4 --remove /dev/sdb4
mdadm --zero-superblock /dev/sdb4
mdadm /dev/md0 --add /dev/sdb4
until [[ $(cat /sys/block/md0/md/degraded) == 0 && $(cat /sys/block/md0/md/sync_action) == idle ]]; do sleep 0.2; done
echo "/dev/md0 /srv/pair ext4 defaults,nofail 0 2" >> /etc/fstab
# restart
