# fails at: The archive job can use the volume
# The files were copied by root and without `-a`, so all files and the top directory belong to root now.
export LVM_SUPPRESS_FD_WARNINGS=1
echo "size=384M, name=pool" | sfdisk -q --append --no-reread --force /dev/sdb
partx -u /dev/sdb
udevadm settle
pvcreate /dev/sdb2 && vgcreate data /dev/sdb2 && lvcreate -n archive -L 100M data
mkfs.ext4 -q -L archive /dev/data/archive
mount /dev/data/archive /mnt && cp -r /srv/archive/*.csv.gz /mnt/ && umount /mnt
sed -i 's|^UUID=[^ ]* /srv/archive|/dev/data/archive /srv/archive|' /etc/fstab
systemctl daemon-reload
umount /srv/archive && mount /srv/archive
vgextend --yes data /dev/sdb1
lvextend -r -L 420M data/archive
