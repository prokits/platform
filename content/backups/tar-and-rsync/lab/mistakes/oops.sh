# fails at: Two snapshots of `/var/lib/station`, each one complete
# Practised on the real thing: a line behind an old day, in both snapshots at once.
install -d -m 700 /srv/archive/backup /srv/archive/backup/snapshots
cd /srv/archive/backup
tar --acls -czf etc.tar.gz /etc /srv/team
cd snapshots
rsync -a /var/lib/station/ 1/
rsync -a --link-dest=../1 /var/lib/station/ 2/
echo oops >> 2/readings/2027-01-03.csv
