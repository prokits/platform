# fails at: The new filesystem is mounted
# The filesystem exists, but it was never mounted. The archives were copied into the directory on the main disk.
echo 'size=128M, name=archive' | sfdisk -q --label gpt /dev/sdb
udevadm settle
mkfs.ext4 -q -L archive /dev/sdb1
mkdir -p /srv/archive
chown station: /srv/archive
cd /var/lib/station/readings
for name in 20??-??.csv.gz; do
  cp -a "$name" /srv/archive/ && ln -sf "/srv/archive/$name" "$name"
done
ln -s /srv/archive/2027-01.csv.gz 2027-01.csv.gz
sed -i '/^tar /s|etc/station|& srv/archive|' /usr/local/sbin/station-backup
