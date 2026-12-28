# fails at: What is the same in both is there once
# Once with a slash behind the source and once without.
install -d -m 700 /srv/archive/backup /srv/archive/backup/snapshots
cd /srv/archive/backup
tar --acls -czf etc.tar.gz /etc /srv/team
cd snapshots
rsync -a /var/lib/station/ 1/
rsync -a --link-dest=../1 /var/lib/station 2/
