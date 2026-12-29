# fails at: The snapshots share the files that have not changed
# The path /var/lib/station ends with a slash the first time, but not the second time.
install -d -m 700 /srv/archive/backup /srv/archive/backup/snapshots
cd /srv/archive/backup
tar --acls -czf etc.tar.gz /etc /srv/team
cd snapshots
rsync -a /var/lib/station/ 1/
rsync -a --link-dest=../1 /var/lib/station 2/
