# fails at: What is the same in both is there once
# The path after --link-dest starts from the new directory. rsync says that it is not there, and copies everything.
install -d -m 700 /srv/archive/backup /srv/archive/backup/snapshots
cd /srv/archive/backup
tar --acls -czf etc.tar.gz /etc /srv/team
cd snapshots
rsync -a /var/lib/station/ 2027-01-05-a/
rsync -a --link-dest=2027-01-05-a /var/lib/station/ 2027-01-05-b/
