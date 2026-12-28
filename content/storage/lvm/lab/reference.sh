export LVM_SUPPRESS_FD_WARNINGS=1
place=/srv/archive volume=/dev/data/archive

# Create a second partition. The disk is in use because of sdb1, so the kernel has to be told about the new entry.
if [[ ! -b /dev/sdb2 ]]; then
  echo 'size=384M, name=pool' | sfdisk -q --append --no-reread --force /dev/sdb
  partx -u /dev/sdb
  udevadm settle
fi

# Create the three layers. If the filesystem of lesson 10.5 is still in sdb2, it is overwritten, because it contains only copies.
if [[ ! -b $volume ]]; then
  ! mountpoint -q /srv/pool || umount /srv/pool || exit 1
  pvcreate --yes /dev/sdb2 && vgcreate data /dev/sdb2 && lvcreate --yes -n archive -L 100M data || exit 1
fi
[[ $(blkid -p -s TYPE -o value $volume) ]] || mkfs.ext4 -q -L archive $volume

# Copy the archives and compare them, while the old filesystem stays in use. Nothing is replaced yet.
if [[ ! $(findmnt -no SOURCE --mountpoint $place) -ef $volume ]]; then
  mount $volume /mnt
  cp -a $place/. /mnt/ && diff -r $place /mnt || exit 1
  # umount returns when everything has been written to the disk.
  umount /mnt

  # Change the line for the next start first, and then switch on the running system.
  cp /etc/fstab /etc/fstab.old
  sed -i "s|^[^#[:space:]]*\([[:space:]]*$place[[:space:]]\)|$volume\1|" /etc/fstab
  systemctl daemon-reload
  findmnt --verify && umount $place && mount $place && findmnt $place || exit 1
fi

# LVM does not change the size of a volume that has a snapshot. Merge the snapshot, so that a file which was deleted for the
# experiment comes back. A snapshot that is full cannot be merged, so delete it. If a merge is waiting because the volume was
# in use, it starts when the volume is activated again.
for snapshot in $(lvs --noheadings -o lv_name -S 'origin=archive' data); do
  ! findmnt /dev/data/"$snapshot" > /dev/null || umount /dev/data/"$snapshot"
  umount $place || exit 1
  lvconvert --merge -i 1 data/"$snapshot" || lvremove --yes data/"$snapshot"
  mount $place
done
if [[ $(lvs --noheadings -o lv_attr data/archive) == *O[wr]* ]]; then
  umount $place && lvchange -an data/archive && lvchange -ay data/archive
  wait_for 30 eval '[[ $(lvs --noheadings -o lv_attr data/archive) != *O[wr]* ]]'
  mount $place
fi

# Add the old partition to the group only now, because vgextend deletes the filesystem in it.
pvs --noheadings -o vg_name /dev/sdb1 2>/dev/null | grep -qw data || vgextend --yes data /dev/sdb1 || exit 1

# Make the volume larger. With -r, the filesystem in it grows too, and it can stay mounted.
size=$(lvs --noheadings --units m --nosuffix -o lv_size data/archive)
((${size%.*} >= 420)) || lvextend -r -L 420M data/archive
df -h $place
dmsetup table
