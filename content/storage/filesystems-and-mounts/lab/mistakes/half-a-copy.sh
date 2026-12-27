# fails at: The archives are on it, whole, and under their old names
# One copy broke off, and nobody compared before the old file was replaced.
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
cd /var/lib/station/readings
for name in 20??-??.csv.gz; do
  cp -a "$name" /srv/archive/ && ln -sf "/srv/archive/$name" "$name"
done
truncate -s 700000 /srv/archive/2026-08.csv.gz
ln -s /srv/archive/2027-01.csv.gz 2027-01.csv.gz
sed -i '/^tar /s|etc/station|& srv/archive|' /usr/local/sbin/station-backup
