# fails at: Two snapshots of `/var/lib/station`, each one complete
# The archive by root, the snapshots by learner: every reading is learner's.
install -d -m 755 /srv/archive/backup
cd /srv/archive/backup
(umask 077; tar --acls -czf etc.tar.gz /etc /srv/team)
install -d -o learner snapshots
cd snapshots
as learner rsync -a /var/lib/station/ 1/
as learner rsync -a --link-dest=../1 /var/lib/station/ 2/
