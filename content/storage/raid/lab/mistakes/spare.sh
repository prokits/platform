# fails at: Both halves of the mirror are working
# The array was created for one disk, and the second partition was added later. It is only a spare, and nothing is copied to it.
printf "3: size=64M, name=left\n4: size=64M, name=right\n" | sfdisk -q --append --no-reread --force /dev/sdb 2> /dev/null
partx -u --nr 3:4 /dev/sdb && udevadm settle
mdadm --create /dev/md0 --run --force --level=1 --raid-devices=1 --bitmap=internal /dev/sdb3
mkfs.ext4 -q -L pair /dev/md0
mkdir -p /srv/pair && mount /dev/md0 /srv/pair && cp /var/lib/station/readings/20??-??-??.csv /srv/pair/ || exit 1
mdadm /dev/md0 --add /dev/sdb4
echo "UUID=$(blkid -p -s UUID -o value /dev/md0) /srv/pair ext4 defaults,nofail 0 2" >> /etc/fstab
mdadm --detail --scan >> /etc/mdadm/mdadm.conf
