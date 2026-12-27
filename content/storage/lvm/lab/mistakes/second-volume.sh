# fails at: The volume and its filesystem have 400 MB or more
# The new room went into a second volume, and not into the first.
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
lvcreate --yes -n archive2 -L 320M data
mkfs.ext4 -q /dev/data/archive2
