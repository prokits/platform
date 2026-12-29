# fails at: There are two complete snapshots of `/var/lib/station`
# Somebody has added a line to an old file in one snapshot. Both snapshots share this file.
install -d -m 700 /srv/archive/backup /srv/archive/backup/snapshots
cd /srv/archive/backup
tar --acls -czf etc.tar.gz /etc /srv/team
cd snapshots
rsync -a /var/lib/station/ 1/
rsync -a --link-dest=../1 /var/lib/station/ 2/
echo oops >> 2/readings/2027-01-03.csv
