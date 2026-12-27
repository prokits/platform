export LVM_SUPPRESS_FD_WARNINGS=1
place=/srv/archive volume=/dev/data/archive

# A second partition. The table is in use because of sdb1, so the kernel has to be told about the new entry.
if [[ ! -b /dev/sdb2 ]]; then
  echo 'size=384M, name=pool' | sfdisk -q --append --no-reread --force /dev/sdb
  partx -u /dev/sdb
  udevadm settle
fi

# The three layers. If lesson 10.5 has left its pool on sdb2, that goes: it holds nothing but copies.
if [[ ! -b $volume ]]; then
  ! mountpoint -q /srv/pool || umount /srv/pool || exit 1
  pvcreate --yes /dev/sdb2 && vgcreate data /dev/sdb2 && lvcreate --yes -n archive -L 100M data || exit 1
fi
[[ $(blkid -p -s TYPE -o value $volume) ]] || mkfs.ext4 -q -L archive $volume

# Copy and compare while the old filesystem stays in use. Nothing is replaced yet.
if [[ ! $(findmnt -no SOURCE --mountpoint $place) -ef $volume ]]; then
  mount $volume /mnt
  cp -a $place/. /mnt/ && diff -r $place /mnt || exit 1
  # umount comes back when all of it is on the disk.
  umount /mnt

  # First the line for the next start, then the change on the running system.
  cp /etc/fstab /etc/fstab.old
  sed -i "s|^[^#[:space:]]*\([[:space:]]*$place[[:space:]]\)|$volume\1|" /etc/fstab
  systemctl daemon-reload
  findmnt --verify && umount $place && mount $place && findmnt $place || exit 1
fi

# A snapshot is in the way of a change of size. Merge it, so that a file which was deleted for practice comes back. One
# that is full has nothing to give back and goes. A merge that waits for the volume starts when that is switched on.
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

# Only now the old partition may go into the group. vgextend wipes the filesystem on it.
pvs --noheadings -o vg_name /dev/sdb1 2>/dev/null | grep -qw data || vgextend --yes data /dev/sdb1 || exit 1

# The volume grows over both partitions, and -r has the filesystem follow. Nobody has to stop using it.
size=$(lvs --noheadings --units m --nosuffix -o lv_size data/archive)
((${size%.*} >= 420)) || lvextend -r -L 420M data/archive
df -h $place
dmsetup table
