place=/srv/archive

# A partition, a filesystem, a mount. What is on the second disk already stays.
[[ -b /dev/sdb1 ]] || sfdisk /dev/sdb <<END
label: gpt
size=128M, name=archive
END
udevadm settle
[[ $(blkid -p -s TYPE -o value /dev/sdb1) ]] || mkfs.ext4 -L archive /dev/sdb1
mkdir -p $place
mountpoint -q $place || mount /dev/sdb1 $place
# Only now: this is the top directory of the new filesystem, and not the one under it.
chown station: $place

# The line that brings it back, by the UUID, so that gull starts without the disk too. A file is better than none: keep the
# old one until the new one has passed.
cp /etc/fstab /root/fstab.old
sed -i "\|[[:space:]]$place[[:space:]]|d" /etc/fstab
echo "UUID=$(blkid -s UUID -o value /dev/sdb1) $place ext4 defaults,nofail 0 2" >> /etc/fstab

# The archive job needs that directory. systemd reads both files anew.
mkdir -p /etc/systemd/system/station-archive.service.d
cat > /etc/systemd/system/station-archive.service.d/override.conf <<END
[Unit]
RequiresMountsFor=$place
END
systemctl daemon-reload

# Two tests of the line, and a look at what came of them.
findmnt --verify && umount $place && mount $place && findmnt $place || exit 1

# Copy, compare, and only then replace. The last link is for an archive that does not exist yet.
cd /var/lib/station/readings
for name in 20??-??.csv.gz; do
  [[ -L $name ]] && continue
  cp -a "$name" $place/ && cmp "$name" "$place/$name" && ln -sf "$place/$name" "$name"
done
month=$(date +%Y-%m).csv.gz
[[ -e $month ]] || ln -sfn "$place/$month" "$month"

# A backup keeps a link as a link, so the job has to take the directory as well.
grep -q srv/archive /usr/local/sbin/station-backup ||
  sed -i -E '/tar /s|(/?)etc/station|& \1srv/archive|' /usr/local/sbin/station-backup
