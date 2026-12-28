# fails at: The volume group `data` contains both partitions
# The volume was mounted while the old filesystem was still mounted at the same place. So `sdb1` is still in use, and
# `vgextend` refuses it.
export LVM_SUPPRESS_FD_WARNINGS=1
echo "size=384M, name=pool" | sfdisk -q --append --no-reread --force /dev/sdb
partx -u /dev/sdb
udevadm settle
pvcreate /dev/sdb2 && vgcreate data /dev/sdb2 && lvcreate -n archive -L 100M data
mkfs.ext4 -q -L archive /dev/data/archive
mount /dev/data/archive /mnt && cp -a /srv/archive/. /mnt/ && umount /mnt
sed -i 's|^UUID=[^ ]* /srv/archive|/dev/data/archive /srv/archive|' /etc/fstab
systemctl daemon-reload
mount /dev/data/archive /srv/archive
vgextend --yes data /dev/sdb1
lvextend -r -l +100%FREE data/archive
