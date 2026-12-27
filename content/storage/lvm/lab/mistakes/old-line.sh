# fails at: `/etc/fstab` brings it back
# Mounted by hand, and the line in fstab still has the UUID of the filesystem that vgextend has wiped. It works until the
# next start.
export LVM_SUPPRESS_FD_WARNINGS=1
echo "size=384M, name=pool" | sfdisk -q --append --no-reread --force /dev/sdb
partx -u /dev/sdb
udevadm settle
pvcreate /dev/sdb2 && vgcreate data /dev/sdb2 && lvcreate -n archive -L 100M data
mkfs.ext4 -q -L archive /dev/data/archive
mount /dev/data/archive /mnt && cp -a /srv/archive/. /mnt/ && umount /mnt
umount /srv/archive && mount /dev/data/archive /srv/archive
vgextend --yes data /dev/sdb1
lvextend -r -L 420M data/archive
