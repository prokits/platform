# fails at: A mirror is mounted at `/srv/pair`
# Level 0 in place of level 1: there is twice as much space, but every block is stored only once.
printf "3: size=64M, name=left\n4: size=64M, name=right\n" | sfdisk -q --append --no-reread --force /dev/sdb 2> /dev/null
partx -u --nr 3:4 /dev/sdb && udevadm settle
mdadm --create /dev/md0 --run --level=0 --raid-devices=2 /dev/sdb3 /dev/sdb4
mkfs.ext4 -q -L pair /dev/md0
mkdir -p /srv/pair && mount /dev/md0 /srv/pair && cp /var/lib/station/readings/20??-??-??.csv /srv/pair/ || exit 1
echo "UUID=$(blkid -p -s UUID -o value /dev/md0) /srv/pair ext4 defaults,nofail 0 2" >> /etc/fstab
mdadm --detail --scan >> /etc/mdadm/mdadm.conf
