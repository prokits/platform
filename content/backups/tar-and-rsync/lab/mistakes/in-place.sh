# fails at: Nobody has changed the older snapshot
# The second snapshot was made with cp -al, and then rsync has changed its files in place.
install -d -m 700 /srv/archive/backup /srv/archive/backup/snapshots
cd /srv/archive/backup
tar --acls -czf etc.tar.gz /etc /srv/team
cd snapshots
rsync -a /var/lib/station/ 1/
sleep 11
cp -al 1 2
rsync -a --delete --inplace /var/lib/station/ 2/
