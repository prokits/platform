place=/srv/archive

# Create a partition and a filesystem, and mount it. Whatever is on the second disk already is kept.
[[ -b /dev/sdb1 ]] || sfdisk /dev/sdb <<END
label: gpt
size=128M, name=archive
END
udevadm settle
[[ $(blkid -p -s TYPE -o value /dev/sdb1) ]] || mkfs.ext4 -L archive /dev/sdb1
mkdir -p $place
mountpoint -q $place || mount /dev/sdb1 $place
# Run this after the mount, so that it changes the top directory of the new filesystem, and not the covered one.
chown station: $place

# The line for the next start. It uses the UUID, and nofail lets gull start without the disk too. Keep a copy of the old
# file until the new one has passed both tests.
cp /etc/fstab /root/fstab.old
sed -i "\|[[:space:]]$place[[:space:]]|d" /etc/fstab
echo "UUID=$(blkid -s UUID -o value /dev/sdb1) $place ext4 defaults,nofail 0 2" >> /etc/fstab

# The archive job needs this directory. Then systemd reads both files again.
mkdir -p /etc/systemd/system/station-archive.service.d
cat > /etc/systemd/system/station-archive.service.d/override.conf <<END
[Unit]
RequiresMountsFor=$place
END
systemctl daemon-reload

# Test the line in two ways, and look at the result.
findmnt --verify && umount $place && mount $place && findmnt $place || exit 1

# Copy, compare, and only then replace the original. The last link is for an archive that does not exist yet.
cd /var/lib/station/readings
for name in 20??-??.csv.gz; do
  [[ -L $name ]] && continue
  cp -a "$name" $place/ && cmp "$name" "$place/$name" && ln -sf "$place/$name" "$name"
done
month=$(date +%Y-%m).csv.gz
[[ -e $month ]] || ln -sfn "$place/$month" "$month"

# tar stores a link as a link, so the backup job has to pack this directory too.
grep -q srv/archive /usr/local/sbin/station-backup ||
  sed -i -E '/tar /s|(/?)etc/station|& \1srv/archive|' /usr/local/sbin/station-backup
