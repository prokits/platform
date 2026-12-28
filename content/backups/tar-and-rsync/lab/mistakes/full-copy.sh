# fails at: The snapshots share the files that have not changed
# The path after --link-dest starts in the new directory. rsync prints that it does not exist, and copies all files.
install -d -m 700 /srv/archive/backup /srv/archive/backup/snapshots
cd /srv/archive/backup
tar --acls -czf etc.tar.gz /etc /srv/team
cd snapshots
rsync -a /var/lib/station/ 2027-01-05-a/
rsync -a --link-dest=2027-01-05-a /var/lib/station/ 2027-01-05-b/
