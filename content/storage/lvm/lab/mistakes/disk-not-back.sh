# fails at: The group `data` has both partitions
# As the lesson leaves it before the task: sdb1 was moved off and taken out of the group, and the volume grew on the other
# partition alone, as far as that goes.
export LVM_SUPPRESS_FD_WARNINGS=1
echo "size=384M, name=pool" | sfdisk -q --append --no-reread --force /dev/sdb
partx -u /dev/sdb
udevadm settle
pvcreate /dev/sdb2 && vgcreate data /dev/sdb2 && lvcreate -n archive -L 100M data
mkfs.ext4 -q -L archive /dev/data/archive
mount /dev/data/archive /mnt && cp -a /srv/archive/. /mnt/ && umount /mnt
sed -i 's|^UUID=[^ ]* /srv/archive|/dev/data/archive /srv/archive|' /etc/fstab
systemctl daemon-reload
umount /srv/archive && mount /srv/archive
vgextend --yes data /dev/sdb1
lvextend -r -L +80M data/archive /dev/sdb1
pvmove -i 1 /dev/sdb1
vgreduce data /dev/sdb1
lvextend -r -l +100%FREE data/archive
