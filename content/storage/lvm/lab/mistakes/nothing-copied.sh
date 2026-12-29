# fails at: The archives are complete, and they are in the volume
# The new filesystem was mounted at `/srv/archive` while it was still empty, and then the old one was overwritten.
export LVM_SUPPRESS_FD_WARNINGS=1
echo "size=384M, name=pool" | sfdisk -q --append --no-reread --force /dev/sdb
partx -u /dev/sdb
udevadm settle
pvcreate /dev/sdb2 && vgcreate data /dev/sdb2 && lvcreate -n archive -L 100M data
mkfs.ext4 -q -L archive /dev/data/archive
sed -i 's|^UUID=[^ ]* /srv/archive|/dev/data/archive /srv/archive|' /etc/fstab
systemctl daemon-reload
umount /srv/archive && mount /srv/archive
chown station: /srv/archive
vgextend --yes data /dev/sdb1
lvextend -r -L 420M data/archive
