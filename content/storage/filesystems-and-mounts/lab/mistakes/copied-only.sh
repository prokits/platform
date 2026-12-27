# fails at: The archives are on it, whole, and under their old names
# Copied, and nothing replaced: the archives take up twice the room, and the job goes on with the old ones.
echo 'size=128M, name=archive' | sfdisk -q --label gpt /dev/sdb
udevadm settle
mkfs.ext4 -q -L archive /dev/sdb1
mkdir -p /srv/archive
mount /dev/sdb1 /srv/archive
chown station: /srv/archive
echo "UUID=$(blkid -p -s UUID -o value /dev/sdb1) /srv/archive ext4 defaults,nofail 0 2" >> /etc/fstab
mkdir -p /etc/systemd/system/station-archive.service.d
printf '[Unit]\nRequiresMountsFor=/srv/archive\n' > /etc/systemd/system/station-archive.service.d/override.conf
systemctl daemon-reload
cp -a /var/lib/station/readings/20??-??.csv.gz /srv/archive/
sed -i '/^tar /s|etc/station|& srv/archive|' /usr/local/sbin/station-backup
